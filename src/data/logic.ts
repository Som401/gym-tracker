/* The training rules. No database and no screens here, so they are easy to read, test and change. */
import type { LastSession, LoadKind, Muscle, PastSet, WorkoutExercise, WorkoutSet } from './types.ts';

export const BAR_KG = { barbell: 20, ez_bar: 10 };
export const DEFAULT_REST = 120;

/* The weights a person can pick, per kind of load. `first` is where a new exercise starts. */
export const LOAD: Record<LoadKind, { min: number; max: number; step: number; steps: number[]; first: number }> = {
  barbell: { min: 20, max: 400, step: 2.5, steps: [1, 2.5, 5], first: 40 },
  ez_bar: { min: 10, max: 150, step: 2.5, steps: [1, 2.5, 5], first: 20 },
  dumbbell: { min: 1, max: 100, step: 2, steps: [1, 2, 2.5], first: 12 },
  stack: { min: 0, max: 500, step: 5, steps: [1, 2.5, 5, 10], first: 30 },
  bodyweight: { min: 0, max: 150, step: 2.5, steps: [1, 1.25, 2.5, 5], first: 0 },
};
export const MAX_REPS = 60;

/* Dumbbells step from 0 so 2 kg steps land on 10, 12, 14 and 2.5 kg steps on 10, 12.5, 15. */
export function dialRange(kind: LoadKind, step: number) {
  const l = LOAD[kind];
  const min = kind === 'dumbbell' ? step : l.min;
  return { min, step, count: Math.floor((l.max - min) / step) + 1 };
}

const round = (n: number) => Math.round(n * 100) / 100;

export function snap(kind: LoadKind, step: number, weight: number) {
  const r = dialRange(kind, step);
  const i = Math.max(0, Math.min(r.count - 1, Math.round((weight - r.min) / step)));
  return round(r.min + i * step);
}

/* The next weight up that the dial has. It matters after a change of step: from 62.5 in steps of 5 comes 65, not 67.5. */
export function stepUp(kind: LoadKind, step: number, weight: number) {
  const { min, count } = dialRange(kind, step);
  const i = Math.floor((weight - min) / step + 0.001) + 1;
  return Math.max(weight, round(min + Math.max(0, Math.min(count - 1, i)) * step));
}

/* Epley's estimated one-rep max. Bodyweight exercises count reps, plus any added weight. */
export const strength = (kind: LoadKind, s: { weight: number; reps: number }) =>
  kind === 'bodyweight' ? s.reps + s.weight : s.weight * (1 + s.reps / 30);

export const working = <T extends PastSet>(sets: T[]) => sets.filter((s) => s.type !== 'warmup');
export const doneSets = (sets: WorkoutSet[]) => working(sets).filter((s) => s.doneAt);
export const volume = (sets: PastSet[]) => sets.reduce((a, s) => a + s.weight * s.reps, 0);

/* Minutes of training, from the start and the times the sets were ticked. A break of more than three hours is not training: the workout was carried on later. */
export function trainedMinutes(startedAt: string, times: string[]) {
  let sum = 0;
  let from = Date.parse(startedAt);
  for (const t of times.map((x) => Date.parse(x)).sort((a, b) => a - b)) {
    if (t - from <= 3 * 3600000) sum += Math.max(0, t - from);
    from = t;
  }
  return times.length ? Math.max(1, Math.round(sum / 60000)) : 0;
}

export type Suggestion = { weight: number; reps: number; why: string };

/*
 * Next weight: when every planned set and rep was done last time, one step up. Otherwise the same weight again.
 * Drop sets are lighter on purpose, so they never hold the weight back.
 * Bodyweight without added weight goes up by one rep instead.
 */
export function suggest(kind: LoadKind, step: number, goal: number, last: LastSession | null): Suggestion | null {
  const sets = last?.sets.filter((s) => s.type !== 'drop') ?? [];
  if (!last || !sets.length) return null;
  const weight = Math.max(...sets.map((s) => s.weight));
  const short = sets.reduce((a, s) => a + Math.max(0, goal - s.reps), 0);
  const fewest = Math.min(...sets.map((s) => s.reps));
  const free = kind === 'bodyweight' && weight === 0;
  /* Without added weight the reps are what grew, so a missed set must not send them back to the plan. */
  if (last.missed) return { weight, reps: free ? Math.max(goal, fewest) : goal, why: `${many(last.missed, 'set')} missed last time` };
  if (short && fewest >= last.goal) return { weight, reps: goal, why: `${goal} reps now, ${last.goal} last time` };
  if (short) return { weight, reps: goal, why: `${many(short, 'rep')} short last time` };
  if (free) return { weight, reps: Math.min(MAX_REPS, fewest + 1), why: 'one more rep than last time' };
  return { weight: stepUp(kind, step, weight), reps: goal, why: 'every rep done last time' };
}

