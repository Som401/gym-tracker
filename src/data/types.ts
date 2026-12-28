export type Muscle =
  | 'chest' | 'deltoids' | 'triceps' | 'biceps' | 'forearm' | 'trapezius' | 'upper-back' | 'lower-back'
  | 'gluteal' | 'hamstring' | 'quadriceps' | 'adductors' | 'abs' | 'calves';
export type Equipment = 'Barbell' | 'Dumbbells' | 'Cable' | 'Machine' | 'Bodyweight' | 'Kettlebell' | 'EZ bar' | 'Bands' | 'Other';
export type LoadKind = 'barbell' | 'ez_bar' | 'dumbbell' | 'stack' | 'bodyweight';
/* The lifts that have a strength rank */
export type LiftId = 'bench' | 'ohp' | 'close' | 'row' | 'curl' | 'dead' | 'rdl' | 'squat';
export type SetType = 'normal' | 'warmup' | 'drop' | 'failure';

type Param = string | number | null;

/* The part of expo-sqlite's SQLiteDatabase that the app uses, so the tests can run the same code on Node's SQLite. */
export interface Db {
  execSync(sql: string): void;
  runSync(sql: string, params: Param[]): unknown;
  getAllSync<T>(sql: string, params: Param[]): T[];
  getFirstSync<T>(sql: string, params: Param[]): T | null;
  withTransactionSync(task: () => void): void;
}

export type Exercise = { id: string; name: string; muscle: Muscle; equipment: Equipment; kind: LoadKind; isCustom: number };

export type PlanItem = { exerciseId: string; name: string; muscle: Muscle; kind: LoadKind; sets: number; reps: number; superset: number | null };
export type RoutineDay = { id: string; weekday: number; name: string; shortName: string; items: PlanItem[] };
export type Routine = { id: string; name: string; color: string; isTemplate: boolean; days: RoutineDay[] };

export type PastSet = { weight: number; reps: number; type: SetType };
export type LastSession = {
  day: string; /* the sets done, without warm-ups */ sets: PastSet[];
  /* the same in their places, with null where a set was skipped, so set 3 is still set 3 */ slots: (PastSet | null)[];
  /* sets that were planned but not done */ missed: number;
  /* the reps that were planned for each set */ goal: number;
};

export type WorkoutSet = PastSet & { id: string; doneAt: string | null };
export type WorkoutExercise = {
  id: string; exerciseId: string; name: string; kind: LoadKind; targetReps: number; superset: number | null;
  note: string; restSeconds: number; step: number; sets: WorkoutSet[]; last: LastSession | null;
  /* heaviest set in any earlier finished workout, 0 when there is none */ best: number;
};
export type Workout = {
  id: string; routineDayId: string | null; name: string; day: string; startedAt: string; finishedAt: string | null; exercises: WorkoutExercise[];
};
