import { exerciseId, library } from './library.ts';
import { SCHEMA_V1 } from './schema.ts';
import { TEMPLATES, parsePlan } from './templates.ts';
import type { Db } from './types.ts';

const q = (v: string | number | null) => (v === null ? 'NULL' : typeof v === 'number' ? String(v) : `'${v.replace(/'/g, "''")}'`);
const rows = (list: (string | number | null)[][]) => list.map((r) => `(${r.map(q).join(',')})`).join(',\n');

function seed() {
  const lib = library();
  const days = TEMPLATES.flatMap((t) => t.days.map((d) => ({ t, d, id: `${t.id}_${d.weekday}` })));
  return `
    INSERT INTO exercise (id, name, primary_muscle, equipment, load_kind, strength_lift) VALUES
      ${rows(lib.map((x) => [x.id, x.name, x.muscle, x.equipment, x.kind, x.strengthLift]))};
    INSERT OR IGNORE INTO exercise_muscle (exercise_id, muscle) VALUES
      ${rows(lib.flatMap((x) => x.others.map((m) => [x.id, m])))};
    INSERT INTO routine (id, name, color, is_template) VALUES ${rows(TEMPLATES.map((t) => [t.id, t.name, t.color, 1]))};
    INSERT INTO routine_day (id, routine_id, weekday, name, short_name) VALUES
      ${rows(days.map(({ t, d, id }) => [id, t.id, d.weekday, d.name, d.short]))};
    INSERT INTO routine_exercise (id, routine_day_id, exercise_id, position, target_sets, target_reps) VALUES
      ${rows(days.flatMap(({ d, id }) => parsePlan(d.plan).map((x, i) => [`${id}_${i}`, id, exerciseId(x.name), i, x.sets, x.reps])))};
    INSERT INTO profile (id) VALUES (1);
    INSERT INTO share_setting (id) VALUES (1);
  `;
}

/* Runs when the app opens. Each step runs once; add new steps at the end and never change an old one. */
const STEPS = [() => SCHEMA_V1 + seed()];

export function migrate(db: Db) {
  db.execSync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const { user_version: from } = db.getFirstSync<{ user_version: number }>('PRAGMA user_version', [])!;
  for (let v = from; v < STEPS.length; v++) {
    db.withTransactionSync(() => db.execSync(`${STEPS[v]()} PRAGMA user_version = ${v + 1};`));
  }
}
