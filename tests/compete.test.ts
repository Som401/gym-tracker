import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Line } from '../src/data/board.ts';
import * as K from '../src/data/compete.ts';

type Lifts = Partial<Record<'squat' | 'dead' | 'bench' | 'ohp' | 'row' | 'curl', [kg: number | null, score: number]>>;
const line = (name: string, lifts: Lifts): Line => ({
  id: name, name, mine: name === 'me', week: null, score: null, records: null,
  lifts: Object.entries(lifts).map(([lift, [kg, score]]) => ({ lift: lift as 'squat', kg, score })),
});
const short = (list: K.Entry[]) => list.map((e) => [e.who.name, e.value, e.place]);

const me = line('me', { squat: [100, 1.57], bench: [80, 2], curl: [20, 5] });
const big = line('Karim', { squat: [180, 1.5], dead: [220, 2], bench: [80, 1], ohp: [60, 1], row: [100, 1] });
const quiet = line('Sara', { squat: [null, 3], bench: [null, 2.5] });
const nobody = line('Yanis', {});

test('the heaviest wins, equal weights share a place, and private kilos stay out', () => {
  assert.deepEqual(short(K.standings([me, big, quiet, nobody], 'squat', 'kilos')), [['Karim', 180, 1], ['me', 100, 2], ['Sara', null, null], ['Yanis', null, null]]);
  const bench = K.standings([me, big, quiet, line('Tom', { bench: [70, 1] })], 'bench', 'kilos');
  assert.deepEqual(short(bench), [['me', 80, 1], ['Karim', 80, 1], ['Tom', 70, 3], ['Sara', null, null]]);
  assert.deepEqual(bench.map((e) => e.hidden), [false, false, false, true]);
});

test('pound for pound goes by the score, so fewer kilos can win and private kilos still count', () => {
  assert.deepEqual(short(K.standings([me, big, quiet, nobody], 'squat', 'pound')), [['Sara', 60, 1], ['me', 30, 2], ['Karim', 30, 2], ['Yanis', null, null]]);
});

test('the total adds the five lifts, and a missing one counts as nothing', () => {
  const kilos = K.standings([me, big, quiet], 'total', 'kilos');
  assert.deepEqual(short(kilos), [['Karim', 640, 1], ['me', 180, 2], ['Sara', null, null]]);
  assert.deepEqual(kilos.map((e) => e.lifts), [5, 2, 0], 'the curl is not part of it');
  assert.deepEqual(short(K.standings([me, big, quiet], 'total', 'pound')), [['Karim', 26, 1], ['Sara', 22, 2], ['me', 14, 3]]);
});

test('the line about me', () => {
  const say = (list: Line[], e: K.EventId, by: K.By = 'kilos') => K.gap(K.standings(list, e, by), by);
  assert.equal(say([me, big], 'squat'), '80 kg behind Karim.');
  assert.equal(say([me, big], 'bench'), 'Level with Karim.');
  assert.equal(say([me, line('Tom', { bench: [70, 1.95] })], 'bench'), '10 kg ahead of Tom.');
  assert.equal(say([me, line('Tom', { bench: [70, 1.95] })], 'bench', 'pound'), '2 points ahead of Tom.');
  assert.equal(say([me, big], 'dead'), 'Save a workout with this lift to join in.');
  assert.equal(say([me, nobody], 'squat'), 'Nobody to beat here yet.');
  assert.equal(say([me, nobody], 'row'), 'Nobody has done this lift yet.');
  /* The next one up, not the leader */
  assert.equal(say([me, big, line('Lea', { squat: [110, 1] })], 'squat'), '10 kg behind Lea.');
});

test('who holds each lift', () => {
  const held = K.holders([me, big, nobody], 'kilos');
  assert.deepEqual(held.map((h) => [h.id, h.who.map((w) => w.name), h.value]), [
    ['squat', ['Karim'], 180], ['dead', ['Karim'], 220], ['bench', ['me', 'Karim'], 80], ['ohp', ['Karim'], 60], ['row', ['Karim'], 100]]);
  assert.deepEqual(K.holders([nobody], 'kilos')[0], { id: 'squat', name: 'Squat', who: [], value: null });
});
