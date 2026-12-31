import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as E from '../src/data/export.ts';
import * as F from '../src/data/routineFile.ts';
import * as R from '../src/data/routines.ts';
import * as W from '../src/data/workouts.ts';
import type { Db } from '../src/data/types.ts';
import { testDb } from './db.ts';

const TABLES = ['exercise', 'exercise_muscle', 'exercise_setting', 'routine', 'routine_day', 'routine_exercise', 'workout', 'workout_set', 'weekly_goal', 'profile'];
const snapshot = (db: Db) => TABLES.map((t) => db.getAllSync(`SELECT * FROM ${t} ORDER BY 1, 2`, []).map((r) => ({ ...(r as object) })));
const plan = (db: Db, id: string) => {
  const r = R.getRoutine(db, id)!;
  return { name: r.name, days: r.days.map((d) => ({ w: d.weekday, name: d.name, short: d.shortName, items: d.items.map((x) => [x.name, x.muscle, x.kind, x.sets, x.reps, x.superset]) })) };
};
const item = (exerciseId: string, paired = false) => ({ exerciseId, name: '', muscle: 'chest' as const, kind: 'barbell' as const, sets: 4, reps: 6, paired });

/* A routine with a superset, an own exercise with a second muscle, a private note, and a custom day name. */
function sender() {
  const db = testDb();
  const own = R.addCustomExercise(db, { name: 'Développé maison', muscle: 'chest', equipment: 'Machine', kind: 'stack' });
  db.runSync('INSERT INTO exercise_muscle (exercise_id, muscle) VALUES (?, ?)', [own.id, 'triceps']);
  R.addCustomExercise(db, { name: 'Unused secret', muscle: 'abs', equipment: 'Other', kind: 'bodyweight' });
  W.setExerciseSetting(db, own.id, { note: 'Bad shoulder', rest: 90 });
  db.runSync("UPDATE profile SET name = 'Sam', height_cm = 178 WHERE id = 1", []);
  const id = R.saveRoutine(db, { id: null, name: 'Été plan', days: {
    0: { name: 'Heavy chest', short: 'Heavy', items: [item('ex_bench-press', true), item(own.id), item('ex_pull-up')] },
    3: { name: '', short: '', items: [item('ex_back-squat')] },
  } });
  return { db, id, own };
}

test('a routine arrives the same on another phone', () => {
  const from = sender();
  const to = testDb();
  const file = F.routineFile(from.db, from.id);
  const seen = F.readRoutineFile(to, file);
  assert.deepEqual(seen.added.map((x) => x.name), ['Développé maison']);
  const id = F.addRoutineFile(to, file);
  assert.deepEqual(plan(to, id), plan(from.db, from.id));
  assert.equal(R.getRoutine(to, id)!.isTemplate, false);
  assert.equal(R.activeRoutine(to), null);
  const got = R.listExercises(to).find((x) => x.name === 'Développé maison')!;
  assert.notEqual(got.id, from.own.id);
  assert.deepEqual(to.getAllSync<{ muscle: string }>('SELECT muscle FROM exercise_muscle WHERE exercise_id = ?', [got.id]).map((m) => m.muscle), ['triceps']);
  /* It can be trained right away. */
  assert.equal(W.getWorkout(to, W.startWorkout(to, R.getRoutine(to, id)!.days[0].id))!.exercises.length, 3);
});

test('every ready-made routine can be sent', () => {
  const db = testDb();
  for (const r of R.listRoutines(db)) assert.deepEqual(plan(db, F.addRoutineFile(db, F.routineFile(db, r.id))), plan(db, r.id));
});

test('nothing about the person is in the file', () => {
  const { db, id } = sender();
  const file = F.routineFile(db, id);
  for (const secret of ['Bad shoulder', 'Unused secret', 'Sam', '178', 'weight', 'note']) assert.ok(!file.includes(secret), secret);
});

test('looking changes nothing, and adding leaves what is there alone', () => {
  const { db, id } = sender();
  R.useRoutine(db, id);
  const before = snapshot(db);
  const file = F.routineFile(db, id);
  F.readRoutineFile(db, file);
  assert.deepEqual(snapshot(db), before);
  const copy = F.addRoutineFile(db, file);
  assert.notEqual(copy, id);
  assert.equal(R.activeRoutine(db)!.id, id);
  const own = R.listExercises(db).filter((x) => x.isCustom);
  assert.equal(own.length, 2);
  R.deleteRoutine(db, copy);
  db.runSync('DELETE FROM routine WHERE id = ?', [copy]);
  assert.deepEqual(snapshot(db), before);
});

const changed = (change: (data: any) => void) => {
  const { db, id } = sender();
  const data = JSON.parse(F.routineFile(db, id));
  change(data);
  return JSON.stringify(data);
};

test('exercises that are the same here become one, and supersets stay pairs', () => {
  const db = testDb();
  const id = F.addRoutineFile(db, changed((d) => {
    d.exercises[0].name = 'BENCH PRESS';
    d.days[0].items.forEach((x: any) => { x.paired = true; });
    d.days[1].items = ['ex_back-squat', 'ex_deadlift', 'ex_pull-up'].map((exercise) => ({ exercise, sets: 3, reps: 8, paired: true }));
  }));
  const days = R.getRoutine(db, id)!.days;
  assert.deepEqual(days[0].items.map((x) => [x.name, x.superset]), [['Bench press', null], ['Pull-up', null]]);
  assert.deepEqual(days[1].items.map((x) => x.superset), [0, 0, null]);
  assert.equal(R.listExercises(db).filter((x) => x.isCustom).length, 0);
});

test('bad files are refused and nothing changes', () => {
  const { db, id } = sender();
  const before = snapshot(db);
  const bad: [string, RegExp][] = [
    ['hello', /not a routine/], ['null', /not a routine/], ['[]', /not a routine/], ['{"app":"other"}', /not a routine/],
    [E.backup(db), /full backup/],
    [F.routineFile(db, id).slice(0, 300), /damaged/],
    [changed((d) => { d.version = 2; }), /newer version/],
    [changed((d) => { d.days[0].items[0].exercise = 'ex_from-the-future'; }), /newer version/],
    [changed((d) => { d.days[0].items[0].exercise = 'nowhere'; }), /damaged/],
    [changed((d) => { d.days = []; }), /damaged/],
    [changed((d) => { d.days[0].items = []; }), /damaged/],
    [changed((d) => { d.days[1].weekday = 0; }), /damaged/],
    [changed((d) => { d.days[0].weekday = 7; }), /damaged/],
    [changed((d) => { d.days[0].items[0].sets = 0; }), /damaged/],
    [changed((d) => { d.days[0].items[0].reps = '8'; }), /damaged/],
    [changed((d) => { d.exercises[0].muscle = 'toString'; }), /damaged/],
    [changed((d) => { d.exercises[0].kind = 'rocket'; }), /damaged/],
    [changed((d) => { d.name = ' '; }), /damaged/],
    [changed((d) => { d.extra = 'x'.repeat(200001); }), /damaged/],
  ];
  for (const [file, message] of bad) {
    assert.throws(() => F.addRoutineFile(db, file), message, file.slice(0, 60));
    assert.deepEqual(snapshot(db), before);
  }
  assert.throws(() => E.readBackup(F.routineFile(db, id)), /not a backup/);
});

test('file names are plain', () => {
  assert.equal(F.routineFileName('Été plan!'), 'routine-ete-plan.json');
  assert.equal(F.routineFileName('💪'), 'routine-plan.json');
});
