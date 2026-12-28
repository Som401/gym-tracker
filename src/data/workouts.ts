import { addDays, dayKey, mondayOf } from './dates.ts';
import { newId } from './id.ts';
import { DEFAULT_REST, LOAD, compare, doneSets, snap, suggest, suggestSet, trainedMinutes, volume, weightForType } from './logic.ts';
import type { Db, LastSession, LoadKind, PastSet, SetType, Workout, WorkoutExercise, WorkoutSet } from './types.ts';

/* The latest finished workout before `before` in which this exercise was really done. */
function lastSession(db: Db, exerciseId: string, before: string): LastSession | null {
  const from = db.getFirstSync<{ id: string; day: string; goal: number }>(
    `SELECT workout_exercise_id AS id, day, target_reps AS goal FROM counted_set WHERE exercise_id = ? AND started_at < ? AND type <> 'drop' ORDER BY started_at DESC LIMIT 1`, [exerciseId, before]);
  if (!from) return null;
  const sets = db.getAllSync<PastSet & { doneAt: string | null }>(
    `SELECT weight_kg AS weight, reps, type, done_at AS doneAt FROM workout_set WHERE workout_exercise_id = ? AND type <> 'warmup' ORDER BY position`, [from.id]);
  const slots = sets.map(({ weight, reps, type, doneAt }) => (doneAt ? { weight, reps, type } : null));
  return {
    day: from.day, goal: from.goal, slots,
    sets: slots.filter((s) => s !== null),
    missed: sets.filter((s) => !s.doneAt && s.type !== 'drop').length,
  };
}

type ExerciseRow = { id: string; exerciseId: string; name: string; kind: LoadKind; targetReps: number; superset: number | null; note: string | null; rest: number | null; step: number | null };

function exercisesOf(db: Db, workoutId: string, startedAt: string): WorkoutExercise[] {
  const rest = db.getFirstSync<{ s: number }>('SELECT rest_seconds AS s FROM profile WHERE id = 1', [])?.s ?? DEFAULT_REST;
  const rows = db.getAllSync<ExerciseRow>(
    `SELECT we.id, we.exercise_id AS exerciseId, e.name, e.load_kind AS kind, we.target_reps AS targetReps, we.superset_group AS superset,
            x.note, x.rest_seconds AS rest, x.step_kg AS step
     FROM workout_exercise we JOIN exercise e ON e.id = we.exercise_id LEFT JOIN exercise_setting x ON x.exercise_id = e.id
     WHERE we.workout_id = ? ORDER BY we.position`, [workoutId]);
  return rows.map((r) => ({
    id: r.id, exerciseId: r.exerciseId, name: r.name, kind: r.kind, targetReps: r.targetReps, superset: r.superset,
    note: r.note ?? '', restSeconds: r.rest ?? rest, step: r.step ?? LOAD[r.kind].step,
    sets: db.getAllSync<WorkoutSet>('SELECT id, weight_kg AS weight, reps, type, done_at AS doneAt FROM workout_set WHERE workout_exercise_id = ? ORDER BY position', [r.id]),
    last: lastSession(db, r.exerciseId, startedAt),
    best: db.getFirstSync<{ w: number | null }>('SELECT max(weight_kg) AS w FROM counted_set WHERE exercise_id = ? AND started_at < ?', [r.exerciseId, startedAt])?.w ?? 0,
  }));
}

const HEAD = 'SELECT id, routine_day_id AS routineDayId, name, day, started_at AS startedAt, finished_at AS finishedAt FROM workout';

function read(db: Db, where: string, params: string[]): Workout | null {
  const w = db.getFirstSync<Omit<Workout, 'exercises'>>(`${HEAD} WHERE ${where}`, params);
  return w && { ...w, exercises: exercisesOf(db, w.id, w.startedAt) };
}
export const getWorkout = (db: Db, id: string) => read(db, 'id = ?', [id]);
export const openWorkout = (db: Db) => read(db, 'finished_at IS NULL', []);
export const finishedOn = (db: Db, day: string) => read(db, 'finished_at IS NOT NULL AND day = ? ORDER BY started_at DESC LIMIT 1', [day]);

