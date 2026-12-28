import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as E from '../src/data/export.ts';
import * as R from '../src/data/routines.ts';
import * as W from '../src/data/workouts.ts';
import type { Db } from '../src/data/types.ts';
import { testDb } from './db.ts';

const at = (day: string, time = '10:00') => new Date(`${day}T${time}:00`);
const all = (db: Db, sql: string) => db.getAllSync(sql, []).map((r) => ({ ...(r as object) }));

/* Every table a backup or a restore may touch, and the ones it must leave alone. */
const snapshot = (db: Db) => Object.fromEntries(
  ['exercise', 'exercise_setting', 'routine', 'routine_day', 'routine_exercise', 'workout', 'workout_exercise', 'workout_set', 'body_weight', 'weekly_goal', 'profile', 'share_setting']
    .map((t) => [t, all(db, `SELECT * FROM ${t} ORDER BY 1, 2`)]).concat([['exercise_muscle', all(db, 'SELECT * FROM exercise_muscle ORDER BY 1, 2')]]));

/* A person who has a bit of everything. */
function lived() {
  const db = testDb();
  const mine = R.addCustomExercise(db, { name: 'Développé "maison"', muscle: 'chest', equipment: 'Other', kind: 'stack' });
  db.runSync('INSERT INTO exercise_muscle (exercise_id, muscle) VALUES (?, ?)', [mine.id, 'triceps']);
  W.setExerciseSetting(db, mine.id, { note: 'Seat 4', rest: 90 });
  const routine = R.saveRoutine(db, {
    id: null, name: 'My plan',
    days: { 0: { name: '', short: '', items: [{ exerciseId: mine.id, name: mine.name, muscle: 'chest', kind: 'stack', sets: 2, reps: 8, paired: false }] } },
  }, at('2026-11-01'));
  R.useRoutine(db, routine, at('2026-11-02'));
  const day = R.getRoutine(db, routine)!.days[0].id;
  for (const [d, template] of [['2026-11-30', 'tpl_ppla_0'], ['2026-12-07', day]]) {
    const id = W.startWorkout(db, template, at(d));
    for (const e of W.getWorkout(db, id)!.exercises) W.toggleExercise(db, e, at(d, '10:45'));
    W.finishWorkout(db, id, at(d, '11:00'));
  }
  db.runSync("INSERT INTO body_weight (day, weight_kg) VALUES ('2026-12-01', 78.5)", []);
  db.runSync("UPDATE profile SET name = 'Sam', height_cm = 178 WHERE id = 1", []);
  return db;
}

test('cells with commas, quotes, line breaks or formulas are safe', () => {
  const row = { date: '2026-12-28', set: 1, type: 'warmup' as const, kg: 42.5, reps: 8 };
  const csv = E.toCsv([
    { ...row, workout: 'Legs, "heavy"', exercise: 'Two\nlines' },
    { ...row, workout: '=1+1', exercise: '@SUM(A1)' },
    { ...row, workout: '-2', exercise: '+3,4' },
    { ...row, workout: '\tx', exercise: '\rx' },
  ]);
  assert.ok(csv.startsWith('\uFEFFDate,Workout,Exercise,Set,Type,kg,Reps\r\n'));
  assert.ok(csv.includes('2026-12-28,"Legs, ""heavy""","Two\nlines",1,Warm-up,42.5,8\r\n'));
  assert.ok(csv.includes(",'=1+1,'@SUM(A1),"));
  assert.ok(csv.includes(`,'-2,"'+3,4",`));
  assert.ok(csv.includes(`,'\tx,"'\rx",`));
});

test('rows hold done sets of finished workouts, oldest first, for one month or all', () => {
  const db = testDb();
  const train = (day: string, finish: boolean) => {
    const id = W.startWorkout(db, 'tpl_ppla_0', at(day));
    const [a, b] = W.getWorkout(db, id)!.exercises;
    db.runSync("UPDATE workout_set SET type = 'warmup' WHERE id = ?", [a.sets[0].id]);
    W.markSet(db, a.sets[0].id, true);
    W.markSet(db, a.sets[2].id, true);
    W.markSet(db, b.sets[0].id, true);
    if (finish) W.finishWorkout(db, id, at(day, '11:00'));
  };
  train('2026-12-07', true);
  train('2026-11-30', true);
  W.finishWorkout(db, W.startWorkout(db, 'tpl_ppla_0', at('2026-12-14')), at('2026-12-14', '11:00'));
  train('2026-12-28', false);
  const rows = E.exportRows(db);
  assert.deepEqual(rows.map((r) => [r.date, r.set, r.type]), [
    ['2026-11-30', 1, 'warmup'], ['2026-11-30', 2, 'normal'], ['2026-11-30', 1, 'normal'],
    ['2026-12-07', 1, 'warmup'], ['2026-12-07', 2, 'normal'], ['2026-12-07', 1, 'normal'],
  ]);
  assert.equal(rows[0].workout, 'Push day');
  assert.equal(E.exportRows(db, '2026-12').length, 3);
  assert.deepEqual([E.workoutCount(db), E.workoutCount(db, '2026-12'), E.workoutCount(db, '2026-10'), E.savedCount(db)], [2, 1, 0, 3]);
});

