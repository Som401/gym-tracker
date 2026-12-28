import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fillSample } from '../src/data/sample.ts';
import { addDays, dayKey, mondayOf } from '../src/data/dates.ts';
import * as S from '../src/data/stats.ts';
import * as W from '../src/data/workouts.ts';
import type { Db } from '../src/data/types.ts';
import { testDb } from './db.ts';

const made = (day: string, time = '17:30') => { const db = testDb(); fillSample(db, new Date(`${day}T${time}:00`)); return db; };
const last = (db: Db) => W.getWorkout(db, S.sessions(db).at(-1)!.id)!;

/* Any day of the week, the turn of the year, just after midnight and the days the clocks change. */
const DAYS: [string, string?][] = [['2026-12-28'], ['2026-12-29'], ['2026-12-30'], ['2026-12-31'], ['2027-01-01'], ['2027-01-02'], ['2027-01-03'], ['2026-12-28', '00:05'], ['2027-03-30'], ['2026-10-27']];
for (const [day, time] of DAYS) {
  test(`the sample data holds every case, made on ${day} ${time ?? ''}`, () => {
    const db = made(day, time);
    const list = S.sessions(db);
    const today = dayKey(new Date(`${day}T12:00:00`));
    const w = last(db);
    const r = W.resultOf(db, w);
    assert.deepEqual([r.improved > 0, r.same > 0, r.below > 0, r.rows.some((x) => x.verdict === 'skipped')], [true, true, true, true], JSON.stringify(r.rows.map((x) => [x.name, x.verdict, x.now, x.was])));
    const run = S.streak(list, S.goals(db), today);
    assert.deepEqual(run.weeks.map((x) => x.goal), [...Array(4).fill(3), ...Array(8).fill(5)]);
    const broken = run.weeks.filter((x) => !x.full).map((x) => x.week);
    const monday = mondayOf(new Date(`${day}T12:00:00`));
    assert.ok(broken.includes(dayKey(addDays(monday, -35))) && broken.includes(dayKey(addDays(monday, -63))), broken.join());
    assert.equal(run.n, 4 + (run.weeks[11].full ? 1 : 0));
    assert.ok(new Set(list.map((x) => x.day)).size === list.length - 1, 'one day with two workouts');
    const open = W.openWorkout(db)!;
    assert.ok(open.exercises[0].sets.every((s) => s.doneAt));
    assert.equal(open.exercises[1].sets.filter((s) => s.doneAt).length, 2);
    const types = new Set(db.getAllSync<{ type: string }>('SELECT DISTINCT type FROM workout_set', []).map((x) => x.type));
    assert.equal(types.size, 4);
    for (const x of db.getAllSync<{ at: string; day: string }>('SELECT max(done_at) AS at, day FROM workout_set s JOIN workout_exercise e ON e.id = s.workout_exercise_id JOIN workout w ON w.id = e.workout_id GROUP BY w.id', [])) if (x.at) assert.ok(new Date(x.at) <= new Date(`${day}T${time ?? '17:30'}:00`), x.day);
  });
}