type Planned = { exerciseId: string; kind: LoadKind; sets: number; reps: number; superset: number | null };

/* The weights and reps a new session starts with. */
export function planFor(db: Db, x: Pick<Planned, 'exerciseId' | 'kind' | 'reps'>, before: string) {
  const step = db.getFirstSync<{ s: number | null }>('SELECT step_kg AS s FROM exercise_setting WHERE exercise_id = ?', [x.exerciseId])?.s ?? LOAD[x.kind].step;
  const last = lastSession(db, x.exerciseId, before);
  const tip = suggest(x.kind, step, x.reps, last);
  return { weight: tip?.weight ?? snap(x.kind, step, LOAD[x.kind].first), reps: tip?.reps ?? x.reps, last, step };
}

function insertExercise(db: Db, workoutId: string, x: Planned, position: number, startedAt: string) {
  const id = newId();
  const { weight, reps, last, step } = planFor(db, x, startedAt);
  db.runSync('INSERT INTO workout_exercise (id, workout_id, exercise_id, position, target_reps, superset_group) VALUES (?, ?, ?, ?, ?, ?)',
    [id, workoutId, x.exerciseId, position, x.reps, x.superset]);
  for (let i = 0; i < x.sets; i++) {
    const tip = suggestSet(x.kind, step, x.reps, last, i);
    db.runSync('INSERT INTO workout_set (id, workout_exercise_id, position, weight_kg, reps) VALUES (?, ?, ?, ?, ?)', [newId(), id, i, tip?.weight ?? weight, tip?.reps ?? reps]);
  }
}

/* Copies the day's plan into a new workout. Returns the open workout when there already is one. */
export function startWorkout(db: Db, routineDayId: string | null, now = new Date()): string {
  const open = db.getFirstSync<{ id: string }>('SELECT id FROM workout WHERE finished_at IS NULL', []);
  if (open) return open.id;
  const id = newId();
  const at = now.toISOString();
  db.withTransactionSync(() => {
    const name = routineDayId ? db.getFirstSync<{ name: string }>('SELECT name FROM routine_day WHERE id = ?', [routineDayId])?.name : undefined;
    db.runSync('INSERT INTO workout (id, routine_day_id, name, day, started_at) VALUES (?, ?, ?, ?, ?)', [id, name ? routineDayId : null, name ?? 'Workout', dayKey(now), at]);
    const plan = db.getAllSync<Planned>(
      `SELECT re.exercise_id AS exerciseId, e.load_kind AS kind, re.target_sets AS sets, re.target_reps AS reps, re.superset_group AS superset
       FROM routine_exercise re JOIN exercise e ON e.id = re.exercise_id WHERE re.routine_day_id = ? ORDER BY re.position`, [routineDayId]);
    plan.forEach((x, i) => insertExercise(db, id, x, i, at));
  });
  return id;
}

export function addExercises(db: Db, workoutId: string, list: { id: string; kind: LoadKind }[], sets = 3, reps = 10) {
  db.withTransactionSync(() => {
    const at = db.getFirstSync<{ at: string }>('SELECT started_at AS at FROM workout WHERE id = ?', [workoutId])!.at;
    const have = db.getAllSync<{ id: string; p: number }>('SELECT exercise_id AS id, position AS p FROM workout_exercise WHERE workout_id = ?', [workoutId]);
    let next = Math.max(-1, ...have.map((x) => x.p)) + 1;
    const known = new Set(have.map((x) => x.id));
    for (const x of list) {
      if (known.has(x.id)) continue;
      known.add(x.id);
      insertExercise(db, workoutId, { exerciseId: x.id, kind: x.kind, sets, reps, superset: null }, next++, at);
    }
  });
}

