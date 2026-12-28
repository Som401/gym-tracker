/*
 * Twelve weeks of invented training, for trying the app out. They are made with the app's own code, so what they show is what real use shows.
 * They go into a database of their own (see store.ts) and never touch real workouts.
 */
import { savePerson, saveWeight } from './body.ts';
import { addDays, dayKey, mondayOf, weekdayOf } from './dates.ts';
import { type Draft, addCustomExercise, draftFrom, getRoutine, listExercises, saveRoutine, useRoutine as activate } from './routines.ts';
import type { Db, RoutineDay, SetType, WorkoutExercise } from './types.ts';
import { changeSet, finishWorkout, getWorkout, markSet, setExerciseSetting, setType, startWorkout } from './workouts.ts';

const FIRST_KG: Record<string, number> = {
  'Bench press': 60, 'Overhead press': 35, 'Incline dumbbell press': 18, 'Close-grip bench press': 47.5, 'Lateral raise': 8, Deadlift: 95, 'Back squat': 75,
  'Romanian deadlift': 65, 'Barbell row': 50, 'Incline bench press': 47.5, 'Front squat': 55, 'Hip thrust': 75, 'Leg press': 110, 'Barbell curl': 25, 'Dumbbell curl': 10,
};
const OWN = 'Cable fly, low to high';

/* How an exercise goes compared with last time. */
type Way = 'up' | 'same' | 'short' | 'worse' | 'missed' | 'reps' | 'skipped';
const USUAL: Way[] = ['up', 'up', 'same', 'up', 'short', 'up', 'missed', 'up', 'worse', 'same'];
/* The last finished workout shows every kind of result. */
const LAST: Way[] = ['up', 'same', 'worse', 'reps', 'skipped'];

/* The person's own version of a ready routine, with a superset and an exercise that is not in the list. */
function ownRoutine(db: Db): Draft {
  const own = addCustomExercise(db, { name: OWN, muscle: 'chest', equipment: 'Cable', kind: 'stack' });
  const draft = draftFrom(getRoutine(db, 'tpl_ppla')!, true);
  draft.name = 'My push, pull, legs';
  const [push, pull, chest] = [draft.days[0], draft.days[1], draft.days[4]];
  push.items[3].paired = true;
  const pullUp = listExercises(db).find((x) => x.name === 'Pull-up')!;
  pull.items.splice(2, 0, { exerciseId: pullUp.id, name: pullUp.name, muscle: pullUp.muscle, kind: pullUp.kind, sets: 3, reps: 6, paired: false });
  chest.items.push({ exerciseId: own.id, name: own.name, muscle: own.muscle, kind: own.kind, sets: 3, reps: 12, paired: false });
  return draft;
}

/* Sets the weights and reps that were lifted. */
function perform(db: Db, e: WorkoutExercise, way: Way) {
  const before = e.last?.sets;
  if (!before) { if (e.kind !== 'bodyweight') changeSet(db, e, 0, { weight: FIRST_KG[e.name] ?? e.sets[0].weight }); return; }
  const reps = before.map((s) => s.reps);
  /* 'up' keeps the weight the app suggests. The rest use last time's weight. */
  if (way !== 'up') changeSet(db, e, 0, { weight: Math.max(...before.map((s) => s.weight)) });
  if (way === 'same') before.slice(0, e.sets.length).forEach((s, i) => changeSet(db, e, i, { weight: s.weight, reps: s.reps }));
  if (way === 'short') changeSet(db, e, e.sets.length - 1, { reps: Math.max(1, e.targetReps - 2) });
  if (way === 'worse') changeSet(db, e, 0, { reps: Math.max(1, Math.min(...reps) - 2) });
  if (way === 'reps') changeSet(db, e, 0, { reps: Math.max(...reps) + 1 });
}

/* Ticks the sets off, a few minutes apart. Returns the time of the last one. */
function tick(db: Db, e: WorkoutExercise, at: Date, count = e.sets.length) {
  let t = at;
  for (const s of e.sets.slice(0, count)) { t = new Date(t.getTime() + 150000); markSet(db, s.id, true, t); }
  return t;
}

