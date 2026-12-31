/* The rules of the friends board: what leaves the phone, who is ahead, and how two people compare. */
import { LIFTS, RANKS, type Ranked, level, overall, person, ranks } from './body.ts';
import { addDays, dayKey, fromKey } from './dates.ts';
import { many } from './logic.ts';
import { goals, monthOf, sessions, streak } from './stats.ts';
import type { Db, LiftId } from './types.ts';

/* ---- What a person shares ---- */

export type Share = { weeks: boolean; ranks: boolean; kilos: boolean; records: boolean };

export function shareSettings(db: Db): Share {
  const s = db.getFirstSync<Record<keyof Share, number>>('SELECT weeks, ranks, kilos, records FROM share_setting WHERE id = 1', []);
  return { weeks: !!s?.weeks, ranks: !!s?.ranks, kilos: !!s?.kilos, records: !!s?.records };
}

/* Kilos only make sense next to ranks, so they go on and off together where needed. */
export function setShare(db: Db, key: keyof Share, on: boolean) {
  const next = { ...shareSettings(db), [key]: on };
  if (key === 'ranks' && !on) next.kilos = false;
  if (key === 'kilos' && on) next.ranks = true;
  db.runSync('UPDATE share_setting SET weeks = ?, ranks = ?, kilos = ?, records = ? WHERE id = 1', [next.weeks, next.ranks, next.kilos, next.records].map(Number));
}

export type Week = { done: number; plan: number; /* full weeks in a row */ streak: number };
export type LiftScore = { lift: LiftId; /* 0 to 5 on the rank ladder */ score: number; kg: number | null };
export type BoardEvent = { key: string; day: string } & (
  | { kind: 'record'; lift: string; gained: number }
  | { kind: 'level'; lift: string; level: number }
  | { kind: 'streak'; weeks: number });

/* A person on the board. null means that they don't share it, or have nothing to share yet. */
export type Member = { name: string; week: Week | null; score: number | null; lifts: LiftScore[]; /* this month */ records: number | null };
export type Friend = Member & { id: string };
export type FriendEvent = BoardEvent & { friend: string; cheers: number; cheered: boolean };
export type Board = { friends: Friend[]; events: FriendEvent[]; /* only the person who started a board can remove others */ canRemove: boolean };

export const down = (n: number) => Math.floor(n * 10 + 1e-6) / 10;

/* My own line on the board, with everything in it. Only this phone sees it like this. */
export function me(db: Db, today: string): Member {
  const who = person(db);
  const list = sessions(db);
  const run = streak(list, goals(db), today);
  const mine = ranks(db, who);
  const now = run.weeks[run.weeks.length - 1];
  return {
    name: who.name, week: { done: now.done, plan: now.goal, streak: run.n }, score: meanScore(mine),
    lifts: mine.map((r) => ({ lift: r.lift, score: r.place * 5, kg: r.max })),
    records: list.filter((s) => monthOf(s.day) === monthOf(today)).reduce((a, s) => a + s.records, 0),
  };
}
const meanScore = (list: Ranked[]) => { const all = overall(list); return all && all.rank + all.share; };

/* Records, new ranks and full weeks since `from`, newest first. */
export function myEvents(db: Db, today: string, from: string): BoardEvent[] {
  const list = sessions(db);
  const out: BoardEvent[] = [];
  const { sex, weight } = person(db);
  const best = new Map<LiftId, number>();
  for (const s of list) for (const e of s.exercises) {
    if (e.record) out.push({ key: `record:${s.id}:${e.exerciseId}`, day: s.day, kind: 'record', lift: e.name, gained: e.gained });
    if (!e.lift || !sex || !weight || !e.top) continue;
    const before = best.get(e.lift);
    const now = level(e.lift, sex, weight, Math.round(e.strength)).rank;
    if (before !== undefined && now > before) out.push({ key: `level:${s.id}:${e.lift}`, day: s.day, kind: 'level', lift: e.name, level: now });
    best.set(e.lift, Math.max(before ?? 0, now));
  }
  const run = streak(list, goals(db), today);
  const now = run.weeks[run.weeks.length - 1];
  /* the workout that made this week full */
  const last = now.full && run.n > 1 ? list.filter((s) => s.day >= now.week)[now.goal - 1] : undefined;
  if (last) out.push({ key: `streak:${now.week}`, day: last.day, kind: 'streak', weeks: run.n });
  return out.filter((e) => e.day >= from && e.day <= today).sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
}

export type Shared = { week: Week | null; score: number | null; lifts: LiftScore[]; events: BoardEvent[] };

/*
 * Exactly what may leave the phone, after the switches. Everything sent to friends has to come from here:
 * no bodyweight, age, height, sets, notes or routines. Scores are rounded down, so they say less about bodyweight.
 */
