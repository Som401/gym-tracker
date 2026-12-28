import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as B from '../src/data/body.ts';
import { addDays, dayKey } from '../src/data/dates.ts';
import { useRoutine as activate, getRoutine } from '../src/data/routines.ts';
import * as S from '../src/data/stats.ts';
import type { Db } from '../src/data/types.ts';
import * as W from '../src/data/workouts.ts';
import { testDb } from './db.ts';

/* A workout with these exercises, one set each. */
function train(db: Db, day: string, sets: [name: string, weight: number, reps: number][], minutes = 40) {
  const at = new Date(`${day}T10:00:00`);
  const id = W.startWorkout(db, null, at);
  const find = (name: string) => db.getFirstSync<{ id: string; kind: 'barbell' }>('SELECT id, load_kind AS kind FROM exercise WHERE name = ?', [name])!;
  W.addExercises(db, id, sets.map(([n]) => find(n)), 1, 5);
  W.getWorkout(db, id)!.exercises.forEach((e, i) => {
    W.changeSet(db, e, 0, { weight: sets[i][1], reps: sets[i][2] });
    W.markSet(db, e.sets[0].id, true, new Date(at.getTime() + minutes * 60000));
  });
  W.finishWorkout(db, id, new Date(at.getTime() + 5 * 3600000));
  return id;
}

test('sessions hold volume, time and records, and follow changes', () => {
  const db = testDb();
  train(db, '2026-11-02', [['Bench press', 60, 5], ['Pull-up', 0, 8]]);
  const second = train(db, '2026-11-09', [['Bench press', 62.5, 5]], 55);
  const [a, b] = S.sessions(db);
  assert.equal(S.sessions(db), S.sessions(db));
  assert.deepEqual([a.volume, a.minutes, a.records, a.exercises.map((e) => e.name)], [300, 40, 0, ['Bench press', 'Pull-up']]);
  assert.deepEqual([b.volume, b.minutes, b.records], [312.5, 55, 1]);
  const [bench, pull] = S.lifts([a, b]);
  assert.deepEqual([bench.byReps, bench.points.map((p) => p.top), pull.byReps, pull.points[0].reps], [false, [60, 62.5], true, 8]);
  W.deleteWorkout(db, second);
  assert.equal(S.sessions(db).length, 1);
});

test('an open workout and warm-ups stay out', () => {
  const db = testDb();
  const id = train(db, '2026-11-02', [['Bench press', 60, 5], ['Back squat', 40, 5]]);
  W.reopenWorkout(db, id);
  assert.equal(S.sessions(db).length, 0);
  W.setType(db, W.getWorkout(db, id)!.exercises[1], 0, 'warmup');
  W.finishWorkout(db, id);
  assert.deepEqual(S.sessions(db)[0].exercises.map((e) => e.name), ['Bench press']);
});

test('the streak measures each week against the plan of that week', () => {
  const db = testDb();
  const today = new Date('2026-12-23T09:00:00'); /* a Wednesday */
  activate(db, 'tpl_full', new Date('2026-12-01T09:00:00'));
  const goal = getRoutine(db, 'tpl_full')!.days.length;
  assert.equal(goal, 3);
  for (const monday of ['2026-12-07', '2026-12-14']) for (let i = 0; i < 3; i++) train(db, dayKey(addDays(new Date(`${monday}T00:00:00`), i * 2)), [['Bench press', 60, 5]]);
  const now = () => S.streak(S.sessions(db), S.goals(db), dayKey(today));
  assert.deepEqual([now().n, now().text], [2, '3 workouts left this week.']);
  train(db, '2026-12-21', [['Bench press', 60, 5]]);
  train(db, '2026-12-22', [['Bench press', 60, 5]]);
  assert.deepEqual([now().n, now().text], [2, 'One more workout and it becomes 3.']);
  train(db, '2026-12-23', [['Bench press', 60, 5]]);
  assert.deepEqual([now().n, now().text], [3, 'All 3 workouts done this week.']);
  activate(db, 'tpl_ppl2', today); /* six days from this week on */
  assert.deepEqual([now().n, now().weeks[11].goal, now().weeks[10].goal], [2, 6, 3]);
});