function train(db: Db, day: RoutineDay, at: Date, times: Map<string, number>, ways?: Way[]) {
  const id = startWorkout(db, day.id, at);
  let t = at;
  getWorkout(db, id)!.exercises.forEach((e, i) => {
    /* how often this exercise was done before */
    const n = times.get(e.exerciseId) ?? 0;
    times.set(e.exerciseId, n + 1);
    const way = ways ? ways[i % ways.length] : USUAL[(n + i * 3) % USUAL.length];
    if (way === 'skipped') return;
    perform(db, e, way);
    /* Special sets: a warm-up before the bench press, and now and then a drop set or a set to failure. */
    const special = (at: number, type: SetType) => setType(db, getWorkout(db, id)!.exercises[i], at, type);
    if (!ways && e.last && e.name === 'Bench press' && n % 2) special(0, 'warmup');
    if (!ways && e.last && e.name === 'Dumbbell curl') special(e.sets.length - 1, n % 2 ? 'drop' : 'failure');
    const all = e.sets.length;
    t = tick(db, e, t, way === 'missed' && all > 1 ? all - 1 : way === 'same' && ways && e.last ? Math.min(all, e.last.sets.length) : all);
  });
  finishWorkout(db, id, new Date(t.getTime() + 60000));
}

export function fillSample(db: Db, now = new Date()) {
  const today = dayKey(now);
  const monday = mondayOf(now);
  const start = addDays(monday, -7 * 12);
  savePerson(db, { name: 'Sam', sex: 'male', birthDate: `${now.getFullYear() - 28}-04-03`, height: 178 });
  for (let w = 0; w <= 12; w++) saveWeight(db, 78 + Math.round(w * 2) / 10, dayKey(addDays(start, w * 7)));

  activate(db, 'tpl_full', start);
  const change = addDays(start, 7 * 5);
  let routine = getRoutine(db, 'tpl_full')!;
  const note = listExercises(db).find((x) => x.name === 'Bench press')!;
  setExerciseSetting(db, note.id, { note: 'Pause on the chest, feet flat' });

  /* Every planned day before today, with what happened on it. */
  type Plan = { day: RoutineDay; at: Date };
  const list: Plan[] = [];
  let own = '';
  for (let d = start; dayKey(d) < today; d = addDays(d, 1)) {
    if (dayKey(d) === dayKey(change)) {
      own = saveRoutine(db, ownRoutine(db), change);
      activate(db, own, change);
      routine = getRoutine(db, own)!;
    }
    const week = Math.floor((mondayOf(d).getTime() - start.getTime()) / (7 * 86400000) + 0.5);
    const weekday = weekdayOf(d);
    const day = routine.days.find((x) => x.weekday === weekday);
    const at = new Date(d);
    at.setHours(18, 0, 0, 0);
    if (!day) continue;
    if (week === 3 && weekday === 4) continue; /* one workout skipped */
    if (week === 7 && weekday >= 4) continue; /* two workouts skipped, which breaks the streak */
    if (week === 9 && weekday === 2) continue; /* moved to Saturday, so there are two workouts on that day */
    if (week === 9 && weekday === 5) { at.setHours(9, 30); list.push({ day: routine.days.find((x) => x.weekday === 2)!, at: new Date(at) }); at.setHours(18, 0); }
    if (week === 10 && weekday === 4) at.setHours(23, 40); /* goes on after midnight */
    list.push({ day, at });
  }
  const times = new Map<string, number>();
  list.forEach((x, i) => train(db, x.day, x.at, times, i === list.length - 1 ? LAST : undefined));

  /* Today's workout, or the next one on a rest day, left half way. */
  const day = [...routine.days].sort((a, b) => ((a.weekday - weekdayOf(now) + 7) % 7) - ((b.weekday - weekdayOf(now) + 7) % 7))[0];
  const id = startWorkout(db, day.id, new Date(now.getTime() - 20 * 60000));
  const [first, second] = getWorkout(db, id)!.exercises;
  const t = tick(db, first, new Date(now.getTime() - 20 * 60000));
  tick(db, second, t, 2);
}

/* What to look for, shown next to the sample data. */
export const CASES: [title: string, text: string][] = [
  ['Today', 'A workout is open and half done. The first exercise is finished, the second has two sets.'],
  ['Results', 'The last saved workout has an exercise that went up, one the same, one below, one with more reps and one not done.'],
  ['Suggested weight', 'Goes up only when every rep was done last time. Missed sets and short sets keep it the same.'],
  ['Streak', 'It broke once, when two workouts were skipped. A week with two workouts on one day still counts.'],
  ['Changed routine', 'It starts with three days a week and goes to five. Older weeks keep the goal of three.'],
  ['Superset', 'Close-grip bench press and lateral raise, on push day.'],
  ['Special sets', 'Warm-ups on the bench press, and drop sets and sets to failure on the dumbbell curl.'],
  ['No added weight', 'The pull-up counts reps instead of kilos.'],
  ['Own exercise', `${OWN}, on the chest and back day.`],
];
