import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TEMPLATES, parsePlan } from '../src/data/templates.ts';
import { exerciseId, library } from '../src/data/library.ts';
import { migrate } from '../src/data/migrate.ts';
import { matching } from '../src/data/logic.ts';
import * as R from '../src/data/routines.ts';
import * as W from '../src/data/workouts.ts';
import type { Db } from '../src/data/types.ts';
import { testDb } from './db.ts';

const at = (day: string, time = '10:00') => new Date(`${day}T${time}:00`);
const ids = (db: Db, id: string) => W.getWorkout(db, id)!;

/* Trains the first push day and does every set as planned. */
function pushDay(db: Db, day: string) {
  const id = W.startWorkout(db, 'tpl_ppla_0', at(day));
  for (const e of ids(db, id).exercises) W.toggleExercise(db, e, at(day, '10:45'));
  W.finishWorkout(db, id, at(day, '11:00'));
  return id;
}

test('the library and the ready routines are complete', () => {
  const db = testDb();
  const names = new Set(library().map((x) => x.name));
  assert.equal(R.listExercises(db).length, 657);
  for (const t of TEMPLATES) for (const d of t.days) for (const x of parsePlan(d.plan)) assert.ok(names.has(x.name), x.name);
  assert.deepEqual(R.listRoutines(db).map((r) => r.days.length), [3, 4, 5, 6]);
  assert.equal(db.getAllSync('SELECT 1 FROM exercise WHERE strength_lift IS NOT NULL', []).length, 8);
});
test('opening the app again changes nothing', () => {
  const db = testDb();
  R.useRoutine(db, 'tpl_full', at('2026-12-28'));
  migrate(db);
  assert.equal(R.activeRoutine(db)?.id, 'tpl_full');
  assert.equal(R.listExercises(db).length, 657);
});
test('choosing a routine sets the goal from this Monday', () => {
  const db = testDb();
  R.useRoutine(db, 'tpl_full', at('2026-12-23'));
  R.useRoutine(db, 'tpl_ppla', at('2026-12-28'));
  R.useRoutine(db, 'tpl_ppl2', at('2026-12-30'));
  assert.deepEqual(db.getAllSync('SELECT from_week AS w, sessions AS n FROM weekly_goal ORDER BY 1', []).map((r) => ({ ...(r as object) })),
    [{ w: '2026-12-21', n: 3 }, { w: '2026-12-28', n: 6 }]);
});

