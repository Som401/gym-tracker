/* Taking the data out of the app, as a spreadsheet or a full backup, and putting a backup back. */
import type { Db, SetType } from './types.ts';

export type ExportRow = { date: string; workout: string; exercise: string; set: number; type: SetType; kg: number; reps: number };

/* Finished workouts with at least one done set, so the number shown matches what is in the spreadsheet. */
const JOINED = `FROM workout w
  JOIN workout_exercise we ON we.workout_id = w.id
  JOIN workout_set s ON s.workout_exercise_id = we.id`;
const DONE = `WHERE w.finished_at IS NOT NULL AND s.done_at IS NOT NULL AND (? IS NULL OR substr(w.day, 1, 7) = ?)`;

export function exportRows(db: Db, month?: string): ExportRow[] {
  const rows = db.getAllSync<Omit<ExportRow, 'set' | 'exercise'> & { exercise: string; group: string }>(
    `SELECT w.day AS date, w.name AS workout, e.name AS exercise, we.id AS "group", s.type, s.weight_kg AS kg, s.reps
     ${JOINED} JOIN exercise e ON e.id = we.exercise_id ${DONE}
     ORDER BY w.started_at, w.id, we.position, we.id, s.position`, [month ?? null, month ?? null]);
  let last = '';
  let n = 0;
  return rows.map(({ group, date, workout, exercise, type, kg, reps }) => {
    n = group === last ? n + 1 : 1;
    last = group;
    return { date, workout, exercise, set: n, type, kg, reps };
  });
}

export const workoutCount = (db: Db, month?: string) =>
  db.getFirstSync<{ n: number }>(`SELECT count(DISTINCT w.id) AS n ${JOINED} ${DONE}`, [month ?? null, month ?? null])!.n;

/* Every finished workout, which is what a backup holds. */
export const savedCount = (db: Db) => db.getFirstSync<{ n: number }>('SELECT count(*) AS n FROM workout WHERE finished_at IS NOT NULL', [])!.n;

const TYPES: Record<SetType, string> = { normal: 'Normal', warmup: 'Warm-up', drop: 'Drop', failure: 'Failure' };