test('without any workouts nothing breaks', () => {
  const db = testDb();
  const run = S.streak([], S.goals(db), '2026-12-28');
  assert.deepEqual([run.n, run.text, run.weeks.length], [0, 'One more workout and it becomes 1.', 12]);
  assert.equal(S.recap([], '2026-12').workouts, 0);
});

test('months, with their weeks cut at the edges', () => {
  assert.equal(S.shiftMonth('2026-01', -1), '2025-12');
  assert.equal(S.shiftMonth('2026-12', 1), '2027-01');
  const cells = S.monthCells('2026-12'); /* starts on a Tuesday */
  assert.deepEqual([cells[0], cells[1], cells.length], [null, '2026-12-01', 32]);

  const db = testDb();
  train(db, '2026-11-30', [['Bench press', 60, 5]]);
  train(db, '2026-12-01', [['Bench press', 65, 5], ['Back squat', 100, 5]]);
  train(db, '2026-12-28', [['Bench press', 66, 5]]);
  const r = S.recap(S.sessions(db), '2026-12');
  assert.deepEqual([r.workouts, r.before, r.hasEarlier, r.volume, r.minutes, r.records], [2, 1, true, 1155, 80, 2]);
  assert.deepEqual(r.weeks, [{ from: 1, to: 6, volume: 825 }, { from: 28, to: 31, volume: 330 }]);
  assert.deepEqual(r.star, { name: 'Bench press', from: 60, to: 66, percent: 10 });
  assert.deepEqual(r.muscles[0], { muscle: 'chest', sets: 2 });
});

test('chart lines land on round numbers', () => {
  assert.deepEqual(S.scale([60, 72.5]).ticks, [60, 65, 70, 75]);
  assert.deepEqual(S.scale([60]).ticks, [60, 61]);
  assert.ok(S.scale([0, 12345]).ticks.length <= 5);
});

test('profile, bodyweight and age', () => {
  const db = testDb();
  assert.deepEqual(B.person(db), { name: '', sex: null, birthDate: null, height: null, weight: null });
  B.savePerson(db, { name: ' Sam ', sex: 'female', birthDate: '2000-12-29', height: 170 });
  B.saveWeight(db, 65, '2026-12-01');
  B.saveWeight(db, 64.5, '2026-12-28');
  B.saveWeight(db, 64, '2026-12-28');
  assert.deepEqual(B.person(db), { name: 'Sam', sex: 'female', birthDate: '2000-12-29', height: 170, weight: 64 });
  assert.equal(B.age('2000-12-29', '2026-12-28'), 25);
  assert.equal(B.age('2000-12-28', '2026-12-28'), 26);
});

test('ranks follow bodyweight, and need it', () => {
  const db = testDb();
  train(db, '2026-12-28', [['Bench press', 80, 6]]); /* about 96 kg for one rep */
  const me = { ...B.person(db), sex: 'male' as const, weight: 80 };
  assert.deepEqual(B.ranks(db, { ...me, weight: null }), []);
  const [bench] = B.ranks(db, me);
  assert.deepEqual([bench.lift, bench.max, bench.rank, bench.more], ['bench', 96, 2, 16]);
  assert.ok(B.ranks(db, { ...me, weight: 100 })[0].rank < bench.rank);
  assert.equal(B.level('bench', 'male', 80, 500).place, 1);
  assert.equal(B.level('bench', 'male', 80, 5).place, 0);
  assert.equal(B.rankOf('chest', [bench])?.lift, 'bench');
  assert.equal(B.rankOf('calves', [bench]), null);
  assert.deepEqual(B.overall([bench])?.rank, 2);
  const sets = B.muscleSets(db, S.sessions(db), '2026-12-28', true);
  assert.equal(sets.chest, 1);
  assert.ok(sets.triceps, 'helping muscles count too');
  assert.deepEqual(B.muscleSets(db, S.sessions(db), '2027-01-04', true), {});
});
