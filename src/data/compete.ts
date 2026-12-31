/* The competition between friends in five lifts: who is first in each one, and in all of them together. */
import { type Line, down } from './board.ts';
import type { LiftId } from './types.ts';

export const EVENTS = [
  { id: 'squat', name: 'Squat' }, { id: 'dead', name: 'Deadlift' }, { id: 'bench', name: 'Bench press' },
  { id: 'ohp', name: 'Shoulder press' }, { id: 'row', name: 'Barbell row' },
] as const satisfies readonly { id: LiftId; name: string }[];
export type EventId = (typeof EVENTS)[number]['id'] | 'total';

/* 'kilos' is the most weight. 'pound' is pound for pound: the strength score, which is already set against bodyweight and sex. */
export type By = 'kilos' | 'pound';

export type Entry = {
  who: Line;
  /* kilos, or points from 0 to 100. null when there is nothing to rank */ value: number | null;
  /* equal values share a place. null without a value */ place: number | null;
  /* how many of the five lifts are in the total */ lifts: number;
  /* the person has lifts here, but keeps the kilos private */ hidden: boolean;
};

/* Friends' scores arrive rounded down, so mine is rounded the same way before comparing. */
const points = (score: number) => Math.round(down(score) * 20);

function entry(who: Line, event: EventId, by: By): Omit<Entry, 'place'> {
  const ids: LiftId[] = event === 'total' ? EVENTS.map((e) => e.id) : [event];
  const done = who.lifts.filter((l) => ids.includes(l.lift));
  const counted = by === 'kilos' ? done.filter((l) => l.kg !== null) : done;
  const sum = counted.reduce((a, l) => a + (by === 'kilos' ? l.kg! : points(l.score)), 0);
  /* A lift that is missing counts as nothing, so doing all five pays off. */
  const value = !counted.length ? null : by === 'kilos' ? sum : Math.round(sum / ids.length);
  return { who, value, lifts: counted.length, hidden: done.length > 0 && !counted.length };
}

/* Best first. People without a value come last. */
export function standings(list: Line[], event: EventId, by: By): Entry[] {
  const all = list.map((who) => entry(who, event, by)).sort((a, b) => (b.value ?? -1) - (a.value ?? -1));
  return all.map((e) => ({ ...e, place: e.value === null ? null : all.findIndex((x) => x.value === e.value) + 1 }));
}

export const unit = (by: By, value: number) => (by === 'kilos' ? `${value} kg` : `${value} ${value === 1 ? 'point' : 'points'}`);

/* What it takes for me to move up, or how safe my lead is. */
export function gap(list: Entry[], by: By): string {
  const mine = list.find((e) => e.who.mine)!;
  const others = list.filter((e) => !e.who.mine && e.value !== null);
  if (mine.value === null) return others.length ? 'Save a workout with this lift to join in.' : 'Nobody has done this lift yet.';
  if (!others.length) return 'Nobody to beat here yet.';
  const above = others.filter((e) => e.value! > mine.value!).pop();
  if (above) return `${unit(by, above.value! - mine.value)} behind ${above.who.name}.`;
  const next = others[0];
  return next.value === mine.value ? `Level with ${next.who.name}.` : `${unit(by, mine.value - next.value!)} ahead of ${next.who.name}.`;
}

/* The people in first place of each lift, more than one when they are level. */
export const holders = (list: Line[], by: By) => EVENTS.map((e) => {
  const first = standings(list, e.id, by).filter((x) => x.place === 1);
  return { ...e, who: first.map((x) => x.who), value: first[0]?.value ?? null };
});
