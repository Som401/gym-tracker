/* The person, and how strong their lifts are for their bodyweight. */
import { dayKey, fromKey, mondayOf } from './dates.ts';
import type { Session } from './stats.ts';
import type { Db, LiftId, Muscle } from './types.ts';

export type Sex = 'male' | 'female';
export type Person = { name: string; sex: Sex | null; birthDate: string | null; height: number | null; weight: number | null };

export function person(db: Db): Person {
  const p = db.getFirstSync<{ name: string | null; sex: Sex | null; birthDate: string | null; height: number | null }>('SELECT name, sex, birth_date AS birthDate, height_cm AS height FROM profile WHERE id = 1', []);
  const w = db.getFirstSync<{ kg: number }>('SELECT weight_kg AS kg FROM body_weight ORDER BY day DESC LIMIT 1', []);
  return { name: p?.name ?? '', sex: p?.sex ?? null, birthDate: p?.birthDate ?? null, height: p?.height ?? null, weight: w?.kg ?? null };
}

export function savePerson(db: Db, to: Omit<Person, 'weight'>) {
  db.runSync('UPDATE profile SET name = ?, sex = ?, birth_date = ?, height_cm = ? WHERE id = 1', [to.name.trim() || null, to.sex, to.birthDate, to.height]);
}

/* One weight a day: changing it again the same day replaces it. */
export function saveWeight(db: Db, kg: number, day = dayKey(new Date())) {
  const safe = Math.round(Math.max(30, Math.min(250, kg)) * 10) / 10;
  db.runSync('INSERT INTO body_weight (day, weight_kg) VALUES (?, ?) ON CONFLICT (day) DO UPDATE SET weight_kg = excluded.weight_kg', [day, safe]);
}

export function age(birthDate: string, today: string) {
  const [a, b] = [fromKey(birthDate), fromKey(today)];
  const early = b.getMonth() < a.getMonth() || (b.getMonth() === a.getMonth() && b.getDate() < a.getDate());
  return b.getFullYear() - a.getFullYear() - (early ? 1 : 0);
}

export const RANKS = ['Beginner', 'Novice', 'Intermediate', 'Advanced', 'Elite'] as const;
export const RANK_COLORS = ['#8A4FF0', '#3D9BFF', '#16C79A', '#FF6B4A', '#FFD426'];

/*
 * Where each rank starts, as a share of bodyweight, for a one-rep max. These are round numbers chosen for this app, a rough guide and not
 * an official table: published tables have terms that do not allow copying them. Dumbbell curl is the weight in one hand.
 */
const GUIDE: Record<LiftId, { name: string; male: number[]; female: number[] }> = {
  bench: { name: 'Bench press', male: [0.45, 0.7, 1, 1.4, 1.8], female: [0.25, 0.4, 0.65, 0.95, 1.25] },
  ohp: { name: 'Overhead press', male: [0.25, 0.45, 0.65, 0.9, 1.15], female: [0.15, 0.28, 0.42, 0.6, 0.8] },
  close: { name: 'Close-grip bench press', male: [0.4, 0.65, 0.9, 1.25, 1.6], female: [0.22, 0.36, 0.58, 0.85, 1.1] },
  row: { name: 'Barbell row', male: [0.4, 0.6, 0.85, 1.15, 1.5], female: [0.22, 0.36, 0.55, 0.8, 1.05] },
  curl: { name: 'Dumbbell curl', male: [0.08, 0.15, 0.25, 0.35, 0.45], female: [0.05, 0.1, 0.16, 0.24, 0.32] },
  dead: { name: 'Deadlift', male: [0.8, 1.2, 1.65, 2.2, 2.7], female: [0.5, 0.8, 1.2, 1.65, 2.1] },
  rdl: { name: 'Romanian deadlift', male: [0.6, 0.9, 1.25, 1.7, 2.15], female: [0.4, 0.65, 0.95, 1.3, 1.7] },
  squat: { name: 'Back squat', male: [0.65, 1, 1.4, 1.9, 2.4], female: [0.4, 0.65, 1, 1.4, 1.8] },
};

