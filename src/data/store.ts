import * as Crypto from 'expo-crypto';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { dayKey } from './dates.ts';
import { setIdMaker } from './id.ts';
import { migrate } from './migrate.ts';
import { openFile } from './native';
import type { Draft } from './routines.ts';
import type { Db } from './types.ts';

setIdMaker(Crypto.randomUUID);

let db: Db;

/* Called once, before the first screen shows. */
export async function openDb() {
  const opened = await openFile();
  migrate(opened);
  db = opened;
}

export function createStore<T>(value: T) {
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (next: T) => { value = next; listeners.forEach((l) => l()); },
    subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
  };
}
export const useStore = <T>(s: { get: () => T; subscribe: (l: () => void) => () => void }) => useSyncExternalStore(s.subscribe, s.get, s.get);

const version = createStore(0);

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
