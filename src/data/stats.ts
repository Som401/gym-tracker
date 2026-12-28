/* What the finished workouts say: progress per lift, calendar, streak and monthly recap. */
import { MONTHS, addDays, dayKey, fromKey, mondayOf, weekdayOf } from './dates.ts';
import { many } from './logic.ts';
import type { Db, LiftId, LoadKind, Muscle } from './types.ts';

export type SessionExercise = {
  exerciseId: string; name: string; muscle: Muscle; kind: LoadKind; sets: number; top: number; reps: number; volume: number;
  /* estimated one-rep max of the best set */ strength: number;
  /* heavier than in any workout before, and by how much */ record: boolean; gained: number;
  /* 'bench', 'squat'... on the lifts that have a rank */ lift: LiftId | null;
};
export type Session = { id: string; name: string; day: string; startedAt: string; minutes: number; volume: number; records: number; exercises: SessionExercise[] };

type Row = SessionExercise & { workoutId: string; before: number | null };

function read(db: Db): Session[] {
  const rows = db.getAllSync<Row>(
    `SELECT t.*, e.name, e.primary_muscle AS muscle, e.load_kind AS kind, e.strength_lift AS lift,
            max(t.top) OVER (PARTITION BY t.exerciseId ORDER BY t.started_at ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS before
     FROM (SELECT workout_id AS workoutId, exercise_id AS exerciseId, started_at, count(*) AS sets, max(weight_kg) AS top, max(reps) AS reps,
                  sum(volume_kg) AS volume, max(strength) AS strength, min(pos) AS n
           FROM (SELECT c.*, we.position AS pos FROM counted_set c JOIN workout_exercise we ON we.id = c.workout_exercise_id)
           GROUP BY workout_id, exercise_id) t
     JOIN exercise e ON e.id = t.exerciseId ORDER BY t.started_at, t.n`, []);
  const by = new Map<string, SessionExercise[]>();
  for (const { workoutId, before, ...r } of rows) {
    const list = by.get(workoutId) ?? by.set(workoutId, []).get(workoutId)!;
    list.push({ exerciseId: r.exerciseId, name: r.name, muscle: r.muscle, kind: r.kind, sets: r.sets, top: r.top, reps: r.reps, volume: r.volume, strength: r.strength, lift: r.lift, record: before !== null && r.top > before, gained: before !== null ? Math.max(0, Math.round((r.top - before) * 100) / 100) : 0 });
  }
  const heads = db.getAllSync<{ id: string; name: string; day: string; startedAt: string; end: string }>(
    `SELECT w.id, w.name, w.day, w.started_at AS startedAt, max(s.done_at) AS end
     FROM workout w JOIN workout_exercise we ON we.workout_id = w.id JOIN workout_set s ON s.workout_exercise_id = we.id
     WHERE w.finished_at IS NOT NULL AND s.done_at IS NOT NULL GROUP BY w.id ORDER BY w.started_at`, []);
  return heads.filter((h) => by.has(h.id)).map(({ end, ...h }) => {
    const exercises = by.get(h.id)!;
    return {
      ...h, exercises, minutes: Math.max(1, Math.round((Date.parse(end) - Date.parse(h.startedAt)) / 60000)),
      volume: exercises.reduce((a, e) => a + e.volume, 0), records: exercises.filter((e) => e.record).length,
    };
  });
}

/* Every finished workout with at least one set done, oldest first. Several screens ask for it after each change, so it is read again only when a finished workout changed. */
const kept = new WeakMap<Db, { key: string; list: Session[] }>();
export function sessions(db: Db): Session[] {
  const key = JSON.stringify(db.getFirstSync("SELECT count(*) AS n, max(finished_at) AS at, min(id) AS a, max(id) AS z FROM workout WHERE finished_at IS NOT NULL", []));
  const have = kept.get(db);
  if (have?.key === key) return have.list;
  const list = read(db);
  kept.set(db, { key, list });
  return list;
}

/* ---- One lift over time ---- */

export type Point = { day: string; top: number; volume: number; reps: number };
export type Lift = { id: string; name: string; kind: LoadKind; /* true when it is only done without added weight, so reps are what grows */ byReps: boolean; points: Point[] };

/* The barbell lifts first, then what is trained most often. */
export function lifts(list: Session[]): Lift[] {
  const by = new Map<string, Lift>();
  for (const s of list) for (const e of s.exercises) {
    const l = by.get(e.exerciseId) ?? by.set(e.exerciseId, { id: e.exerciseId, name: e.name, kind: e.kind, byReps: true, points: [] }).get(e.exerciseId)!;
    if (e.top > 0) l.byReps = false;
    l.points.push({ day: s.day, top: e.top, volume: e.volume, reps: e.reps });
  }
  return [...by.values()].sort((a, b) => Number(b.kind === 'barbell') - Number(a.kind === 'barbell') || b.points.length - a.points.length);
}

/* Round numbers for the lines behind a chart, at most five of them. */
export function scale(values: number[]) {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  let step = 1;
  for (let i = 0; Math.ceil(hi / step) - Math.floor(lo / step) > 4; i++) step = [2, 5, 10][i % 3] * 10 ** Math.floor(i / 3);
  const min = Math.floor(lo / step) * step;
  const max = Math.max(min + step, Math.ceil(hi / step) * step);
  return { min, max, ticks: Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => min + i * step) };
}