test('the next session shows last time and one step more', () => {
  const db = testDb();
  pushDay(db, '2026-12-21');
  const id = W.startWorkout(db, 'tpl_ppla_0', at('2026-12-28'));
  const w = ids(db, id);
  const bench = w.exercises.find((e) => e.name === 'Bench press')!;
  assert.equal(w.name, 'Push day');
  assert.equal(bench.last?.day, '2026-12-21');
  assert.deepEqual(bench.last?.sets.map((s) => [s.weight, s.reps]), [[40, 8], [40, 8], [40, 8], [40, 8]]);
  assert.deepEqual(bench.sets.map((s) => s.weight), [42.5, 42.5, 42.5, 42.5]);
  assert.equal(bench.best, 40);
  assert.equal(W.startWorkout(db, 'tpl_ppla_1', at('2026-12-28')), id, 'a second start returns the open workout');
});
test('sets left undone keep the weight the same next time', () => {
  const db = testDb();
  const id = W.startWorkout(db, 'tpl_ppla_0', at('2026-12-21'));
  const bench = ids(db, id).exercises[1];
  W.markSet(db, bench.sets[0].id, true);
  W.finishWorkout(db, id, at('2026-12-21', '11:00'));
  const next = ids(db, W.startWorkout(db, 'tpl_ppla_0', at('2026-12-28'))).exercises[1];
  assert.equal(next.last?.missed, 3);
  assert.equal(next.sets[0].weight, 40);
});
test('the result names what improved, stayed the same, dropped or was skipped', () => {
  const db = testDb();
  pushDay(db, '2026-12-21');
  const id = W.startWorkout(db, 'tpl_ppla_0', at('2026-12-28'));
  const change = (i: number, to: { weight?: number; reps?: number }) => W.changeSet(db, ids(db, id).exercises[i], 0, to);
  change(1, { weight: 40 });
  change(2, { weight: 10 });
  for (const e of ids(db, id).exercises.slice(0, 4)) W.toggleExercise(db, e, at('2026-12-28', '10:50'));
  const r = W.resultOf(db, ids(db, id));
  assert.deepEqual(r.rows.map((x) => x.verdict), ['improved', 'same', 'below', 'improved', 'skipped']);
  assert.deepEqual([r.improved, r.same, r.below, r.records, r.minutes], [2, 1, 1, 2, 50]);
  assert.equal(r.before?.day, '2026-12-21');
  W.finishWorkout(db, id, at('2026-12-28', '18:00'));
  assert.deepEqual(W.resultOf(db, ids(db, id)), r, 'saving does not change the result');
});
test('changing a set to do also changes the ones after it, but not sets already done', () => {
  const db = testDb();
  const id = W.startWorkout(db, 'tpl_ppla_0', at('2026-12-28'));
  const bench = () => ids(db, id).exercises[1];
  W.markSet(db, bench().sets[0].id, true);
  W.changeSet(db, bench(), 1, { weight: 45 });
  assert.deepEqual(bench().sets.map((s) => s.weight), [40, 45, 45, 45]);
  W.changeSet(db, bench(), 0, { reps: 6 });
  assert.deepEqual(bench().sets.map((s) => s.reps), [6, 8, 8, 8]);
});
test('warm-up and drop sets get lighter weights, and back', () => {
  const db = testDb();
  const id = W.startWorkout(db, 'tpl_ppla_0', at('2026-12-28'));
  const bench = () => ids(db, id).exercises[1];
  W.changeSet(db, bench(), 0, { weight: 80 });
  W.setType(db, bench(), 3, 'drop');
  assert.equal(bench().sets[3].weight, 65);
  W.setType(db, bench(), 3, 'normal');
  assert.equal(bench().sets[3].weight, 80);
  W.addSet(db, bench());
  assert.equal(bench().sets.length, 5);
  W.removeSet(db, bench().sets[1].id);
  assert.deepEqual(bench().sets.map((s) => s.weight), [80, 80, 80, 80]);
});
test('ticking a whole exercise keeps the time of sets already done', () => {
  const db = testDb();
  const id = W.startWorkout(db, 'tpl_ppla_0', at('2026-12-28'));
  const e = () => ids(db, id).exercises[0];
  W.markSet(db, e().sets[0].id, true, at('2026-12-28', '10:05'));
  W.toggleExercise(db, e(), at('2026-12-28', '10:20'));
  assert.equal(e().sets[0].doneAt, at('2026-12-28', '10:05').toISOString());
  assert.ok(e().sets.every((s) => s.doneAt));
  W.toggleExercise(db, e());
  assert.ok(e().sets.every((s) => !s.doneAt));
});
test('adding, pairing and removing exercises in a workout', () => {
  const db = testDb();
  const id = W.startWorkout(db, null, at('2026-12-28'));
  const pick = (name: string) => R.listExercises(db).find((x) => x.name === name)!;
  W.addExercises(db, id, [pick('Pull-up'), pick('Barbell curl'), pick('Pull-up')]);
  W.addExercises(db, id, [pick('Pull-up')]);
  const list = () => ids(db, id).exercises;
  assert.deepEqual(list().map((e) => e.name), ['Pull-up', 'Barbell curl']);
  W.pairExercises(db, list()[0], list()[1]);
  assert.ok(list()[0].superset !== null && list()[0].superset === list()[1].superset);
  W.removeExercise(db, list()[1]);
  assert.equal(list()[0].superset, null);
});
test('note, rest and step are kept for the next time', () => {
  const db = testDb();
  W.setExerciseSetting(db, exerciseId('Bench press'), { note: ' Feet flat ', rest: 180 });
  W.setExerciseSetting(db, exerciseId('Bench press'), { step: 5 });
  pushDay(db, '2026-12-21');
  const e = ids(db, W.startWorkout(db, 'tpl_ppla_0', at('2026-12-28'))).exercises[1];
  assert.deepEqual([e.note, e.restSeconds, e.step, e.sets[0].weight], ['Feet flat', 180, 5, 45]);
});
test('a finished workout can be opened again, unless another one is open', () => {
  const db = testDb();
  const a = pushDay(db, '2026-12-21');
  const b = W.startWorkout(db, 'tpl_ppla_1', at('2026-12-22'));
  W.reopenWorkout(db, a);
  assert.equal(W.openWorkout(db)?.id, b);
  W.deleteWorkout(db, b);
  W.reopenWorkout(db, a);
  assert.equal(W.openWorkout(db)?.id, a);
});

