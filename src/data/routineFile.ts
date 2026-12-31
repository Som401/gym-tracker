/* One routine as a file, to send to a friend. Adding one never changes or replaces what is already on the phone. */
import { KIND_OF } from './library.ts';
import { LOAD, MUSCLE_NAMES } from './logic.ts';
import { type Draft, type DraftDay, addCustomExercise, draftFrom, getRoutine, listExercises, saveRoutine } from './routines.ts';
import type { Db, Equipment, Exercise, LoadKind, Muscle } from './types.ts';

/* Not the name a backup has, so neither can be opened as the other. */
const APP = 'gym-tracker-routine';
const VERSION = 1;
const MAX_LENGTH = 200000;

const NOT_OURS = 'This file is not a routine from this app.';
const BACKUP = 'This file is a full backup, not a routine. Bring it back from Profile, under Export and backup.';
const NEWER = 'This file comes from a newer version of the app. Update the app, then try again.';
const DAMAGED = 'This file is damaged, so nothing was added.';

type Own = { id: string; name: string; muscle: Muscle; others: Muscle[]; equipment: Equipment; kind: LoadKind };
type FileItem = { exercise: string; sets: number; reps: number; paired: boolean };
type FileDay = { weekday: number; name: string; short: string; items: FileItem[] };
type RoutineFile = { app: string; version: number; name: string; exercises: Own[]; days: FileDay[] };

/* The plan and the person's own exercises that it uses. No weights, notes, workouts or anything about the person. */
export function routineFile(db: Db, id: string): string {
  const routine = getRoutine(db, id);
  if (!routine) throw new Error('No such routine');
  const draft = draftFrom(routine, false);
  const used = new Set(routine.days.flatMap((d) => d.items.map((x) => x.exerciseId)));
  const own = db.getAllSync<Omit<Own, 'others'>>(
    'SELECT id, name, primary_muscle AS muscle, equipment, load_kind AS kind FROM exercise WHERE is_custom = 1 ORDER BY rowid', []).filter((x) => used.has(x.id));
  const file: RoutineFile = {
    app: APP, version: VERSION, name: routine.name,
    exercises: own.map((x) => ({
      ...x, others: db.getAllSync<{ muscle: Muscle }>('SELECT muscle FROM exercise_muscle WHERE exercise_id = ? ORDER BY muscle', [x.id]).map((m) => m.muscle),
    })),
    days: Object.entries(draft.days).map(([weekday, d]) => ({
      weekday: Number(weekday), name: d.name, short: d.short,
      items: d.items.map((x) => ({ exercise: x.exerciseId, sets: x.sets, reps: x.reps, paired: x.paired })),
    })),
  };
  return JSON.stringify(file);
}

/* "My plan!" -> "routine-my-plan.json" */
export const routineFileName = (name: string) =>
  `routine-${name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'plan'}.json`;

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const text = (x: unknown, most: number): x is string => typeof x === 'string' && x.trim().length > 0 && x.length <= most;
const whole = (x: unknown, from: number, to: number) => Number.isInteger(x) && (x as number) >= from && (x as number) <= to;
const oneOf = (x: unknown, options: object) => typeof x === 'string' && Object.hasOwn(options, x);

const isOwn = (x: unknown) => isObject(x) && text(x.id, 100) && text(x.name, 60) && oneOf(x.muscle, MUSCLE_NAMES) && oneOf(x.equipment, KIND_OF)
  && oneOf(x.kind, LOAD) && Array.isArray(x.others) && x.others.every((m) => oneOf(m, MUSCLE_NAMES));
const isItem = (x: unknown) => isObject(x) && text(x.exercise, 200) && whole(x.sets, 1, 20) && whole(x.reps, 1, 100) && typeof x.paired === 'boolean';
const isDay = (x: unknown) => isObject(x) && whole(x.weekday, 0, 6) && text(x.name, 60) && text(x.short, 60)
  && Array.isArray(x.items) && x.items.length > 0 && x.items.length <= 50 && x.items.every(isItem);