export function removeExercise(db: Db, e: WorkoutExercise) {
  db.withTransactionSync(() => {
    unpair(db, e);
    db.runSync('DELETE FROM workout_exercise WHERE id = ?', [e.id]);
  });
}

/* Changes a set. While it is still to do, the sets after it that had the same number follow along. In 60, 70, 80 the others stay. */
export function changeSet(db: Db, e: WorkoutExercise, i: number, to: { weight?: number; reps?: number }) {
  const set = e.sets[i];
  const rest = set.doneAt ? [] : e.sets.slice(i + 1).filter((s) => !s.doneAt && s.type === set.type);
  db.withTransactionSync(() => {
    if (to.weight !== undefined) for (const s of [set, ...rest.filter((x) => x.weight === set.weight)]) db.runSync('UPDATE workout_set SET weight_kg = ? WHERE id = ?', [to.weight, s.id]);
    if (to.reps !== undefined) for (const s of [set, ...rest.filter((x) => x.reps === set.reps)]) db.runSync('UPDATE workout_set SET reps = ? WHERE id = ?', [to.reps, s.id]);
  });
}

export const markSet = (db: Db, setId: string, done: boolean, now = new Date()) =>
  db.runSync('UPDATE workout_set SET done_at = ? WHERE id = ?', [done ? now.toISOString() : null, setId]);

/* A set that is done keeps the weight that was lifted. */
export const setType = (db: Db, e: WorkoutExercise, i: number, type: SetType) =>
  db.runSync('UPDATE workout_set SET type = ?, weight_kg = ? WHERE id = ?', [type, e.sets[i].doneAt ? e.sets[i].weight : weightForType(e, i, type), e.sets[i].id]);

export function addSet(db: Db, e: WorkoutExercise) {
  const l = e.sets[e.sets.length - 1];
  const type = l?.type === 'warmup' ? 'normal' : l?.type ?? 'normal';
  db.runSync(`INSERT INTO workout_set (id, workout_exercise_id, position, type, weight_kg, reps)
    SELECT ?, ?, coalesce(max(position), -1) + 1, ?, ?, ? FROM workout_set WHERE workout_exercise_id = ?`,
  [newId(), e.id, type, l ? weightForType(e, e.sets.length - 1, type) : LOAD[e.kind].first, l?.reps ?? e.targetReps, e.id]);
}

export const removeSet = (db: Db, setId: string) => db.runSync('DELETE FROM workout_set WHERE id = ?', [setId]);

/* Ticks a whole exercise like a to-do, with the weights shown, or unticks it. Sets already done keep their time. */
export function toggleExercise(db: Db, e: WorkoutExercise, now = new Date()) {
  const done = e.sets.every((s) => s.doneAt);
  if (done) db.runSync('UPDATE workout_set SET done_at = NULL WHERE workout_exercise_id = ?', [e.id]);
  else db.runSync('UPDATE workout_set SET done_at = ? WHERE workout_exercise_id = ? AND done_at IS NULL', [now.toISOString(), e.id]);
}

function unpair(db: Db, e: WorkoutExercise) {
  if (e.superset !== null) {
    db.runSync('UPDATE workout_exercise SET superset_group = NULL WHERE superset_group = ? AND workout_id = (SELECT workout_id FROM workout_exercise WHERE id = ?)', [e.superset, e.id]);
  }
}

/* Makes a superset of two exercises, or undoes it when `mate` is null. */
export function pairExercises(db: Db, e: WorkoutExercise, mate: WorkoutExercise | null) {
  db.withTransactionSync(() => {
    unpair(db, e);
    if (!mate) return;
    unpair(db, mate);
    const n = db.getFirstSync<{ n: number }>(
      'SELECT coalesce(max(superset_group), -1) + 1 AS n FROM workout_exercise WHERE workout_id = (SELECT workout_id FROM workout_exercise WHERE id = ?)', [e.id])!.n;
    db.runSync('UPDATE workout_exercise SET superset_group = ? WHERE id IN (?, ?)', [n, e.id, mate.id]);
  });
}

