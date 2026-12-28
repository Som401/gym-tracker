import { dayKey, mondayOf } from './dates.ts';
import { newId } from './id.ts';
import { exerciseId } from './library.ts';
import { dayTitle } from './logic.ts';
import type { Db, Equipment, Exercise, LoadKind, Muscle, PlanItem, Routine, RoutineDay } from './types.ts';

const ITEMS = `SELECT re.routine_day_id AS dayId, re.exercise_id AS exerciseId, e.name, e.primary_muscle AS muscle, e.load_kind AS kind,
  re.target_sets AS sets, re.target_reps AS reps, re.superset_group AS superset
  FROM routine_exercise re JOIN exercise e ON e.id = re.exercise_id JOIN routine_day d ON d.id = re.routine_day_id`;

function build(db: Db, where: string, params: string[]): Routine[] {
  const routines = db.getAllSync<{ id: string; name: string; color: string; is_template: number }>(
    `SELECT id, name, color, is_template FROM routine WHERE ${where} ORDER BY is_template DESC, rowid`, params);
  return routines.map((r) => {
    const days = db.getAllSync<Omit<RoutineDay, 'items'>>('SELECT id, weekday, name, short_name AS shortName FROM routine_day WHERE routine_id = ? ORDER BY weekday', [r.id]);
    const items = db.getAllSync<PlanItem & { dayId: string }>(`${ITEMS} WHERE d.routine_id = ? ORDER BY re.position`, [r.id]);
    return {
      id: r.id, name: r.name, color: r.color, isTemplate: r.is_template === 1,
      days: days.map((d) => ({ ...d, items: items.filter((x) => x.dayId === d.id) })),
    };
  });
}

export const listRoutines = (db: Db) => build(db, 'archived_at IS NULL', []);
export const getRoutine = (db: Db, id: string): Routine | null => build(db, 'id = ?', [id])[0] ?? null;

export function activeRoutine(db: Db): Routine | null {
  const id = db.getFirstSync<{ id: string | null }>('SELECT active_routine_id AS id FROM profile WHERE id = 1', [])?.id;
  return id ? getRoutine(db, id) : null;
}

/* The weekly goal is kept from this Monday on, so earlier weeks keep the goal they had. */
function setGoal(db: Db, sessions: number, now: Date) {
  db.runSync('INSERT INTO weekly_goal (from_week, sessions) VALUES (?, ?) ON CONFLICT (from_week) DO UPDATE SET sessions = excluded.sessions', [dayKey(mondayOf(now)), sessions]);
}

export function useRoutine(db: Db, id: string, now = new Date()) {
  db.withTransactionSync(() => {
    db.runSync('UPDATE profile SET active_routine_id = ? WHERE id = 1', [id]);
    const n = db.getFirstSync<{ n: number }>('SELECT count(*) AS n FROM routine_day WHERE routine_id = ?', [id])!.n;
    if (n) setGoal(db, n, now);
  });
}

export type DraftItem = Omit<PlanItem, 'superset'> & { /* done as a superset with the next exercise */ paired: boolean };
export type DraftDay = { name: string; short: string; items: DraftItem[] };
export type Draft = { id: string | null; name: string; days: Record<number, DraftDay> };

export function draftFrom(r: Routine, copy: boolean): Draft {
  const days: Draft['days'] = {};
  for (const d of r.days) {
    days[d.weekday] = {
      name: d.name, short: d.shortName,
      items: d.items.map(({ superset, ...x }, i) => ({ ...x, paired: superset !== null && d.items[i + 1]?.superset === superset })),
    };
  }
  return { id: copy ? null : r.id, name: copy ? `My ${r.name[0].toLowerCase()}${r.name.slice(1)}` : r.name, days };
}

/* Saves a routine the person built. Days keep their id when the weekday stays, so earlier workouts stay linked to them. */
export function saveRoutine(db: Db, draft: Draft, now = new Date()): string {
  const id = draft.id ?? newId();
  const days = Object.entries(draft.days).filter(([, d]) => d.items.length).map(([w, d]) => ({ weekday: Number(w), ...d }));
  if (!days.length) throw new Error('A routine needs at least one day');
  db.withTransactionSync(() => {
    const name = draft.name.trim() || 'My routine';
    if (draft.id) db.runSync('UPDATE routine SET name = ? WHERE id = ?', [name, id]);
    else db.runSync("INSERT INTO routine (id, name, color) VALUES (?, ?, '#6B6F78')", [id, name]);
    db.runSync(`DELETE FROM routine_day WHERE routine_id = ? AND weekday NOT IN (${days.map((d) => d.weekday).join(',')})`, [id]);
    for (const d of days) {
      const auto = dayTitle(d.items);
      const title = d.name.trim();
      db.runSync(`INSERT INTO routine_day (id, routine_id, weekday, name, short_name) VALUES (?, ?, ?, ?, ?)
        ON CONFLICT (routine_id, weekday) DO UPDATE SET name = excluded.name, short_name = excluded.short_name`,
      [newId(), id, d.weekday, title || auto.name, title ? d.short || title.split(' ')[0] : auto.short]);
      const dayId = db.getFirstSync<{ id: string }>('SELECT id FROM routine_day WHERE routine_id = ? AND weekday = ?', [id, d.weekday])!.id;
      db.runSync('DELETE FROM routine_exercise WHERE routine_day_id = ?', [dayId]);
      d.items.forEach((x, i) => {
        const pairedAbove = i > 0 && d.items[i - 1].paired;
        const pairedBelow = x.paired && i < d.items.length - 1;
        db.runSync('INSERT INTO routine_exercise (id, routine_day_id, exercise_id, position, target_sets, target_reps, superset_group) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [newId(), dayId, x.exerciseId, i, x.sets, x.reps, pairedAbove ? i - 1 : pairedBelow ? i : null]);
      });
    }
    const active = db.getFirstSync<{ id: string | null }>('SELECT active_routine_id AS id FROM profile WHERE id = 1', [])?.id;
    if (active === id) setGoal(db, days.length, now);
  });
  return id;
}

/* Hidden, not erased, so nothing in the history changes. */
export function deleteRoutine(db: Db, id: string, now = new Date()) {
  db.withTransactionSync(() => {
    db.runSync('UPDATE routine SET archived_at = ? WHERE id = ? AND is_template = 0', [now.toISOString(), id]);
    db.runSync('UPDATE profile SET active_routine_id = NULL WHERE active_routine_id = ?', [id]);
  });
}

export const listExercises = (db: Db): Exercise[] => db.getAllSync<Exercise>(
  `SELECT id, name, primary_muscle AS muscle, equipment, load_kind AS kind, is_custom AS isCustom
   FROM exercise WHERE archived_at IS NULL ORDER BY is_custom DESC, rowid`, []);

export function addCustomExercise(db: Db, x: { name: string; muscle: Muscle; equipment: Equipment; kind: LoadKind }): Exercise {
  const name = x.name.trim();
  const same = listExercises(db).find((e) => e.id === exerciseId(name) || e.name.toLowerCase() === name.toLowerCase());
  if (same) return same;
  const id = newId();
  db.runSync('INSERT INTO exercise (id, name, primary_muscle, equipment, load_kind, is_custom) VALUES (?, ?, ?, ?, ?, 1)', [id, name, x.muscle, x.equipment, x.kind]);
  return { ...x, name, id, isCustom: 1 };
}
