import assert from 'node:assert/strict';
import { test } from 'node:test';
import { afterSet, compare, dayTitle, loadText, matching, plates, snap, stepUp, suggest, thousands, trainedMinutes } from '../src/data/logic.ts';
import type { LastSession, PastSet, SetType, WorkoutExercise } from '../src/data/types.ts';

const past = (weight: number, reps: number[], type: SetType = 'normal'): PastSet[] => reps.map((r) => ({ weight, reps: r, type }));
const last = (sets: PastSet[], missed = 0, goal = 8): LastSession => ({ day: '2026-12-20', sets, slots: sets, missed, goal });
const ex = (sets: PastSet[], before: LastSession | null, more: Partial<WorkoutExercise> = {}): WorkoutExercise => ({
  id: 'a', exerciseId: 'x', name: 'Bench press', kind: 'barbell', targetReps: 8, superset: null, note: '', restSeconds: 120, step: 2.5, best: 70, last: before,
  sets: sets.map((s, i) => ({ ...s, id: String(i), doneAt: '2026-12-27T10:00:00Z' })), ...more,
});

test('the weight goes up one step only when every set and rep was done', () => {
  assert.equal(suggest('barbell', 2.5, 8, last(past(70, [8, 8, 8, 8])))?.weight, 72.5);
  assert.deepEqual(suggest('barbell', 2.5, 8, last(past(70, [8, 8, 7, 6]))), { weight: 70, reps: 8, why: '3 reps short last time' });
  assert.deepEqual(suggest('barbell', 2.5, 8, last(past(70, [8, 8]), 2)), { weight: 70, reps: 8, why: '2 sets missed last time' });
  assert.equal(suggest('dumbbell', 2, 10, last(past(24, [10, 10])))?.weight, 26);
  assert.equal(suggest('barbell', 2.5, 8, null), null);
});
test('a drop set does not hold the suggestion back', () => {
  assert.equal(suggest('barbell', 2.5, 8, last([...past(70, [8, 8]), ...past(55, [5], 'drop')]))?.weight, 72.5);
});
test('bodyweight goes up by a rep, or by weight once weight is added', () => {
  assert.deepEqual(suggest('bodyweight', 2.5, 8, last(past(0, [9, 8]))), { weight: 0, reps: 9, why: 'one more rep than last time' });
  assert.equal(suggest('bodyweight', 2.5, 8, last(past(5, [8, 8])))?.weight, 7.5);
});

test('better or worse: strongest set first, then total reps', () => {
  const was = last(past(70, [8, 8, 8]));
  const v = (sets: PastSet[]) => { const c = compare(ex(sets, was)); return [c.verdict, c.delta]; };
  assert.deepEqual(v(past(72.5, [8, 8, 8])), ['improved', '+2.5 kg']);
  assert.deepEqual(v(past(70, [8, 8, 8])), ['same', '']);
  assert.deepEqual(v(past(70, [8, 8, 7])), ['below', '−1 rep']);
  assert.deepEqual(v([...past(70, [8, 8, 8]), ...past(50, [8], 'drop')]), ['improved', '+8 reps']);
  assert.deepEqual(v(past(65, [12, 8, 8])), ['improved', '+4 reps']);
  assert.deepEqual(v(past(72.5, [5, 5, 5])), ['below', '−9 reps']);
});
test('warm-ups and sets not done never count', () => {
  const e = ex([...past(100, [5], 'warmup'), ...past(70, [8])], last(past(70, [8])));
  assert.equal(compare(e).verdict, 'same');
  assert.equal(compare({ ...e, sets: e.sets.map((s) => ({ ...s, doneAt: null })) }).verdict, 'skipped');
  assert.equal(compare(ex(past(70, [8]), null)).verdict, 'first');
});
test('a record needs a heavier weight than ever before', () => {
  assert.equal(compare(ex(past(72.5, [8]), last(past(70, [8])))).record, true);
  assert.equal(compare(ex(past(72.5, [8]), last(past(70, [8])), { best: 80 })).record, false);
});
test('set 1 meets set 1 of last time, whatever the warm-ups', () => {
  const e = ex([...past(40, [8], 'warmup'), ...past(72.5, [8, 8, 8])], last(past(70, [8, 7])));
  assert.deepEqual([0, 1, 2, 3].map((i) => matching(e, i)?.reps ?? null), [null, 8, 7, null]);
});

test('plates for one side, and weights the plates cannot make', () => {
  assert.deepEqual(plates('barbell', 72.5), { list: [25, 1.25], rest: 0 });
  assert.deepEqual(plates('barbell', 21), { list: [], rest: 0.5 });
  assert.deepEqual(loadText('barbell', 20), ['On each side', 'Just the 20 kg bar']);
  assert.equal(snap('barbell', 2.5, 43.5), 42.5);
  assert.equal(snap('barbell', 2.5, 5), 20);
  assert.equal(snap('dumbbell', 2, 14.4), 14);
});

test('supersets alternate, and rest comes after both', () => {
  const mk = (id: string, done: number, superset: number | null) => ex(past(50, [8, 8, 8]), null, { id, superset });
  const part = (e: WorkoutExercise, n: number) => ({ ...e, sets: e.sets.map((s, i) => ({ ...s, doneAt: i < n ? 'x' : null })) });
  const go = (a: number, b: number, from: 'a' | 'b') => {
    const list = [part(mk('a', a, 1), a), part(mk('b', b, 1), b)];
    const e = list.find((x) => x.id === from)!;
    const r = afterSet(list, e, (from === 'a' ? a : b) - 1);
    return [r.rest, r.goTo.id];
  };
  assert.deepEqual(go(1, 0, 'a'), [false, 'b']);
  assert.deepEqual(go(1, 1, 'b'), [true, 'a']);
  assert.deepEqual(go(3, 3, 'b'), [true, 'b']);
});
test('no rest before a drop set', () => {
  const e = ex([...past(70, [8]), ...past(55, [8], 'drop')], null);
  e.sets[1].doneAt = null;
  assert.equal(afterSet([e], e, 0).rest, false);
});

test('day names and numbers', () => {
  assert.equal(dayTitle([{ muscle: 'chest', sets: 4 }, { muscle: 'triceps', sets: 3 }]).name, 'Chest and arms');
  assert.equal(thousands(1234567), '1,234,567');
  assert.equal(thousands(850), '850');
});

test('a planned number of reps that went up is not called a miss', () => {
  assert.deepEqual(suggest('barbell', 2.5, 10, last(past(70, [8, 8]))), { weight: 70, reps: 10, why: '10 reps now, 8 last time' });
});

test('a missed set does not send bodyweight reps back to the plan', () => {
  assert.equal(suggest('bodyweight', 2.5, 8, last(past(0, [13, 13]), 1))?.reps, 13);
});

test('one step up always lands on a weight the dial has', () => {
  assert.equal(stepUp('barbell', 5, 62.5), 65);
  assert.equal(stepUp('barbell', 2.5, 62.5), 65);
  assert.equal(stepUp('barbell', 2.5, 400), 400);
  assert.equal(stepUp('dumbbell', 2.5, 8), 10);
});

test('a workout carried on days later does not count the days between', () => {
  const at = (day: number, h: number, m: number) => new Date(2026, 11, day, h, m).toISOString();
  assert.equal(trainedMinutes(at(1, 18, 0), [at(1, 18, 30), at(1, 18, 10), at(3, 9, 0), at(3, 9, 5)]), 35);
  assert.equal(trainedMinutes(at(1, 18, 0), []), 0);
});