export const LIFTS = (Object.keys(GUIDE) as LiftId[]).map((id) => ({ id, name: GUIDE[id].name }));

export type Level = { rank: number; /* 0 to 1 along all five ranks */ place: number; /* kilos to the next rank, 0 at the top */ more: number };

export function level(lift: LiftId, sex: Sex, bodyweight: number, max: number): Level {
  const from = GUIDE[lift][sex].map((x) => Math.round(x * bodyweight));
  let rank = 4;
  while (rank > 0 && max < from[rank]) rank--;
  const next = from[rank + 1] ?? from[4] * 1.15;
  const share = Math.max(0, Math.min(1, (max - from[rank]) / (next - from[rank])));
  return { rank, place: (rank + share) / 5, more: rank < 4 ? Math.max(1, Math.ceil(from[rank + 1] - max)) : 0 };
}

export type Ranked = Level & { lift: LiftId; name: string; max: number };

/* The best estimated one-rep max of each ranked lift the person has done. */
export function ranks(db: Db, me: Person): Ranked[] {
  const { sex, weight } = me;
  if (!sex || !weight) return [];
  return db.getAllSync<{ lift: LiftId; max: number }>(
    'SELECT e.strength_lift AS lift, max(c.strength) AS max FROM counted_set c JOIN exercise e ON e.id = c.exercise_id WHERE e.strength_lift IS NOT NULL AND c.weight_kg > 0 GROUP BY e.id', [])
    .filter((r) => GUIDE[r.lift])
    .map((r) => { const max = Math.round(r.max); return { lift: r.lift, name: GUIDE[r.lift].name, max, ...level(r.lift, sex, weight, max) }; })
    .sort((a, b) => Object.keys(GUIDE).indexOf(a.lift) - Object.keys(GUIDE).indexOf(b.lift));
}

export function overall(list: Ranked[]) {
  if (!list.length) return null;
  const place = list.reduce((a, r) => a + r.place, 0) / list.length;
  const rank = Math.min(4, Math.floor(place * 5));
  return { rank, share: place * 5 - rank };
}

/* The lift that needs the smallest jump, for its size, to reach the next rank. */
export const closest = (list: Ranked[]) => list.filter((r) => r.more > 0).sort((a, b) => a.more / a.max - b.more / b.max)[0] ?? null;

/* The lifts that say how strong a muscle is. The strongest one counts. */
const SHOWS: Partial<Record<Muscle, LiftId[]>> = {
  chest: ['bench'], deltoids: ['ohp'], triceps: ['close'], biceps: ['curl'], forearm: ['curl'], trapezius: ['dead'], 'upper-back': ['row'],
  'lower-back': ['dead'], gluteal: ['rdl', 'squat'], hamstring: ['rdl'], quadriceps: ['squat'], adductors: ['squat'],
};
export const rankOf = (muscle: Muscle, list: Ranked[]): Ranked | null =>
  list.filter((r) => SHOWS[muscle]?.includes(r.lift)).sort((a, b) => b.place - a.place)[0] ?? null;
export const liftsFor = (muscle: Muscle) => (SHOWS[muscle] ?? []).map((l) => GUIDE[l].name);

/* Sets per muscle in finished workouts: the main muscle and the ones that help both count. */
export function muscleSets(db: Db, list: Session[], today: string, week: boolean): Partial<Record<Muscle, number>> {
  const from = dayKey(mondayOf(fromKey(today)));
  const others = new Map<string, Muscle[]>();
  for (const r of db.getAllSync<{ id: string; muscle: Muscle }>('SELECT exercise_id AS id, muscle FROM exercise_muscle WHERE exercise_id IN (SELECT exercise_id FROM workout_exercise)', [])) {
    others.set(r.id, [...(others.get(r.id) ?? []), r.muscle]);
  }
  const out: Partial<Record<Muscle, number>> = {};
  for (const s of list) {
    if (week && s.day < from) continue;
    for (const e of s.exercises) for (const m of new Set([e.muscle, ...(others.get(e.exerciseId) ?? [])])) out[m] = (out[m] ?? 0) + e.sets;
  }
  return out;
}
