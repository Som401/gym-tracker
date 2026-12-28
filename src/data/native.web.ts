/* The browser version, for trying the app on a computer: SQLite in the page, saved in this browser.
   expo-sqlite's own web version needs special headers that Expo's local server does not send for the first page. */
import type { Db } from './types.ts';

const initSqlJs = require('sql.js/dist/sql-wasm-inline.js');

export type FileName = 'gym' | 'sample';
/* Where each database is kept. 'db' is the name it had when there was only one. */
const KEYS: Record<FileName, string> = { gym: 'db', sample: 'sample' };

/* Kept open, so a change made just before the page closes is still saved. */
const storage = new Promise<IDBDatabase | null>((done) => {
  try {
    const open = indexedDB.open('gym-tracker', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('file');
    open.onerror = () => done(null);
    open.onsuccess = () => done(open.result);
  } catch { done(null); /* some private windows have no storage */ }
});
let ready: IDBDatabase | null = null;
storage.then((s) => { ready = s; });

const file = <T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>) => new Promise<T | undefined>((done) => {
  if (!ready) { done(undefined); return; }
  const r = run(ready.transaction('file', mode).objectStore('file'));
  r.onsuccess = () => done(r.result);
  r.onerror = () => done(undefined);
});

const stop: Partial<Record<FileName, () => void>> = {};

export async function openFile(name: FileName): Promise<Db> {
  const SQL = await initSqlJs();
  await storage;
  const raw = new SQL.Database(await file<Uint8Array>('readonly', (s) => s.get(KEYS[name])));
  let timer: ReturnType<typeof setTimeout> | undefined;
  let closed = false;
  const save = () => {
    clearTimeout(timer);
    timer = undefined;
    const bytes = raw.export();
    raw.exec('PRAGMA foreign_keys = ON'); /* export opens the database again */
    file('readwrite', (s) => s.put(bytes, KEYS[name]));
  };
  const changed = () => { if (closed) return; clearTimeout(timer); timer = setTimeout(save, 250); };
  window.addEventListener('pagehide', () => { if (timer) save(); });
  stop[name] = () => { closed = true; clearTimeout(timer); timer = undefined; };
  const all = <T>(sql: string, params: unknown[]) => {
    const st = raw.prepare(sql);
    const rows: T[] = [];
    try { st.bind(params); while (st.step()) rows.push(st.getAsObject()); } finally { st.free(); }
    return rows;
  };
  return {
    execSync: (sql) => { raw.exec(sql); changed(); },
    runSync: (sql, params) => { raw.run(sql, params); changed(); },
    getAllSync: (sql, params) => all(sql, params),
    getFirstSync: <T>(sql: string, params: unknown[]) => all<T>(sql, params)[0] ?? null,
    withTransactionSync: (task) => {
      raw.exec('BEGIN');
      try { task(); raw.exec('COMMIT'); } catch (e) { raw.exec('ROLLBACK'); throw e; }
      changed();
    },
  };
}

export async function eraseFile(name: 'sample') {
  stop[name]?.();
  await file('readwrite', (s) => s.delete(KEYS[name]));
}

export const readValue = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
export const saveValue = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* as above */ } };
