/* The ready-made routines. weekday 0 = Monday. Each line reads "exercise sets x reps". */
type Day = { weekday: number; name: string; short: string; plan: string };
export type Template = { id: string; name: string; color: string; days: Day[] };

const PUSH = 'Overhead press 3x8, Bench press 4x8, Incline dumbbell press 3x10, Close-grip bench press 3x10, Lateral raise 3x15';
const PULL = 'Deadlift 3x5, Barbell row 4x8, Lat pulldown 3x10, Face pull 3x15, Dumbbell curl 3x10';
const LEGS = 'Back squat 4x6, Romanian deadlift 3x8, Leg press 3x12, Lying leg curl 3x12, Standing calf raise 4x12';

const day = (weekday: number, name: string, short: string, plan: string): Day => ({ weekday, name, short, plan });

export const TEMPLATES: Template[] = [
  { id: 'tpl_full', name: 'Full body', color: '#23A455', days: [
    day(0, 'Full body A', 'Full A', 'Back squat 3x6, Bench press 3x8, Barbell row 3x8, Lateral raise 3x15, Cable crunch 3x12'),
    day(2, 'Full body B', 'Full B', 'Deadlift 3x5, Overhead press 3x8, Lat pulldown 3x10, Dumbbell lunge 3x10, Dumbbell curl 3x12'),
    day(4, 'Full body C', 'Full C', 'Front squat 3x8, Incline dumbbell press 3x10, Seated cable row 3x10, Hip thrust 3x10, Triceps pushdown 3x12'),
  ] },
  { id: 'tpl_ul', name: 'Upper and lower, twice', color: '#F2B50A', days: [
    day(0, 'Upper body A', 'Upper', 'Bench press 4x6, Barbell row 4x8, Overhead press 3x8, Lat pulldown 3x10, Dumbbell curl 3x12, Triceps pushdown 3x12'),
    day(1, 'Lower body A', 'Lower', 'Back squat 4x6, Romanian deadlift 3x8, Leg press 3x12, Lying leg curl 3x12, Standing calf raise 4x12'),
    day(3, 'Upper body B', 'Upper', 'Incline dumbbell press 4x10, Pull-up 4x8, Arnold press 3x10, Seated cable row 3x10, Hammer curl 3x12, Skull crusher 3x12'),
    day(4, 'Lower body B', 'Lower', 'Deadlift 3x5, Front squat 3x8, Hip thrust 3x10, Leg extension 3x15, Seated calf raise 4x15'),
  ] },
  { id: 'tpl_ppla', name: 'Push, pull, legs and Arnold', color: '#2463EB', days: [
    day(0, 'Push day', 'Push', PUSH), day(1, 'Pull day', 'Pull', PULL), day(2, 'Leg day', 'Legs', LEGS),
    day(4, 'Chest and back', 'Chest', 'Incline bench press 4x8, Pull-up 4x8, Dumbbell fly 3x12, Seated cable row 3x10'),
    day(5, 'Shoulders and arms', 'Arms', 'Dumbbell shoulder press 4x10, Lateral raise 3x15, Barbell curl 3x10, Skull crusher 3x10, Hammer curl 3x12'),
  ] },
  { id: 'tpl_ppl2', name: 'Push, pull, legs, twice', color: '#D8322B', days: [
    day(0, 'Push day A', 'Push', PUSH), day(1, 'Pull day A', 'Pull', PULL), day(2, 'Leg day A', 'Legs', LEGS),
    day(3, 'Push day B', 'Push', 'Incline bench press 4x8, Arnold press 3x10, Cable crossover 3x12, Dips 3x10, Overhead triceps extension 3x12'),
    day(4, 'Pull day B', 'Pull', 'Pull-up 4x8, Seated cable row 3x10, Dumbbell row 3x10, Rear delt fly 3x15, Hammer curl 3x12'),
    day(5, 'Leg day B', 'Legs', 'Front squat 4x8, Hip thrust 3x10, Leg extension 3x15, Seated leg curl 3x12, Seated calf raise 4x15'),
  ] },
];

export const parsePlan = (plan: string) => plan.split(', ').map((x) => {
  const m = x.match(/^(.*) (\d+)x(\d+)$/)!;
  return { name: m[1], sets: Number(m[2]), reps: Number(m[3]) };
});
