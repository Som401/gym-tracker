import * as Crypto from 'expo-crypto';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { dayKey } from './dates.ts';
import { setIdMaker } from './id.ts';
import { migrate } from './migrate.ts';
import { type FileName, eraseFile, openFile, readValue, saveValue } from './native';
import { fillSample } from './sample.ts';
import type { Draft } from './routines.ts';
import type { Db } from './types.ts';

setIdMaker(Crypto.randomUUID);

let db: Db;
const version = createStore(0);

export function createStore<T>(value: T) {
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (next: T) => { value = next; listeners.forEach((l) => l()); },
    subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
  };
}
export const useStore = <T>(s: { get: () => T; subscribe: (l: () => void) => () => void }) => useSyncExternalStore(s.subscribe, s.get, s.get);

/* Every change goes through here, so the screens read the database again. */
export function write<T>(change: (db: Db) => T): T {
  try { return change(db); } finally { version.set(version.get() + 1); }
}

/* Reads once, outside a screen. */
export const readOnce = <T>(read: (db: Db) => T): T => read(db);

/* Reads from the database, again after each change. */
export function useQuery<T>(read: (db: Db) => T, deps: unknown[]): T {
  const v = useStore(version);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => read(db), [v, ...deps]);
}

/* Today's date, also right when the app comes back after midnight. */
export function useToday() {
  const [day, setDay] = useState(() => dayKey(new Date()));
  useEffect(() => {
    const check = () => setDay(dayKey(new Date()));
    const sub = AppState.addEventListener('change', check);
    const timer = setInterval(check, 60000);
    return () => { sub.remove(); clearInterval(timer); };
  }, []);
  return day;
}

/* The routine being built, shared by the builder and the exercise list on top of it. */
export type Building = { draft: Draft; day: number };
export const building = createStore<Building>({ draft: { id: null, name: '', days: {} }, day: 0 });
export type Rest = { end: number; total: number; exercise: string } | null;
export const resting = createStore<Rest>(null);

/*
 * Sample data, for trying the app out. It has its own database and its own small values. Opening it only changes which one the app
 * looks at, so real workouts stay as they are, and removing it is deleting its file.
 */
const MODE = 'mode';
/* true while the app shows the sample data */
export const sampling = createStore(false);

const name = (key: string) => (sampling.get() ? `sample:${key}` : key);
/* Small values outside the database, such as the running rest. */
export const readKept = (key: Kept) => readValue(name(key));
export const keep = (key: Kept, value: string) => saveValue(name(key), value);
const KEPT = ['rest', 'friends-example'] as const;
type Kept = (typeof KEPT)[number];

async function open(file: FileName) {
  const opened = await openFile(file);
  migrate(opened);
  return opened;
}

let own: Db | null = null;
const real = async () => (own ??= await open('gym'));

/* Called once, before the first screen shows. */
export async function openDb() {
  const sample = readValue(MODE) === 'sample';
  db = sample ? await open('sample') : await real();
  sampling.set(sample);
}

function look(at: Db, sample: boolean) {
  db = at;
  saveValue(MODE, sample ? 'sample' : '');
  sampling.set(sample);
  version.set(version.get() + 1);
}

/* Removes the sample data and goes back to the person's own workouts. */
export async function leaveSample() {
  if (sampling.get()) look(await real(), false);
  await eraseFile('sample');
  for (const k of KEPT) saveValue(`sample:${k}`, '');
}

/* Always starts from new sample data. */
export async function openSample() {
  await leaveSample();
  const sample = await open('sample');
  /* Thousands of small writes. Losing these to a power cut would not matter. */
  sample.execSync('PRAGMA synchronous = OFF');
  fillSample(sample);
  look(sample, true);
}