test('building, editing and deleting a routine', () => {
  const db = testDb();
  const copy = R.draftFrom(R.getRoutine(db, 'tpl_ppla')!, true);
  copy.days[0].items[3].paired = true;
  const id = R.saveRoutine(db, copy, at('2026-12-28'));
  R.useRoutine(db, id, at('2026-12-28'));
  const mine = () => R.getRoutine(db, id)!;
  assert.equal(mine().name, 'My push, pull, legs and Arnold');
  assert.equal(mine().days[0].name, 'Push day');
  assert.deepEqual(mine().days[0].items.map((x) => x.superset !== null), [false, false, false, true, true]);
  const w = W.startWorkout(db, mine().days[0].id, at('2026-12-28'));
  const edit = R.draftFrom(mine(), false);
  assert.equal(edit.days[0].items[3].paired, true);
  assert.equal(edit.days[0].items[4].paired, false);
  delete edit.days[5];
  edit.days[0].name = '';
  R.saveRoutine(db, edit, at('2026-12-28'));
  assert.equal(mine().days.length, 4);
  assert.equal(mine().days[0].name, 'Chest and shoulders');
  assert.equal(ids(db, w).routineDayId, mine().days[0].id, 'the workout stays linked to its day');
  assert.equal((db.getFirstSync('SELECT sessions AS n FROM weekly_goal', []) as { n: number }).n, 4);
  R.deleteRoutine(db, id);
  assert.equal(R.activeRoutine(db), null);
  assert.equal(R.listRoutines(db).length, 4);
  R.deleteRoutine(db, 'tpl_full');
  assert.equal(R.listRoutines(db).length, 4, 'the ready routines stay');
});
test('your own exercise is added once', () => {
  const db = testDb();
  const x = { name: 'Zercher carry', muscle: 'abs', equipment: 'Barbell', kind: 'barbell' } as const;
  assert.equal(R.addCustomExercise(db, x).id, R.addCustomExercise(db, { ...x, name: 'zercher carry' }).id);
  assert.equal(R.addCustomExercise(db, { ...x, name: 'bench press' }).id, exerciseId('Bench press'));
  assert.equal(R.listExercises(db)[0].name, 'Zercher carry');
});
test('this week shows the days trained', () => {
  const db = testDb();
  pushDay(db, '2026-12-21');
  pushDay(db, '2026-12-28');
  assert.deepEqual(W.trainedDays(db, at('2026-12-30')), ['2026-12-28']);
  assert.deepEqual(W.topSets(db, exerciseId('Bench press'), '2027').map((x) => x.weight), [40, 42.5]);
});

/* Plans one exercise, does the sets given (null = skipped), and returns the plan for a week later. */
function benchTwice(sets: ({ weight: number; type?: 'drop' } | null)[], earlier?: () => void, db = testDb()) {
  earlier?.();
  const id = W.startWorkout(db, 'tpl_ppla_0', at('2026-12-21'));
  const bench = (w = id) => ids(db, w).exercises.find((e) => e.name === 'Bench press')!;
  sets.forEach((s, i) => {
    if (!s) return;
    if (s.type) W.setType(db, bench(), i, s.type);
    W.changeSet(db, bench(), i, { weight: s.weight });
    W.markSet(db, bench().sets[i].id, true);
  });
  W.finishWorkout(db, id, at('2026-12-21', '11:00'));
  return bench(W.startWorkout(db, 'tpl_ppla_0', at('2026-12-28')));
}
test('climbing sets keep climbing, and only the top one goes up', () => {
  const e = benchTwice([{ weight: 60 }, { weight: 70 }, { weight: 80 }, { weight: 90 }]);
  assert.deepEqual(e.sets.map((s) => s.weight), [60, 70, 80, 92.5]);
});
test('a skipped set keeps its place', () => {
  const e = benchTwice([null, { weight: 50 }, { weight: 55 }, { weight: 55 }]);
  assert.deepEqual([0, 1, 2, 3].map((i) => matching(e, i)?.weight ?? null), [null, 50, 55, 55]);
});
test('a session with only a drop set done does not replace the real last session', () => {
  const db = testDb();
  const e = benchTwice([{ weight: 65, type: 'drop' }], () => pushDay(db, '2026-12-14'), db);
  assert.deepEqual([e.last?.day, e.sets[0].weight], ['2026-12-14', 42.5]);
});
test('trying warm-up and going back keeps the weight', () => {
  const db = testDb();
  const id = W.startWorkout(db, 'tpl_ppla_0', at('2026-12-28'));
  const bench = () => ids(db, id).exercises[1];
  W.changeSet(db, bench(), 0, { weight: 80 });
  W.setType(db, bench(), 0, 'warmup');
  assert.equal(bench().sets[0].weight, 47.5);
  W.setType(db, bench(), 0, 'normal');
  assert.equal(bench().sets[0].weight, 80);
});

test('changing the first set leaves the heavier sets after it alone', () => {
  const db = testDb();
  const id = W.startWorkout(db, 'tpl_ppla_0', at('2026-12-21'));
  const bench = () => ids(db, id).exercises.find((e) => e.name === 'Bench press')!;
  W.changeSet(db, bench(), 0, { weight: 60 });
  W.changeSet(db, bench(), 2, { weight: 80 });
  W.changeSet(db, bench(), 0, { weight: 50 });
  assert.deepEqual(bench().sets.map((s) => s.weight), [50, 50, 80, 80]);
});

test('a set that is done keeps its weight when its type changes', () => {
  const db = testDb();
  const id = W.startWorkout(db, 'tpl_ppla_0', at('2026-12-21'));
  const bench = () => ids(db, id).exercises.find((e) => e.name === 'Bench press')!;
  W.changeSet(db, bench(), 0, { weight: 60 });
  W.markSet(db, bench().sets[0].id, true);
  W.setType(db, bench(), 0, 'drop');
  W.setType(db, bench(), 3, 'drop');
  assert.deepEqual(bench().sets.map((s) => [s.weight, s.type]), [[60, 'drop'], [60, 'normal'], [60, 'normal'], [47.5, 'drop']]);
});