export function setExerciseSetting(db: Db, exerciseId: string, to: { note?: string; rest?: number; step?: number }) {
  db.withTransactionSync(() => {
    db.runSync('INSERT OR IGNORE INTO exercise_setting (exercise_id) VALUES (?)', [exerciseId]);
    if (to.note !== undefined) db.runSync('UPDATE exercise_setting SET note = ? WHERE exercise_id = ?', [to.note.trim() || null, exerciseId]);
    if (to.rest !== undefined) db.runSync('UPDATE exercise_setting SET rest_seconds = ? WHERE exercise_id = ?', [to.rest, exerciseId]);
    if (to.step !== undefined) db.runSync('UPDATE exercise_setting SET step_kg = ? WHERE exercise_id = ?', [to.step, exerciseId]);
  });
}

export const finishWorkout = (db: Db, id: string, now = new Date()) => db.runSync('UPDATE workout SET finished_at = ? WHERE id = ?', [now.toISOString(), id]);

/* Only one workout can be open, so this does nothing while another one is. */
export const reopenWorkout = (db: Db, id: string) =>
  db.runSync('UPDATE workout SET finished_at = NULL WHERE id = ? AND NOT EXISTS (SELECT 1 FROM workout WHERE finished_at IS NULL)', [id]);
export const deleteWorkout = (db: Db, id: string) => db.runSync('DELETE FROM workout WHERE id = ?', [id]);

export const lifted = (w: Workout) => w.exercises.reduce((a, e) => a + volume(doneSets(e.sets)), 0);

/* The last finished workout of the same day of the routine, or with the same name. */
export function previousTotal(db: Db, w: { routineDayId: string | null; name: string; startedAt: string }): { day: string; total: number } | null {
  return db.getFirstSync<{ day: string; total: number }>(
    `SELECT day, sum(volume_kg) AS total FROM counted_set WHERE workout_id = (
       SELECT id FROM workout WHERE finished_at IS NOT NULL AND started_at < ? AND (routine_day_id = ? OR name = ?)
         AND id IN (SELECT workout_id FROM counted_set) ORDER BY started_at DESC LIMIT 1)
     GROUP BY day`, [w.startedAt, w.routineDayId, w.name]);
}

/* The end-of-workout result, exercise by exercise. Works before and after the workout is saved. */
export function resultOf(db: Db, w: Workout) {
  const rows = w.exercises.map((e) => ({ id: e.id, name: e.name, last: e.last, ...compare(e) }));
  const count = (v: string) => rows.filter((r) => r.verdict === v).length;
  const times = w.exercises.flatMap((e) => e.sets.map((s) => s.doneAt)).filter((t): t is string => t !== null);
  return {
    rows, improved: count('improved'), same: count('same'), below: count('below'), records: rows.filter((r) => r.record).length,
    total: lifted(w), before: previousTotal(db, w),
    minutes: trainedMinutes(w.startedAt, times),
  };
}

/* The top weight and most reps of the last ten sessions, oldest first, for the small line on the Today screen. */
export const topSets = (db: Db, exerciseId: string, before: string) => db.getAllSync<{ weight: number; reps: number }>(
  `SELECT max(weight_kg) AS weight, max(reps) AS reps FROM counted_set WHERE exercise_id = ? AND started_at < ? GROUP BY workout_id ORDER BY started_at DESC LIMIT 10`,
  [exerciseId, before]).reverse();

/* This week's days that have a finished workout. */
export const trainedDays = (db: Db, now: Date): string[] => db.getAllSync<{ day: string }>(
  'SELECT DISTINCT day FROM workout WHERE finished_at IS NOT NULL AND day BETWEEN ? AND ?', [dayKey(mondayOf(now)), dayKey(addDays(mondayOf(now), 6))]).map((r) => r.day);
