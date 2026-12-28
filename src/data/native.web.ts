/* The browser version, for trying the app on a computer: SQLite in the page, saved in this browser.
   expo-sqlite's own web version needs special headers that Expo's local server does not send for the first page. */
import type { Db } from './types.ts';

const initSqlJs = require('sql.js/dist/sql-wasm-inline.js');

const file = <T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>) => new Promise<T | undefined>((done) => {
  try {
    const open = indexedDB.open('gym-tracker', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('file');
    open.onerror = () => done(undefined);
    open.onsuccess = () => {
      const r = run(open.result.transaction('file', mode).objectStore('file'));
      r.onsuccess = () => { done(r.result); open.result.close(); };
      r.onerror = () => { done(undefined); open.result.close(); };
    };
  } catch { done(undefined); /* some private windows have no storage */ }
});

export async function openFile(): Promise<Db> {
  const SQL = await initSqlJs();
  const raw = new SQL.Database(await file<Uint8Array>('readonly', (s) => s.get('db')));
  let timer: ReturnType<typeof setTimeout> | undefined;
  const save = () => {
    clearTimeout(timer);
    timer = undefined;
    const bytes = raw.export();
    raw.exec('PRAGMA foreign_keys = ON'); /* export opens the database again */
    file('readwrite', (s) => s.put(bytes, 'db'));
  };
  const changed = () => { clearTimeout(timer); timer = setTimeout(save, 250); };
  window.addEventListener('pagehide', () => { if (timer) save(); });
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

export const readValue = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
export const saveValue = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* as above */ } };