/*
 * The suggestion for one set. When last time's sets climbed, as in 60, 70, 80, only the heaviest ones take the step up.
 * `i` counts working sets from 0.
 */
export function suggestSet(kind: LoadKind, step: number, goal: number, last: LastSession | null, i: number): Suggestion | null {
  const tip = suggest(kind, step, goal, last);
  const past = last?.slots[i];
  if (!tip || !past || past.type === 'drop') return tip;
  const top = Math.max(...last.sets.filter((s) => s.type !== 'drop').map((s) => s.weight));
  return past.weight < top ? { weight: past.weight, reps: goal, why: 'same as this set last time' } : tip;
}

export type Verdict = 'improved' | 'same' | 'below' | 'first' | 'skipped';
export type Comparison = { verdict: Verdict; now: string; was: string; delta: string; record: boolean };

/*
 * Better or worse than last time: the strongest set decides first (estimated one-rep max), then the total number of reps.
 */
export function compare(e: Pick<WorkoutExercise, 'kind' | 'sets' | 'last' | 'best'>): Comparison {
  const now = doneSets(e.sets);
  const was = e.last?.sets ?? [];
  const text = { now: say(now), was: say(was) };
  if (!now.length) return { verdict: 'skipped', ...text, delta: '', record: false };
  if (!was.length) return { verdict: 'first', ...text, delta: '', record: false };
  const peak = (s: PastSet[]) => Math.max(...s.map((q) => strength(e.kind, q)));
  const top = (s: PastSet[]) => Math.max(...s.map((q) => q.weight));
  const reps = (s: PastSet[]) => s.reduce((a, q) => a + q.reps, 0);
  const dPeak = peak(now) - peak(was);
  const dTop = round(top(now) - top(was));
  const dReps = reps(now) - reps(was);
  const verdict: Verdict = dPeak > 0.01 ? 'improved' : dPeak < -0.01 ? 'below' : dReps > 0 ? 'improved' : dReps < 0 ? 'below' : 'same';
  return { verdict, ...text, delta: verdict === 'same' ? '' : reason(verdict === 'improved' ? 1 : -1, dTop, dReps), record: top(now) > e.best };
}

/* The change to show, only when it points the same way as the verdict. */
function reason(way: 1 | -1, dTop: number, dReps: number) {
  const sign = way > 0 ? '+' : '−';
  if (dTop * way > 0) return `${sign}${Math.abs(dTop)} kg`;
  if (dReps * way > 0) return `${sign}${many(Math.abs(dReps), 'rep')}`;
  return way > 0 ? 'Stronger set' : 'Lighter set';
}

/* "70 kg × 8, 8, then 60 kg × 10" */
export function say(sets: PastSet[]) {
  const runs: { weight: number; reps: number[] }[] = [];
  for (const s of sets) {
    const l = runs[runs.length - 1];
    if (l && l.weight === s.weight) l.reps.push(s.reps);
    else runs.push({ weight: s.weight, reps: [s.reps] });
  }
  return runs.map((r) => (r.weight ? `${r.weight} kg × ` : 'Bodyweight × ') + r.reps.join(', ')).join(', then ');
}

const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];

/* Plates for one side of the bar, heaviest first. `rest` is what these plates cannot make. */
export function plates(kind: 'barbell' | 'ez_bar', weight: number) {
  let left = (weight - BAR_KG[kind]) / 2;
  const list: number[] = [];
  for (const p of PLATES) while (left >= p - 0.001) { left -= p; list.push(p); }
  return { list, rest: round(Math.max(0, left)) };
}

export function loadText(kind: LoadKind, weight: number): [label: string, text: string] {
  if (kind === 'dumbbell') return ['In each hand', `${weight} kg`];
  if (kind === 'stack') return ['On the machine', `${weight} kg`];
  if (kind === 'bodyweight') return weight ? ['Added weight', `${weight} kg`] : ['No added weight', 'Just your body'];
  const { list, rest } = plates(kind, weight);
  const all = rest ? [...list, rest] : list;
  return ['On each side', all.length ? `${all.join(' + ')} kg` : `Just the ${BAR_KG[kind]} kg bar`];
}

