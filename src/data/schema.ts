/* The phone database, version 1. Later changes go in new steps in migrate.ts; never edit this once people use the app. */
export const SCHEMA_V1 = `-- Gym app: database on each phone (SQLite, through expo-sqlite).
-- Run on every connection: PRAGMA foreign_keys = ON;   Once, at creation: PRAGMA journal_mode = WAL;
-- Ids are UUIDs made on the phone. The bundled library uses fixed ids, so an app update never breaks history.
-- Times are UTC text (2026-12-28T13:25:00Z). Days are the person's local day (2026-12-28).

CREATE TABLE exercise (
  id             TEXT PRIMARY KEY,
  name           TEXT NOT NULL,
  primary_muscle TEXT NOT NULL,
  equipment      TEXT NOT NULL,
  load_kind      TEXT NOT NULL CHECK (load_kind IN ('barbell','ez_bar','dumbbell','stack','bodyweight')),
  strength_lift  TEXT UNIQUE,            -- 'bench', 'squat'... only on lifts that have a rank
  is_custom      INTEGER NOT NULL DEFAULT 0 CHECK (is_custom IN (0,1)),
  archived_at    TEXT                    -- hidden from the list, kept for history
) STRICT;

CREATE TABLE exercise_muscle (           -- the other muscles an exercise works
  exercise_id TEXT NOT NULL REFERENCES exercise(id) ON DELETE CASCADE,
  muscle      TEXT NOT NULL,
  PRIMARY KEY (exercise_id, muscle)
) STRICT, WITHOUT ROWID;

CREATE TABLE exercise_setting (          -- the person's own settings, apart from the bundled library
  exercise_id  TEXT PRIMARY KEY REFERENCES exercise(id) ON DELETE CASCADE,
  note         TEXT,                     -- shown every time this exercise comes up
  rest_seconds INTEGER CHECK (rest_seconds BETWEEN 0 AND 3600),   -- empty = the default
  step_kg      REAL CHECK (step_kg > 0)  -- empty = the default step for its load_kind
) STRICT;

CREATE TABLE routine (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  color       TEXT NOT NULL,
  is_template INTEGER NOT NULL DEFAULT 0 CHECK (is_template IN (0,1)),
  archived_at TEXT
) STRICT;

CREATE TABLE routine_day (
  id         TEXT PRIMARY KEY,
  routine_id TEXT NOT NULL REFERENCES routine(id) ON DELETE CASCADE,
  weekday    INTEGER NOT NULL CHECK (weekday BETWEEN 0 AND 6),    -- 0 = Monday
  name       TEXT NOT NULL,
  short_name TEXT NOT NULL,
  UNIQUE (routine_id, weekday)
) STRICT;

CREATE TABLE routine_exercise (
  id             TEXT PRIMARY KEY,
  routine_day_id TEXT NOT NULL REFERENCES routine_day(id) ON DELETE CASCADE,
  exercise_id    TEXT NOT NULL REFERENCES exercise(id),
  position       INTEGER NOT NULL,
  target_sets    INTEGER NOT NULL CHECK (target_sets BETWEEN 1 AND 20),
  target_reps    INTEGER NOT NULL CHECK (target_reps BETWEEN 1 AND 100),
  superset_group INTEGER                 -- same number on the same day = done as a superset
) STRICT;
CREATE INDEX routine_exercise_day ON routine_exercise(routine_day_id, position);

CREATE TABLE workout (
  id             TEXT PRIMARY KEY,
  routine_day_id TEXT REFERENCES routine_day(id) ON DELETE SET NULL,
  name           TEXT NOT NULL,          -- copied, so renaming a routine does not rewrite history
  day            TEXT NOT NULL,
  started_at     TEXT NOT NULL,
  finished_at    TEXT,                   -- empty = still going
  note           TEXT
) STRICT;
CREATE INDEX workout_day ON workout(day);
CREATE UNIQUE INDEX one_open_workout ON workout((1)) WHERE finished_at IS NULL;

CREATE TABLE workout_exercise (
  id             TEXT PRIMARY KEY,
  workout_id     TEXT NOT NULL REFERENCES workout(id) ON DELETE CASCADE,
  exercise_id    TEXT NOT NULL REFERENCES exercise(id),
  position       INTEGER NOT NULL,
  target_reps    INTEGER NOT NULL,       -- copied from the routine that day
  superset_group INTEGER
) STRICT;
CREATE INDEX workout_exercise_workout ON workout_exercise(workout_id, position);
CREATE INDEX workout_exercise_history ON workout_exercise(exercise_id, workout_id);

CREATE TABLE workout_set (
  id                  TEXT PRIMARY KEY,
  workout_exercise_id TEXT NOT NULL REFERENCES workout_exercise(id) ON DELETE CASCADE,
  position            INTEGER NOT NULL,
  type                TEXT NOT NULL DEFAULT 'normal' CHECK (type IN ('normal','warmup','drop','failure')),
  weight_kg           REAL NOT NULL CHECK (weight_kg >= 0),       -- barbell: with the bar; dumbbell: one hand; bodyweight: added weight
  reps                INTEGER NOT NULL CHECK (reps >= 0),
  done_at             TEXT               -- empty = planned, not done yet
) STRICT;
CREATE INDEX workout_set_exercise ON workout_set(workout_exercise_id, position);

CREATE TABLE body_weight (
  day       TEXT PRIMARY KEY,
  weight_kg REAL NOT NULL CHECK (weight_kg > 0)
) STRICT;

CREATE TABLE weekly_goal (               -- one row each time the plan changes, so old weeks keep their old goal
  from_week TEXT PRIMARY KEY,            -- a Monday
  sessions  INTEGER NOT NULL CHECK (sessions BETWEEN 1 AND 7)
) STRICT;

CREATE TABLE profile (                   -- exactly one row
  id                INTEGER PRIMARY KEY CHECK (id = 1),
  name              TEXT,
  sex               TEXT,                -- picks the strength standards table
  birth_date        TEXT,
  height_cm         REAL,
  active_routine_id TEXT REFERENCES routine(id) ON DELETE SET NULL,
  rest_seconds      INTEGER NOT NULL DEFAULT 120
) STRICT;

CREATE TABLE share_setting (             -- exactly one row: what friends may see
  id           INTEGER PRIMARY KEY CHECK (id = 1),
  weeks        INTEGER NOT NULL DEFAULT 1 CHECK (weeks IN (0,1)),     -- workouts each week, and the streak
  ranks        INTEGER NOT NULL DEFAULT 1 CHECK (ranks IN (0,1)),     -- strength ranks
  kilos        INTEGER NOT NULL DEFAULT 0 CHECK (kilos IN (0,1)),     -- kilos for each lift
  records      INTEGER NOT NULL DEFAULT 1 CHECK (records IN (0,1)),   -- new records
  confirmed_at TEXT,                     -- empty = the person has not agreed yet, so nothing is sent
  pending      INTEGER NOT NULL DEFAULT 0 CHECK (pending IN (0,1)),   -- 1 = send or delete on the next connection
  CHECK (kilos <= ranks)                 -- kilos need ranks
) STRICT;

-- Done sets that count: finished workouts only, no warm-ups. Records, results, charts and recap all read this.
CREATE VIEW counted_set AS
SELECT s.id, s.weight_kg, s.reps, s.type, s.position, we.id AS workout_exercise_id, we.exercise_id,
       we.target_reps, w.id AS workout_id, w.day, w.started_at,
       CASE WHEN e.load_kind = 'bodyweight' THEN s.reps + s.weight_kg
            ELSE s.weight_kg * (1 + s.reps / 30.0) END AS strength,
       s.weight_kg * s.reps AS volume_kg
FROM workout_set s
JOIN workout_exercise we ON we.id = s.workout_exercise_id
JOIN workout w ON w.id = we.workout_id
JOIN exercise e ON e.id = we.exercise_id
WHERE s.done_at IS NOT NULL AND s.type <> 'warmup' AND w.finished_at IS NOT NULL;
`;