export function toShare(db: Db, today: string): Shared {
  const on = shareSettings(db);
  const all = me(db, today);
  const allowed = { record: on.records, level: on.ranks, streak: on.weeks };
  return {
    week: on.weeks ? all.week : null,
    score: on.ranks && all.score !== null ? down(all.score) : null,
    lifts: on.ranks ? all.lifts.map((l) => ({ lift: l.lift, score: down(l.score), kg: on.kilos ? l.kg : null })) : [],
    events: myEvents(db, today, dayKey(addDays(fromKey(today), -31))).filter((e) => allowed[e.kind]),
  };
}

/* ---- Who is ahead ---- */

export type Line = Member & { id: string; mine: boolean };
export const lines = (mine: Member, friends: Friend[]): Line[] => [{ ...mine, id: 'me', mine: true }, ...friends.map((f) => ({ ...f, mine: false }))];

const part = (w: Week | null) => (w ? w.done / w.plan : -1);
/* By the share of each person's own plan, so three days a week can beat six. */
export const byWeek = (list: Line[]) => [...list].sort((a, b) => part(b.week) - part(a.week) || (b.week?.done ?? 0) - (a.week?.done ?? 0));
export const byStrength = (list: Line[]) => [...list].sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
export const placeOf = (list: Line[]) => list.findIndex((x) => x.mine);
export const nth = (i: number) => { const n = i + 1; const t = n % 100; return `${n}${t > 10 && t < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`; };

/* What one more workout would do to my place. */
export function weekHint(list: Line[], lastDay: boolean) {
  const mine = list.find((x) => x.mine)!.week!;
  if (mine.done >= mine.plan) return 'Your week is complete.';
  const then = placeOf(byWeek(list.map((x) => (x.mine ? { ...x, week: { ...mine, done: mine.done + 1 } } : x))));
  if (then < placeOf(byWeek(list))) return `One more workout and you’re ${nth(then)}.`;
  return lastDay ? 'The week ends tonight.' : `${many(mine.plan - mine.done, 'workout')} left in your week.`;
}

export const rankAt = (score: number) => Math.max(0, Math.min(4, Math.floor(score)));
export const liftName = (id: LiftId) => LIFTS.find((l) => l.id === id)!.name;
export const bestLift = (m: Member) => [...m.lifts].sort((a, b) => b.score - a.score)[0]?.lift ?? null;

/* Lift by lift. Only lifts that both have done count for the score. */
export function versus(mine: Member, them: Member) {
  const find = (m: Member, id: LiftId) => m.lifts.find((l) => l.lift === id) ?? null;
  const rows = LIFTS.map(({ id, name }) => ({ id, name, mine: find(mine, id), theirs: find(them, id) })).filter((r) => r.mine || r.theirs);
  const both = rows.filter((r) => r.mine && r.theirs);
  const ahead = both.filter((r) => r.mine!.score > r.theirs!.score).length;
  const behind = both.filter((r) => r.mine!.score < r.theirs!.score).length;
  return { rows, ahead, behind, compared: both.length, say: !both.length ? 'No lifts to compare yet' : ahead === behind ? 'Level on lifts' : ahead > behind ? 'You lead on lifts' : `${them.name} leads on lifts` };
}

/* ---- Lately ---- */

export type News = { key: string; day: string; friend: string | null; text: string; cheers: number; cheered: boolean };

function tell(e: BoardEvent) {
  if (e.kind === 'record') return `beat a ${e.lift.toLowerCase()} record by ${e.gained} kg`;
  return e.kind === 'level' ? `reached ${RANKS[e.level]} in ${e.lift.toLowerCase()}` : `made it ${e.weeks} full weeks in a row`;
}

/* Several records on one day become one line, so one good workout doesn't fill the page. */
export function news(mine: BoardEvent[], theirs: FriendEvent[], name: (id: string) => string, most = 8): News[] {
  const own: News[] = [];
  for (const e of mine) {
    const same = mine.filter((x) => x.kind === 'record' && x.day === e.day);
    if (e.kind === 'record' && same.length > 1) {
      if (same[0] === e) own.push({ key: e.key, day: e.day, friend: null, text: `You set ${same.length} new records`, cheers: 0, cheered: false });
    } else own.push({ key: e.key, day: e.day, friend: null, text: `You ${tell(e)}`, cheers: 0, cheered: false });
  }
  const others = theirs.map((e) => ({ key: e.key, day: e.day, friend: e.friend, text: `${name(e.friend)} ${tell(e)}`, cheers: e.cheers, cheered: e.cheered }));
  return [...others, ...own.slice(0, 3)].sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0)).slice(0, most);
}

export const sharedList = (s: Share) => {
  const on = [s.weeks && 'workouts', s.ranks && 'ranks', s.kilos && 'kilos', s.records && 'records'].filter((x) => x !== false);
  return !on.length ? 'Nothing' : `Your ${on.length > 1 ? `${on.slice(0, -1).join(', ')} and ${on[on.length - 1]}` : on[0]}`;
};

