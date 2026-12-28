/* What the app keeps on the phone. native.web.ts is the browser's version. */
import { type SQLiteDatabase, deleteDatabaseAsync, openDatabaseAsync } from 'expo-sqlite';
import Storage from 'expo-sqlite/kv-store';
import type { Db } from './types.ts';

export type FileName = 'gym' | 'sample';
const opened: Partial<Record<FileName, SQLiteDatabase>> = {};

export async function openFile(name: FileName): Promise<Db> {
  return (opened[name] ??= await openDatabaseAsync(`${name}.db`));
}

export async function eraseFile(name: 'sample') {
  await opened[name]?.closeAsync();
  delete opened[name];
  try { await deleteDatabaseAsync(`${name}.db`); } catch { /* there was none */ }
}

export const readValue = (key: string) => Storage.getItemSync(key);
export const saveValue = (key: string, value: string) => Storage.setItemSync(key, value);
