import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as F from '../src/data/board.ts';
import { savePerson, saveWeight } from '../src/data/body.ts';
import { exampleService } from '../src/data/friendsExample.ts';
import type { Db } from '../src/data/types.ts';
import * as W from '../src/data/workouts.ts';
import { testDb } from './db.ts';

const TODAY = '2026-12-23';

function bench(db: Db, day: string, weight: number, reps = 5) {
  const at = new Date(`${day}T10:00:00`);
  const id = W.startWorkout(db, null, at);
  const x = db.getFirstSync<{ id: string; kind: 'barbell' }>("SELECT id, load_kind AS kind FROM exercise WHERE name = 'Bench press'", [])!;
  W.addExercises(db, id, [x], 1, 5);
  const e = W.getWorkout(db, id)!.exercises[0];
  W.changeSet(db, e, 0, { weight, reps });
  W.markSet(db, e.sets[0].id, true, at);
  W.finishWorkout(db, id, at);
}

function someone() {
  const db = testDb();
  savePerson(db, { name: 'Sam', sex: 'male', birthDate: '1990-05-06', height: 183 });
  saveWeight(db, 77.5, '2026-12-01');
  W.setExerciseSetting(db, db.getFirstSync<{ id: string }>("SELECT id FROM exercise WHERE name = 'Bench press'", [])!.id, { note: 'secret note' });
  bench(db, '2026-12-14', 60);
  bench(db, '2026-12-22', 70);
  return db;
}

test('only what the switches allow leaves the phone', () => {
  const db = someone();
  const all = F.toShare(db, TODAY);
  assert.deepEqual(Object.keys(all).sort(), ['events', 'lifts', 'score', 'week']);
  assert.deepEqual(all.week, { done: 1, plan: 1, streak: 2 });
  assert.equal(all.lifts[0].kg, null, 'kilos are off at first');
  assert.equal(all.lifts[0].score * 10 % 1, 0, 'scores have one decimal');
  assert.ok(all.events.some((e) => e.kind === 'record' && e.gained === 10));
  for (const secret of ['77.5', '1990', '183', 'secret', 'Sam']) assert.ok(!JSON.stringify(all).includes(secret), secret);

  F.setShare(db, 'kilos', true);
  assert.equal(F.toShare(db, TODAY).lifts[0].kg, 82);
  F.setShare(db, 'ranks', false);
  assert.deepEqual([F.shareSettings(db).kilos, F.toShare(db, TODAY).lifts, F.toShare(db, TODAY).score], [false, [], null]);
  assert.ok(!F.toShare(db, TODAY).events.some((e) => e.kind === 'level'));
  F.setShare(db, 'records', false);
  F.setShare(db, 'weeks', false);
  assert.deepEqual(F.toShare(db, TODAY), { week: null, score: null, lifts: [], events: [] });
  F.setShare(db, 'kilos', true);
  assert.equal(F.shareSettings(db).ranks, true, 'kilos need ranks');
});

test('new ranks, records and full weeks become news once', () => {
  const db = someone();
  const kinds = F.myEvents(db, TODAY, '2026-12-01').map((e) => e.kind).sort();
  assert.deepEqual(kinds, ['level', 'record', 'streak']);
  assert.equal(new Set(F.myEvents(db, TODAY, '2026-12-01').map((e) => e.key)).size, 3);
  assert.deepEqual(F.myEvents(db, TODAY, '2026-12-23'), []);
});

const member = (name: string, done: number, plan: number, score: number | null): F.Friend => ({ id: name, name, week: { done, plan, streak: 0 }, score, lifts: [], records: 0 });

test('the week board goes by each plan, the strength board by score', () => {
  const list = F.lines(member('me', 2, 3, 1.5), [member('a', 4, 6, 2.5), member('b', 3, 3, null), { ...member('c', 0, 3, 0.2), week: null }]);
  assert.deepEqual(F.byWeek(list).map((x) => x.name), ['b', 'a', 'me', 'c']);
  assert.deepEqual(F.byStrength(list).map((x) => x.name), ['a', 'me', 'c', 'b']);
  assert.equal(F.weekHint(list, false), 'One more workout and you’re 1st.');
  assert.deepEqual([0, 1, 2, 3, 10, 11, 12, 20].map(F.nth), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st']);
});

test('comparing counts only lifts both have done', () => {
  const a = { ...member('me', 1, 3, 2), lifts: [{ lift: 'bench', score: 2, kg: 80 }, { lift: 'squat', score: 1, kg: 90 }] as F.LiftScore[] };
  const b = { ...member('Lea', 1, 3, 2), lifts: [{ lift: 'bench', score: 1, kg: null }, { lift: 'dead', score: 3, kg: null }] as F.LiftScore[] };
  const v = F.versus(a, b);
  assert.deepEqual([v.rows.map((r) => r.id), v.compared, v.ahead, v.behind, v.say], [['bench', 'dead', 'squat'], 1, 1, 0, 'You lead on lifts']);
  assert.equal(F.versus({ ...a, lifts: [] }, b).say, 'No lifts to compare yet');
});

test('the example board remembers, cheers, removes and leaves', async () => {
  let kept: string | null = null;
  const make = () => exampleService({ read: () => kept, save: (v) => { kept = v; } }, () => new Date('2026-12-21T12:00:00')); /* a Monday */
  const s = make();
  assert.equal(s.connected, false);
  assert.equal(await s.load(), null);
  await s.start('Sam', F.toShare(someone(), TODAY));
  assert.deepEqual((await s.load())!.friends, []);
  assert.ok(!kept!.includes('Sam'), 'nothing about the person is kept');
  await s.fill!();
  const board = (await make().load())!;
  assert.equal(board.friends.length, 5);
  assert.ok(board.friends.every((f) => f.week!.done <= 1), 'one day into the week');
  await s.cheer('example-1', true);
  const cheered = (await s.load())!.events.find((e) => e.key === 'example-1')!;
  assert.deepEqual([cheered.cheers, cheered.cheered], [3, true]);
  await s.remove('karim');
  assert.ok(!(await s.load())!.events.some((e) => e.friend === 'karim'));
  await s.leave();
  assert.equal(await s.load(), null);
});