/* A spreadsheet runs text that starts like a formula, so such a cell gets an apostrophe in front. Numbers stay numbers. */
function cell(v: string | number) {
  const text = typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(rows: ExportRow[]) {
  const lines = [['Date', 'Workout', 'Exercise', 'Set', 'Type', 'kg', 'Reps'],
    ...rows.map((r) => [r.date, r.workout, r.exercise, r.set, TYPES[r.type], r.kg, r.reps])];
  /* The mark at the start tells Excel the file is UTF-8, so accents come out right. */
  return `\uFEFF${lines.map((l) => l.map(cell).join(',')).join('\r\n')}\r\n`;
}

const APP = 'gym-tracker';
const VERSION = 1;

const OWN_EXERCISES = 'SELECT id FROM exercise WHERE is_custom = 1';
const OWN_ROUTINES = 'SELECT id FROM routine WHERE is_template = 0';
const OWN_DAYS = `SELECT id FROM routine_day WHERE routine_id IN (${OWN_ROUTINES})`;

/*
 * What the person made, in the order it can be put back. The library, the ready routines and the sharing choices stay out:
 * the app brings the first two itself, and a new phone should ask again before it shares anything.
 */
const TABLES = {
  exercise: 'SELECT * FROM exercise WHERE is_custom = 1 ORDER BY rowid',
  exercise_muscle: `SELECT * FROM exercise_muscle WHERE exercise_id IN (${OWN_EXERCISES})`,
  exercise_setting: 'SELECT * FROM exercise_setting',
  routine: 'SELECT * FROM routine WHERE is_template = 0 ORDER BY rowid',
  routine_day: `SELECT * FROM routine_day WHERE routine_id IN (${OWN_ROUTINES}) ORDER BY rowid`,
  routine_exercise: `SELECT * FROM routine_exercise WHERE routine_day_id IN (${OWN_DAYS}) ORDER BY rowid`,
  workout: 'SELECT * FROM workout ORDER BY rowid',
  workout_exercise: 'SELECT * FROM workout_exercise ORDER BY rowid',
  workout_set: 'SELECT * FROM workout_set ORDER BY rowid',
  body_weight: 'SELECT * FROM body_weight',
  weekly_goal: 'SELECT * FROM weekly_goal',
  profile: 'SELECT * FROM profile',
};
type Table = keyof typeof TABLES;
type Row = Record<string, string | number | null>;
const NAMES = Object.keys(TABLES) as Table[];

export function backup(db: Db, now = new Date()): string {
  const tables = Object.fromEntries(NAMES.map((t) => [t, db.getAllSync<Row>(TABLES[t], [])]));
  return JSON.stringify({ app: APP, version: VERSION, madeAt: now.toISOString(), tables });
}

const NOT_OURS = 'This file is not a backup from this app.';
const NEWER = 'This backup comes from a newer version of the app. Update the app, then try again.';
const DAMAGED = 'This backup is damaged, so nothing was changed.';

const isRow = (r: unknown): r is Row => typeof r === 'object' && r !== null && !Array.isArray(r)
  && Object.values(r).every((v) => v === null || typeof v === 'string' || Number.isFinite(v));

function parse(text: string): Record<Table, Row[]> {
  const body = text.replace(/^\uFEFF/, '');
  let data: { app?: unknown; version?: unknown; tables?: Record<string, unknown> };
  /* A file cut off half way still starts like ours, so it is called damaged. */
  try { data = JSON.parse(body); } catch { throw new Error(body.startsWith(`{"app":"${APP}"`) ? DAMAGED : NOT_OURS); }
  if (data?.app !== APP) throw new Error(NOT_OURS);
  if (typeof data.version === 'number' && data.version > VERSION) throw new Error(NEWER);
  const tables = data.tables;
  if (data.version !== VERSION || !tables || !NAMES.every((t) => Array.isArray(tables[t]) && (tables[t] as unknown[]).every(isRow))) throw new Error(DAMAGED);
  const t = tables as Record<Table, Row[]>;

  /* Rows may only hang under things that are in the file too, so a changed file cannot touch the library or the ready routines. */
  const inside = (rows: Row[], key: string, parents: Row[]) => {
    const ids = new Set(parents.map((p) => p.id));
    return rows.every((r) => ids.has(r[key]));
  };
  if (t.profile.length !== 1 || t.profile[0].id !== 1
    || !t.exercise.every((r) => r.is_custom === 1) || !t.routine.every((r) => (r.is_template ?? 0) === 0)
    || !inside(t.exercise_muscle, 'exercise_id', t.exercise) || !inside(t.routine_day, 'routine_id', t.routine)
    || !inside(t.routine_exercise, 'routine_day_id', t.routine_day)) throw new Error(DAMAGED);
  return t;
}

const finished = (t: Record<Table, Row[]>) => t.workout.filter((w) => w.finished_at != null).length;

/* Checks a file and counts what is in it, to ask the person before anything is replaced. */
export const readBackup = (text: string) => ({ workouts: finished(parse(text)) });

/* Replaces everything the person made with what is in the file. Either all of it happens or none of it. */
export function restore(db: Db, text: string): { workouts: number; routines: number } {
  const tables = parse(text);
  /* Column names come from this database, never from the file. */
  const columns = (t: Table) => db.getAllSync<{ name: string; pk: number }>(`PRAGMA table_info(${t})`, []);

  function insert(t: Table) {
    const cols = columns(t);
    for (const row of tables[t]) {
      if (cols.some((c) => c.pk && row[c.name] == null)) throw new Error(DAMAGED);
      const used = cols.map((c) => c.name).filter((c) => Object.hasOwn(row, c));
      db.runSync(`INSERT INTO ${t} (${used.join(', ')}) VALUES (${used.map(() => '?').join(', ')})`, used.map((c) => row[c]));
    }
  }
  /* A link to something this phone does not have, like a ready routine's day that is gone, is left empty. */
  const unlink = (row: Row, key: string, table: 'routine' | 'routine_day') => {
    if (row[key] != null && !db.getFirstSync(`SELECT 1 FROM ${table} WHERE id = ?`, [row[key]])) row[key] = null;
  };

  try {
    db.withTransactionSync(() => {
      /* Deleting workouts, routines and own exercises takes the rows under them along. */
      db.execSync(`DELETE FROM workout; DELETE FROM routine WHERE is_template = 0; DELETE FROM exercise_setting;
        DELETE FROM exercise WHERE is_custom = 1; DELETE FROM body_weight; DELETE FROM weekly_goal;`);
      for (const t of NAMES) {
        if (t === 'profile') continue;
        if (t === 'workout') tables.workout.forEach((w) => unlink(w, 'routine_day_id', 'routine_day'));
        insert(t);
      }
      const me = tables.profile[0];
      unlink(me, 'active_routine_id', 'routine');
      const used = columns('profile').map((c) => c.name).filter((c) => c !== 'id' && Object.hasOwn(me, c));
      if (used.length) db.runSync(`UPDATE profile SET ${used.map((c) => `${c} = ?`).join(', ')} WHERE id = 1`, used.map((c) => me[c]));
    });
  } catch {
    throw new Error(DAMAGED);
  }
  return { workouts: finished(tables), routines: tables.routine.filter((r) => r.archived_at == null).length };
}