const unique = (list: unknown[]) => new Set(list).size === list.length;

function parse(content: string): RoutineFile {
  const body = content.replace(/^\uFEFF/, '');
  let data: unknown;
  try { data = JSON.parse(body); } catch { throw new Error(body.startsWith(`{"app":"${APP}"`) ? DAMAGED : NOT_OURS); }
  if (isObject(data) && data.app === 'gym-tracker') throw new Error(BACKUP);
  if (!isObject(data) || data.app !== APP) throw new Error(NOT_OURS);
  if (typeof data.version === 'number' && data.version > VERSION) throw new Error(NEWER);
  const { exercises, days } = data;
  if (data.version !== VERSION || content.length > MAX_LENGTH || !text(data.name, 100)
    || !Array.isArray(exercises) || !exercises.every(isOwn) || !unique(exercises.map((x) => x.id))
    || !Array.isArray(days) || !days.length || !days.every(isDay) || !unique(days.map((d) => d.weekday))) throw new Error(DAMAGED);
  return data as RoutineFile;
}

export type Incoming = { draft: Draft; /* own exercises of the sender that this phone does not have yet */ added: Own[] };

/* Checks a file and works out what adding it would do, to show before anything is saved. */
export function readRoutineFile(db: Db, content: string): Incoming {
  const file = parse(content);
  const here = listExercises(db);
  const library = new Map(db.getAllSync<Exercise>(
    'SELECT id, name, primary_muscle AS muscle, equipment, load_kind AS kind, is_custom AS isCustom FROM exercise WHERE is_custom = 0', []).map((x) => [x.id, x]));
  const theirs = new Map(file.exercises.map((x) => [x.id, x]));
  const added = new Map<string, Own>();

  const find = (id: string) => {
    const own = theirs.get(id);
    if (!own) {
      const known = library.get(id);
      if (!known) throw new Error(id.startsWith('ex_') ? NEWER : DAMAGED);
      return known;
    }
    /* An exercise with the same name is the same exercise, as when the person types it in. */
    const name = own.name.trim().toLowerCase();
    const same = here.find((x) => x.name.toLowerCase() === name);
    if (same) return same;
    const first = added.get(name) ?? { ...own, name: own.name.trim() };
    added.set(name, first);
    return first;
  };

  const days: Draft['days'] = {};
  for (const d of file.days) {
    const items: DraftDay['items'] = [];
    for (const x of d.items) {
      const e = find(x.exercise);
      const before = items[items.length - 1];
      /* Two of their exercises can be one here. A day holds each exercise once. */
      if (items.some((y) => y.exerciseId === e.id)) { if (before.paired) before.paired = false; continue; }
      /* A superset is two exercises, never three. */
      const second = items.length > 1 && items[items.length - 2].paired;
      if (second) before.paired = false;
      items.push({ exerciseId: e.id, name: e.name, muscle: e.muscle, kind: e.kind, sets: x.sets, reps: x.reps, paired: x.paired });
    }
    const last = items[items.length - 1];
    last.paired = false;
    days[d.weekday] = { name: d.name.trim(), short: d.short.trim(), items };
  }
  return { draft: { id: null, name: file.name.trim(), days }, added: [...added.values()] };
}

/* Adds the routine as one of the person's own, next to the ones they have. It is not put in use. */
export function addRoutineFile(db: Db, content: string, now = new Date()): string {
  const { draft, added } = readRoutineFile(db, content);
  /* The sender's ids are not used here, so they can never clash with something on this phone. */
  const ids = new Map<string, string>();
  for (const x of added) {
    const made = addCustomExercise(db, x);
    for (const m of new Set(x.others)) db.runSync('INSERT OR IGNORE INTO exercise_muscle (exercise_id, muscle) VALUES (?, ?)', [made.id, m]);
    ids.set(x.id, made.id);
  }
  for (const d of Object.values(draft.days)) for (const x of d.items) x.exerciseId = ids.get(x.exerciseId) ?? x.exerciseId;
  return saveRoutine(db, draft, now);
}
