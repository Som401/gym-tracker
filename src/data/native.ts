/* What the app keeps on the phone. native.web.ts is the browser's version. */
import { openDatabaseAsync } from 'expo-sqlite';
import Storage from 'expo-sqlite/kv-store';
import type { Db } from './types.ts';

export const openFile = (): Promise<Db> => openDatabaseAsync('gym.db');
export const readValue = (key: string) => Storage.getItemSync(key);
export const saveValue = (key: string, value: string) => Storage.setItemSync(key, value);