/* ---- Weeks and streak ---- */

const weekOf = (day: string) => dayKey(mondayOf(fromKey(day)));
export const goals = (db: Db) => db.getAllSync<{ week: string; sessions: number }>('SELECT from_week AS week, sessions FROM weekly_goal ORDER BY from_week', []);

export type Week = { week: string; done: number; goal: number; full: boolean };

/* Each week is measured against the plan of that week. A rest day never breaks the streak: only a week with a workout missing does. */
export function streak(list: Session[], plan: { week: string; sessions: number }[], today: string) {
  const goalFor = (week: string) => (plan.filter((g) => g.week <= week).pop() ?? plan[0])?.sessions ?? 1;
  const done = new Map<string, number>();
  for (const s of list) { const w = weekOf(s.day); done.set(w, (done.get(w) ?? 0) + 1); }
  const at = (back: number): Week => {
    const week = dayKey(addDays(mondayOf(fromKey(today)), -7 * back));
    const n = done.get(week) ?? 0;
    const goal = goalFor(week);
    return { week, done: n, goal, full: n >= goal };
  };
  const now = at(0);
  let n = 0;
  while (at(n + 1).full) n++;
  if (now.full) n++;
  const left = now.goal - now.done;
  const trained = list.some((s) => s.day === today);
  const text = left <= 0 ? (now.goal === 1 ? 'This week is done.' : `All ${now.goal} workouts done this week.`)
    : left === 1 && !trained ? `One more workout and it becomes ${n + 1}.` : `${many(left, 'workout')} left this week.`;
  return { n, text, weeks: Array.from({ length: 12 }, (_, i) => at(11 - i)) };
}

/* The month as rows of a calendar: null before the 1st. */
export function monthCells(month: string): (string | null)[] {
  const first = fromKey(`${month}-01`);
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return [...Array<null>(weekdayOf(first)).fill(null), ...Array.from({ length: days }, (_, i) => dayKey(addDays(first, i)))];
}
export const monthOf = (day: string) => day.slice(0, 7);
export const shiftMonth = (month: string, by: number) => { const d = fromKey(`${month}-01`); return monthOf(dayKey(new Date(d.getFullYear(), d.getMonth() + by, 1))); };
export const monthName = (month: string) => MONTHS[Number(month.slice(5)) - 1];

/* ---- Monthly recap ---- */

export function recap(all: Session[], month: string) {
  const mine = all.filter((s) => monthOf(s.day) === month);
  const sum = (k: 'volume' | 'minutes' | 'records') => mine.reduce((a, s) => a + s[k], 0);
  const first = fromKey(`${month}-01`);
  const last = addDays(new Date(first.getFullYear(), first.getMonth() + 1, 1), -1);
  const weeks: { from: number; to: number; volume: number }[] = [];
  for (let d = mondayOf(first); d <= last; d = addDays(d, 7)) {
    const [a, b] = [dayKey(d), dayKey(addDays(d, 6))];
    weeks.push({ from: d < first ? 1 : d.getDate(), to: addDays(d, 6) > last ? last.getDate() : addDays(d, 6).getDate(), volume: mine.filter((s) => s.day >= a && s.day <= b).reduce((x, s) => x + s.volume, 0) });
  }

  /* Growth is measured from the last workout before this month, or from the first one in it. */
  let star: { name: string; from: number; to: number; percent: number } | null = null;
  const seen = new Set(mine.flatMap((s) => s.exercises.map((e) => e.exerciseId)));
  for (const id of seen) {
    const past = all.filter((s) => monthOf(s.day) <= month).flatMap((s) => s.exercises.filter((e) => e.exerciseId === id && e.kind !== 'bodyweight' && e.top > 0).map((e) => ({ ...e, before: monthOf(s.day) < month })));
    const start = past.filter((e) => e.before).pop() ?? past[0];
    const end = past[past.length - 1];
    if (!start || end.top <= start.top) continue;
    const percent = Math.round((end.top / start.top - 1) * 100);
    if (!star || percent > star.percent) star = { name: end.name, from: start.top, to: end.top, percent };
  }

  const muscles = new Map<Muscle, number>();
  for (const e of mine.flatMap((s) => s.exercises)) muscles.set(e.muscle, (muscles.get(e.muscle) ?? 0) + e.sets);
  return {
    workouts: mine.length, before: all.filter((s) => monthOf(s.day) === shiftMonth(month, -1)).length, hasEarlier: all.some((s) => monthOf(s.day) < month),
    volume: sum('volume'), minutes: sum('minutes'), records: sum('records'), weeks: weeks.filter((w) => w.volume > 0), star,
    muscles: [...muscles].map(([muscle, sets]) => ({ muscle, sets })).sort((a, b) => b.sets - a.sets).slice(0, 4),
  };
}

/* Something to picture the total with. */
export function heavyAs(kg: number) {
  if (kg >= 2400) return `As heavy as ${Math.round(kg / 1200)} small cars.`;
  if (kg >= 1000) return 'As heavy as a small car.';
  return kg >= 150 ? `As heavy as ${Math.round(kg / 75)} people.` : '';
}