/* What a set's weight becomes when its type changes. */
export function weightForType(e: WorkoutExercise, i: number, type: PastSet['type']) {
  const set = e.sets[i];
  const base = suggest(e.kind, e.step, e.targetReps, e.last)?.weight;
  const usual = (s: PastSet) => s.type === 'normal' || s.type === 'failure';
  const before = e.sets.slice(0, i).reverse().find(usual) ?? e.sets.slice(i + 1).find(usual);
  if (type === 'drop') return snap(e.kind, e.step, (before ?? set).weight * 0.8);
  if (type === 'warmup') return snap(e.kind, e.step, (base ?? set.weight) * 0.6);
  const special = set.type === 'drop' || set.type === 'warmup';
  return special ? before?.weight ?? base ?? set.weight : set.weight;
}

/* The set from last time that matches set `i`: warm-ups are not counted, so set 1 always meets set 1. */
export function matching(e: Pick<WorkoutExercise, 'sets' | 'last'>, i: number): PastSet | null {
  if (e.sets[i]?.type === 'warmup') return null;
  return e.last?.slots[working(e.sets.slice(0, i)).length] ?? null;
}

export const isDone = (e: WorkoutExercise) => e.sets.length > 0 && e.sets.every((s) => s.doneAt);
export const partnerOf = (list: WorkoutExercise[], e: WorkoutExercise) =>
  e.superset === null ? undefined : list.find((x) => x.id !== e.id && x.superset === e.superset);
/* The next exercise to do: further down the list first, then any that was left behind. */
export const nextAfter = (list: WorkoutExercise[], e: WorkoutExercise) => {
  const at = list.findIndex((x) => x.id === e.id);
  return [...list.slice(at + 1), ...list.slice(0, at)].find((x) => !isDone(x));
};

/* What happens after set `i` is logged: straight on to the superset partner or drop set, or a rest first. */
export function afterSet(list: WorkoutExercise[], e: WorkoutExercise, i: number): { rest: boolean; goTo: WorkoutExercise } {
  const mate = partnerOf(list, e);
  const count = (x: WorkoutExercise) => x.sets.filter((s) => s.doneAt).length;
  const next = e.sets[i + 1];
  if (next?.type === 'drop' && !next.doneAt) return { rest: false, goTo: e };
  if (mate && !isDone(mate)) {
    if (count(mate) < count(e)) return { rest: false, goTo: mate };
    return { rest: true, goTo: list.indexOf(mate) < list.indexOf(e) ? mate : e };
  }
  return { rest: true, goTo: e };
}

export const GROUPS: Record<string, Muscle[]> = {
  Chest: ['chest'], Back: ['trapezius', 'upper-back', 'lower-back'], Shoulders: ['deltoids'], Arms: ['triceps', 'biceps', 'forearm'],
  Legs: ['gluteal', 'hamstring', 'quadriceps', 'adductors', 'calves'], Core: ['abs'],
};
export const MUSCLE_NAMES: Record<Muscle, string> = {
  chest: 'Chest', deltoids: 'Shoulders', triceps: 'Triceps', biceps: 'Biceps', forearm: 'Forearms', trapezius: 'Traps', 'upper-back': 'Upper back',
  'lower-back': 'Lower back', gluteal: 'Glutes', hamstring: 'Hamstrings', quadriceps: 'Quads', adductors: 'Inner thighs', abs: 'Abs', calves: 'Calves',
};

/* A name for a day the person built, from the muscles it trains most. */
export function dayTitle(items: { muscle: Muscle; sets: number }[]): { name: string; short: string } {
  const sums: Record<string, number> = {};
  for (const x of items) {
    const g = Object.keys(GROUPS).find((k) => GROUPS[k].includes(x.muscle))!;
    sums[g] = (sums[g] ?? 0) + x.sets;
  }
  const g = Object.keys(sums).sort((a, b) => sums[b] - sums[a]);
  if (!g.length) return { name: 'Workout', short: 'Other' };
  if (g.length > 3) return { name: 'Full body', short: 'Full' };
  return { name: g[0] + (g[1] ? ` and ${g[1].toLowerCase()}` : ''), short: g[0] };
}

export const many = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
/* 7850 -> "7,850", without Intl so it is the same on every phone */
export const thousands = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');