test('a backup restores on a new phone', () => {
  const from = lived();
  const file = E.backup(from, at('2026-12-28'));
  assert.deepEqual(E.readBackup(file), { workouts: 2 });
  const to = testDb();
  assert.deepEqual(E.restore(to, file), { workouts: 2, routines: 1 });
  assert.deepEqual(snapshot(to), snapshot(from));
  assert.deepEqual(E.exportRows(to), E.exportRows(from));
  assert.deepEqual(R.activeRoutine(to), R.activeRoutine(from));
});

test('restore replaces what was there, and keeps the library and sharing choices', () => {
  const file = E.backup(lived());
  const to = lived();
  R.addCustomExercise(to, { name: 'Only here', muscle: 'abs', equipment: 'Other', kind: 'stack' });
  to.runSync('UPDATE share_setting SET kilos = 1 WHERE id = 1', []);
  W.startWorkout(to, 'tpl_full_0', at('2026-12-28'));
  E.restore(to, file);
  assert.equal(E.savedCount(to), 2);
  assert.equal(W.openWorkout(to), null);
  assert.equal(all(to, 'SELECT 1 FROM exercise WHERE is_custom = 1').length, 1);
  assert.equal(all(to, 'SELECT 1 FROM routine WHERE is_template = 0').length, 1);
  assert.equal(all(to, 'SELECT 1 FROM routine WHERE is_template = 1').length, 4);
  assert.deepEqual(all(to, 'SELECT kilos FROM share_setting'), [{ kilos: 1 }]);
});

const changed = (change: (data: any) => void) => {
  const data = JSON.parse(E.backup(lived()));
  change(data);
  return JSON.stringify(data);
};

test('bad files are refused and nothing changes', () => {
  const db = lived();
  const before = snapshot(db);
  const bad: [string, RegExp][] = [
    ['hello', /not a backup/],
    ['{"app":"other"}', /not a backup/],
    ['null', /not a backup/],
    [E.backup(db).slice(0, 500), /damaged/],
    [changed((d) => { d.version = 2; }), /newer version/],
    [changed((d) => { delete d.tables.workout_set; }), /damaged/],
    [changed((d) => { d.tables.profile = []; }), /damaged/],
    [changed((d) => { d.tables.workout_set[0].reps = { n: 1 }; }), /damaged/],
    [changed((d) => { d.tables.workout_set[0].reps = 'many'; }), /damaged/],
    [changed((d) => { d.tables.workout_set.at(-1).workout_exercise_id = 'nowhere'; }), /damaged/],
    [changed((d) => { d.tables.workout_exercise.at(-1).exercise_id = 'nowhere'; }), /damaged/],
    [changed((d) => { d.tables.routine_day[0].routine_id = 'tpl_full'; }), /damaged/],
    [changed((d) => { d.tables.exercise[0].is_custom = 0; }), /damaged/],
  ];
  for (const [file, message] of bad) {
    assert.throws(() => E.restore(db, file), message, file.slice(0, 40));
    assert.deepEqual(snapshot(db), before);
  }
  assert.throws(() => E.readBackup('hello'), /not a backup/);
});

test('unknown keys are ignored and links to missing things are left empty', () => {
  const file = changed((d) => {
    d.extra = 1;
    d.tables.share_setting = [{ id: 1, kilos: 1 }];
    d.tables.workout[0]['evil) VALUES (1); --'] = 'x';
    d.tables.workout[0].routine_day_id = 'tpl_gone_0';
    d.tables.profile[0].active_routine_id = 'tpl_gone';
    d.tables.profile[0].shoe_size = 44;
  });
  const db = testDb();
  E.restore(db, `\uFEFF${file}`);
  assert.equal(all(db, 'SELECT 1 FROM workout WHERE routine_day_id IS NULL').length, 1);
  assert.deepEqual(all(db, 'SELECT name, active_routine_id AS r FROM profile'), [{ name: 'Sam', r: null }]);
  assert.deepEqual(all(db, 'SELECT kilos FROM share_setting'), [{ kilos: 0 }]);
});
