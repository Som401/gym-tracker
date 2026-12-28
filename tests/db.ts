import { DatabaseSync } from 'node:sqlite';
import { migrate } from '../src/data/migrate.ts';
import type { Db } from '../src/data/types.ts';

/* The app's database code on Node's own SQLite. */
export function testDb(): Db {
  const raw = new DatabaseSync(':memory:');
  const db: Db = {
    execSync: (sql) => raw.exec(sql),
    runSync: (sql, params) => raw.prepare(sql).run(...params),
    getAllSync: <T>(sql: string, params: (string | number | null)[]) => raw.prepare(sql).all(...params) as T[],
    getFirstSync: <T>(sql: string, params: (string | number | null)[]) => (raw.prepare(sql).get(...params) as T) ?? null,
    withTransactionSync: (task) => {
      raw.exec('BEGIN');
      try { task(); raw.exec('COMMIT'); } catch (e) { raw.exec('ROLLBACK'); throw e; }
    },
  };
  migrate(db);
  return db;
}
