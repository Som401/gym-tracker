/*
 * 657 exercises from free-exercise-db (github.com/yuhonas/free-exercise-db, public domain).
 * One entry per line: main muscle, equipment, other muscles, then the name. The codes are positions in MUSCLES and EQUIPMENT.
 * An exercise's id comes from its name, so never rename one here: add a new line instead.
 */
import type { Equipment, LoadKind, Muscle } from './types.ts';

const MUSCLE_CODES: Record<string, Muscle> = {
  '0': 'chest', '1': 'deltoids', '2': 'triceps', '3': 'biceps', '4': 'forearm', '5': 'trapezius', '6': 'upper-back',
  '7': 'lower-back', '8': 'gluteal', '9': 'hamstring', a: 'quadriceps', b: 'adductors', c: 'abs', d: 'calves',
};
const EQUIPMENT_CODES: Equipment[] = ['Barbell', 'Dumbbells', 'Cable', 'Machine', 'Bodyweight', 'Kettlebell', 'EZ bar', 'Bands', 'Other'];

export const KIND_OF: Record<Equipment, LoadKind> = {
  Barbell: 'barbell', Dumbbells: 'dumbbell', Cable: 'stack', Machine: 'stack', Bodyweight: 'bodyweight',
  Kettlebell: 'dumbbell', 'EZ bar': 'ez_bar', Bands: 'bodyweight', Other: 'bodyweight',
};

/* Lifts that will get a strength rank. */
const STRENGTH_LIFT: Record<string, string> = {
  'Bench press': 'bench', 'Overhead press': 'ohp', 'Close-grip bench press': 'close', 'Barbell row': 'row',
  'Dumbbell curl': 'curl', 'Back squat': 'squat', 'Romanian deadlift': 'rdl', Deadlift: 'dead',
};

const LINES = `
0012:Bench press
102:Overhead press
0112:Incline dumbbell press
2001:Close-grip bench press
11:Lateral raise
a0d897:Back squat
80d4675:Deadlift
90d87:Romanian deadlift
6031:Barbell row
6131:Dumbbell row
6231:Lat pulldown
643:Pull-up
6434:Chin-up
6231:Seated cable row
126:Face pull
314:Dumbbell curl
31:Hammer curl
304:Barbell curl
30:Preacher curl
22:Triceps pushdown
264:Skull crusher
22:Overhead triceps extension
2401:Dips
a3d89:Leg press
a3:Leg extension
93:Lying leg curl
93:Seated leg curl
80d9:Hip thrust
a1d89:Dumbbell lunge
a0d89:Front squat
d3:Standing calf raise
d3:Seated calf raise
c2:Cable crunch
c4:Hanging leg raise
c4:Plank
112:Dumbbell shoulder press
112:Arnold press
0012:Incline bench press
0112:Dumbbell bench press
01:Dumbbell fly
021:Cable crossover
11:Rear delt fly
50:Barbell shrug
51:Dumbbell shrug
c4:3/4 sit-up
c3:Ab crunch machine
c81:Ab roller
c5891:Advanced kettlebell windmill
c4:Air bike
314:Alternate hammer curl
c4:Alternate heel touchers
314:Alternate incline dumbbell curl
122:Alternating cable shoulder press
11:Alternating deltoid raise
05c12:Alternating floor press
953d4875:Alternating hang clean
c4:Alternating hanging knee raises
152:Alternating kettlebell press
653:Alternating kettlebell row
65c302:Alternating renegade row
10652:Anti-gravity press
011:Around the worlds
1762:Back flyes, with bands
d89a:Balance board
98d8:Ball leg curl
68c4:Band assisted pull-up
9787:Band good morning
9787:Band good morning (pull through)
b7:Band hip adductions
1765:Band pull apart
27:Band skull crusher
c071:Barbell ab rollout
c071:Barbell ab rollout, on knees
30:Barbell curls lying against an incline
a0d897:Barbell full squat
80d9:Barbell glute bridge
0012:Barbell guillotine bench press
a0d49:Barbell hack squat
100:Barbell incline shoulder raise
a0d89:Barbell lunge
1036:Barbell rear delt row
c08961:Barbell rollout from bench
d0:Barbell seated calf raise
1002:Barbell shoulder press
5046:Barbell shrug behind the back
c07:Barbell side bend
a0d97:Barbell side split squat
a0d897:Barbell squat to a bench
a0d89:Barbell step ups
a0d89:Barbell walking lunge
1804:Battling ropes
2401:Bench dips
20061:Bench press with chains
200461:Bench press, powerlifting
0712:Bench press, with bands
11:Bent over dumbbell rear delt raise with head on bench
12765:Bent over low-pulley side lateral
60375:Bent over one-arm long bar row
603:Bent over two-arm long bar row
6131:Bent over two-dumbbell row
613:Bent over two-dumbbell row with palms in
c5897a12:Bent press
60012:Bent-arm barbell pullover
01612:Bent-arm dumbbell pullover
c4:Bent-knee hip raise
200461:Board press
24:Body tricep press
24c4:Body-up
06c12:Bodyweight flyes
683:Bodyweight mid row
a489:Bodyweight squat
a4d89:Bodyweight walking lunge
c2:Bosu ball cable crunch with side bends
c4:Bottoms up
4531:Bottoms-up clean from the hang position
a0bd897:Box squat
a08bd97:Box squat with bands
a08bd97:Box squat with chains
102:Bradford/Rocky presses
849:Butt lift (bridge)
c4:Butt-ups
03:Butterfly
0212:Cable chest press
a24897:Cable deadlifts
32:Cable hammer curls, rope attachment
b2:Cable hip adduction
62:Cable incline pushdown
22:Cable incline triceps extension
12:Cable internal rotation
02:Cable iron cross
c2:Cable judo flip
22:Cable lying triceps extension
22:Cable one arm tricep extension
324:Cable preacher curl
12:Cable rear delt fly
c2:Cable reverse crunch
1236:Cable rope rear-delt rows
c2:Cable Russian twists
c2:Cable seated crunch
1265:Cable seated lateral raise
122:Cable shoulder press
52:Cable shrugs
42:Cable wrist curl
d3:Calf press
d3:Calf press on the leg press machine
d1:Calf raise on a dumbbell
d7:Calf raises, with bands
53:Calf-machine shoulder shrug
104:Car drivers
28:Chain handle extension
0812:Chain press
a3d89:Chair squat
90d487a15:Clean
10c897a52:Clean and jerk
10cd8976a52:Clean and press
904876a5:Clean deadlift
a0d8915:Clean from blocks
a048975:Clean pull
5041:Clean shrug
0412:Clock push-up
2101:Close-grip dumbbell press
304:Close-grip EZ bar curl
364:Close-grip EZ-bar curl with band
2601:Close-grip EZ-bar press
6231:Close-grip front lat pulldown
24c01:Close-grip push-up off of a dumbbell
304:Close-grip standing barbell curl
c4:Cocoons
314:Concentration curls
314:Cross body hammer curl
0731:Cross over, with bands
c4:Cross-body crunch
c4:Crunch, hands overhead
c8:Crunch, legs on exercise ball
c4:Crunches
115:Cuban press
c4:Dead bug
704896a5:Deadlift with bands
704896a5:Deadlift with chains
0012:Decline barbell bench press
2001:Decline close-grip bench to skull crusher
c4:Decline crunch
0112:Decline dumbbell bench press
01:Decline dumbbell flyes
21:Decline dumbbell triceps extension
20:Decline EZ bar triceps extension
c4:Decline oblique crunch
0412:Decline push-up
c4:Decline reverse crunch
0312:Decline Smith press
704896a5:Deficit deadlift
2301:Dip machine
0812:Dips, chest version
d8:Donkey calf raises
953d487a5:Double kettlebell alternating hang clean
15da2:Double kettlebell jerk
15da2:Double kettlebell push press
1589a:Double kettlebell snatch
c58912:Double kettlebell windmill
88c9:Downward facing balance
304:Drag curl
314:Dumbbell alternate bicep curl
0112:Dumbbell bench press with neutral grip
91d487a15:Dumbbell clean
2101:Dumbbell floor press
61341:Dumbbell incline row
112:Dumbbell incline shoulder raise
116:Dumbbell lying one-arm rear lateral raise
41:Dumbbell lying pronation
11:Dumbbell lying rear lateral raise
41:Dumbbell lying supination
112:Dumbbell one-arm shoulder press
21:Dumbbell one-arm triceps extension
1135:Dumbbell one-arm upright row
31:Dumbbell prone incline curl
113:Dumbbell raise
a1d89:Dumbbell rear lunge
115:Dumbbell scaption
d1:Dumbbell seated one-leg calf raise
c1:Dumbbell side bend
a1d897:Dumbbell squat
a1d897:Dumbbell squat to a bench
a1d89:Dumbbell step ups
21:Dumbbell tricep extension, pronated grip
c4:Elbow to knee
a089:Elevated back lunge
625:Elevated cable rows
c8:Exercise ball crunch
c8:Exercise ball pull-in
0512:Extended range one-arm kettlebell floor press
11:External rotation
17:External rotation with band
12:External rotation with cable
36:EZ-bar curl
40:Finger curls
02:Flat bench cable flyes
c4:Flat bench leg pull-in
c4:Flat bench lying leg raise
31:Flexor incline dumbbell curls
94d8:Floor glute-ham raise
2001:Floor press
2001:Floor press with chains
849:Flutter kicks
a0cd89:Frankenstein squat
a4d89:Freehand jump squat
c4:Frog sit-ups
a0d89:Front barbell squat to a bench
12:Front cable raise
11:Front dumbbell raise
11:Front incline dumbbell raise
18:Front plate raise
00612:Front raise and pullover
a0c89:Front squat (clean grip)
a5d8:Front squats with two kettlebells
11:Front two-dumbbell raise
6231:Full range-of-motion lat pulldown
683:Gironda sternum chins
93d8:Glute ham raise
849:Glute kickback
a5d891:Goblet squat
90c87:Good morning
90c87:Good morning off pins
c436:Gorilla chin/crunch
a3d89:Hack squat
0112:Hammer grip incline DB bench press
142:Handstand push-ups
a0d489715:Hang clean
a0d489715:Hang clean, below the knees
90cd487a15:Hang snatch
90cd487a15:Hang snatch, below knees
90c87:Hanging bar good morning
c4:Hanging pike
a0c48912:Heaving snatch balance
32:High cable curls
879:Hip extension with bands
a7:Hip flexion with band
87d9:Hip lift with band
7889:Hyperextensions (back extensions)
7489:Hyperextensions with no hyperextension bench
204:Incline barbell triceps extension
601:Incline bench pull
0212:Incline cable chest press
021:Incline cable flye
0112:Incline dumbbell bench with palms facing in
31:Incline dumbbell curl
011:Incline dumbbell flyes
011:Incline dumbbell flyes, with a twist
31:Incline hammer curls
31:Incline inner biceps curl
0412:Incline push-up
2401:Incline push-up close-grip
04c12:Incline push-up medium
04c12:Incline push-up reverse grip
04c12:Incline push-up wide
17:Internal rotation with band
68:Inverted row
683:Inverted row with straps
110897a5:Iron cross
54:Isometric neck exercise, front and back
54:Isometric neck exercise, sides
04c12:Isometric wipers
c4:Jackknife sit-up
c4:Janda sit-up
a0d8975:Jefferson squats
1089a2:Jerk balance
a0cd:Jerk dip squat
2001:JM press
152:Kettlebell Arnold press
95d87a5:Kettlebell dead clean
c591:Kettlebell figure 8
1556c2:Kettlebell halo
1556c:Kettlebell halo with overhead extension
95d8715:Kettlebell hang clean
9587:Kettlebell one-legged deadlift
251c:Kettlebell overhead triceps extension
c5891:Kettlebell pass between the legs
15c:Kettlebell pirate ships
a5d891:Kettlebell pistol squat
152:Kettlebell seated press
152:Kettlebell seesaw press
55b89a1:Kettlebell sumo high pull
15a2:Kettlebell thruster
15c9a2:Kettlebell Turkish get-up (lunge style)
15cd9a2:Kettlebell Turkish get-up (squat style)
c58912:Kettlebell windmill
68c34152:Kipping muscle up
c8:Knee/hip raise on parallel bars
c2:Kneeling cable crunch with alternating oblique twists
22:Kneeling cable triceps extension
623:Kneeling high pulley row
80d9a:Kneeling jump squat
623:Kneeling single-arm high pulley row
80c97:Kneeling squat
c0871:Landmine 180s
10cd09a2:Landmine linear jammer
17:Lateral raise, with bands
849:Leg lift
c4:Leg pull-in
0512:Leg-over floor press
0312:Leverage chest press
a389:Leverage deadlift
0312:Leverage decline chest press
63:Leverage high row
0312:Leverage incline chest press
633:Leverage iso row
132:Leverage shoulder press
534:Leverage shrug
6834:London bridges
021:Low cable crossover
22:Low cable triceps extension
12365:Low pulley row to neck
95d8a:Lunge pass through
a3d89:Lunge sprint
32:Lying cable curl
6035:Lying cambered barbell row
32:Lying close-grip bar curl on high pulley
20:Lying close-grip barbell triceps extension behind the head
26:Lying close-grip barbell triceps press to chin
2101:Lying dumbbell tricep extension
58:Lying face down plate neck resistance
58:Lying face up plate neck resistance
30:Lying high bench barbell curl
a3d89:Lying machine squat
11:Lying one-arm lateral raise
11:Lying rear delt raise
31:Lying supine dumbbell curl
633:Lying T-bar row
26:Lying triceps press
0312:Machine bench press
33:Machine bicep curl
33:Machine preacher curls
132:Machine shoulder (military) press
23:Machine triceps extension
61:Middle back shrug
683:Mixed grip chin
87:Monster walk
9087a12:Muscle snatch
68c34152:Muscle up
a3d89:Narrow stance hack squats
a3d89:Narrow stance leg press
a0d897:Narrow stance squats
94d87:Natural glute ham raise
0012:Neck press
c4:Oblique crunches
c4:Oblique crunches, on the floor
a0d89:Olympic squat
6834:One arm chin-up
0112:One arm dumbbell bench press
31:One arm dumbbell preacher curl
2001:One arm floor press
623:One arm lat pulldown
21:One arm pronated dumbbell triceps extension
21:One arm supinated dumbbell triceps extension
a0d89:One leg barbell squat
01:One-arm flat bench dumbbell flye
c2:One-arm high-pulley cable side bends
11:One-arm incline lateral raise
958715:One-arm kettlebell clean
15:One-arm kettlebell clean and jerk
052:One-arm kettlebell floor press
15da2:One-arm kettlebell jerk
152:One-arm kettlebell military press to the side
152:One-arm kettlebell para press
15da2:One-arm kettlebell push press
653:One-arm kettlebell row
15d89752:One-arm kettlebell snatch
1589a2:One-arm kettlebell split jerk
159a:One-arm kettlebell split snatch
95d871:One-arm kettlebell swings
603:One-arm long bar row
c861:One-arm medicine ball slam
95487a1:One-arm open palm kettlebell clean
a5d891:One-arm overhead kettlebell squats
a0cd8975:One-arm side deadlift
11:One-arm side laterals
829:One-legged cable kickback
9587a1:Open palm kettlebell clean
c8012:Otis-up
32:Overhead cable curl
a0cd89712:Overhead squat
c2012:Pallof press
c2012:Pallof press with rotation
41:Palms-down dumbbell wrist curl over a bench
40:Palms-down wrist curl over a bench
40:Palms-up barbell wrist curl over a bench
41:Palms-up dumbbell wrist curl over a bench
2801:Parallel bar dip
889:Physioball hip bridge
200461:Pin presses
48:Plate pinch
c8:Plate twist
988:Platform hamstring slides
a1cd89:Plie dumbbell squat
0512:Plyo kettlebell pushups
90d4876a152:Power clean
90a:Power clean from blocks
a0cd8912:Power jerk
11:Power partials
90d87a152:Power snatch
a0d4897152:Power snatch from blocks
314:Preacher hammer dumbbell curl
c0012:Press sit-up
94:Prone manual hamstring
8297:Pull through
10a2:Push press
10da2:Push press, behind the neck
04c12:Push up to side plank
04c12:Push-up wide
0412:Push-ups with feet elevated
0812:Push-ups with feet on an exercise ball
2401:Push-ups, close triceps position
0412:Pushups
0412:Pushups (close and wide hand positions)
1045:Rack delivery
70489a5:Rack pull with bands
704895:Rack pulls
200461:Reverse band bench press
a08bd497:Reverse band box squat
708bd9a:Reverse band deadlift
a0bd897:Reverse band power squat
908bd47a5:Reverse band sumo deadlift
304:Reverse barbell curl
364:Reverse barbell preacher curls
324:Reverse cable curl
c4:Reverse crunch
11:Reverse flyes with external rotation
6031:Reverse grip bent-over rows
22:Reverse grip triceps pushdown
93d8:Reverse hyperextension
13:Reverse machine flyes
384:Reverse plate curls
2001:Reverse triceps bench press
2801:Ring dips
d0:Rocking standing calf raise
6831:Rocky pull-ups/pulldowns
904875:Romanian deadlift from deficit
68341:Rope climb
c2:Rope crunch
62:Rope straight-arm pulldown
c47:Russian twist
546:Scapular pull-up
98:Seated band hamstring curl
102:Seated barbell military press
c0:Seated barbell twist
21:Seated bent-over one-arm dumbbell triceps extension
11:Seated bent-over rear delt raise
21:Seated bent-over two-arm dumbbell triceps extension
122:Seated cable shoulder press
30:Seated close-grip concentration barbell curl
31:Seated dumbbell curl
31:Seated dumbbell inner biceps curl
41:Seated dumbbell palms-down wrist curl
41:Seated dumbbell palms-up wrist curl
112:Seated dumbbell press
c4:Seated flat bench leg pull-in
708:Seated good mornings
58:Seated head harness neck resistance
c4:Seated leg tucks
6235:Seated one-arm cable pulley rows
41:Seated one-arm dumbbell palms-down wrist curl
41:Seated one-arm dumbbell palms-up wrist curl
40:Seated palm-up barbell wrist curl
40:Seated palms-down barbell wrist curl
11:Seated side lateral raise
21:Seated triceps press
42:Seated two-arm palms-up low-pulley wrist curl
11c2:See-saw press (alternating side press)
623:Shotgun row
172:Shoulder press, with bands
c41:Side bridge
c4:Side jackknife
115:Side laterals to front raise
68341:Side to side chins
1145:Single dumbbell raise
849:Single leg glute bridge
02:Single-arm cable crossover
1002:Single-arm linear jammer
0412:Single-arm push-up
a889:Single-leg high box squat
a3:Single-leg leg extension
c4:Sit-up
18d6a:Sled overhead backward walk
28:Sled overhead triceps extension
18:Sled reverse flye
683:Sled row
100:Smith incline shoulder raise
531:Smith machine behind the back shrug
0312:Smith machine bench press
6331:Smith machine bent over row
d3:Smith machine calf raise
2301:Smith machine close-grip bench press
0312:Smith machine decline press
9387a15:Smith machine hang power clean
c3:Smith machine hip raise
0312:Smith machine incline bench press
a3d89:Smith machine leg press
1335:Smith machine one-arm upright row
132:Smith machine overhead shoulder press
a3d89:Smith machine pistol squat
d3:Smith machine reverse calf raises
a3d897:Smith machine squat
9387:Smith machine stiff-legged deadlift
53361:Smith machine upright row
a3d89:Smith single-leg split squat
a03897152:Snatch
a0d8912:Snatch balance
90487a5:Snatch deadlift
a0d4897152:Snatch from blocks
90d87a5:Snatch pull
5041:Snatch shrug
27:Speed band overhead triceps
a0d89:Speed box squat
a0d897:Speed squats
c181:Spell caster
c4012:Spider crawl
36:Spider curl
a0d489715:Split clean
a08912:Split jerk
90d487a152:Split snatch
a189:Split squat with dumbbells
a0d8912:Squat jerk
a0bd897:Squat with bands
a0bd897:Squat with chains
a08bd9:Squat with plate movers
a7d897:Squats, with bands
112:Standing alternating dumbbell press
d0:Standing barbell calf raise
102:Standing barbell press behind neck
211:Standing bent-over one-arm dumbbell triceps extension
21:Standing bent-over two-arm dumbbell triceps extension
32:Standing biceps cable curl
102:Standing Bradford press
0212:Standing cable chest press
c21:Standing cable lift
c21:Standing cable wood chop
314:Standing concentration curl
d1:Standing dumbbell calf raise
112:Standing dumbbell press
314:Standing dumbbell reverse curl
11:Standing dumbbell straight-arm front delt raise above head
21:Standing dumbbell triceps extension
5131:Standing dumbbell upright row
10:Standing front barbell raise over head
31:Standing inner-biceps curl
93:Standing leg curl
124:Standing low-pulley deltoid raise
2201:Standing low-pulley one-arm triceps extension
483:Standing Olympic plate hand squeeze
32:Standing one-arm cable curl
31:Standing one-arm dumbbell curl over incline bench
2101:Standing one-arm dumbbell triceps extension
201:Standing overhead barbell triceps extension
112:Standing palm-in one-arm dumbbell press
112:Standing palms-in dumbbell press
40:Standing palms-up barbell behind the back wrist curl
c2:Standing rope crunch
24:Standing towel triceps extension
849a:Step-up with knee raise
7089:Stiff leg barbell good morning
9087:Stiff-legged barbell deadlift
9187:Stiff-legged dumbbell deadlift
603:Straight bar bench mid rows
105:Straight raises on incline bench
01612:Straight-arm dumbbell pullover
62:Straight-arm pulldown
90b4876a5:Sumo deadlift
90b4876a5:Sumo deadlift with bands
908b476a5:Sumo deadlift with chains
c8071:Suspended fallout
0812:Suspended push-up
c8:Suspended reverse crunch
683:Suspended row
a88bd9:Suspended split squat
08412:Svend press
603:T-bar row with handle
2101:Tate press
83:Thigh abductor
b389:Thigh adductor
a889:Trap bar deadlift
21:Tricep dumbbell kickback
22:Triceps overhead extension with rope
22:Triceps pushdown, rope attachment
22:Triceps pushdown, V-bar attachment
c4:Tuck crunch
31:Two-arm dumbbell preacher curl
15d8975:Two-arm kettlebell clean
15da2:Two-arm kettlebell jerk
152:Two-arm kettlebell military press
653:Two-arm kettlebell row
6231:Underhand cable pulldowns
105:Upright barbell row
521:Upright cable row
571:Upright row, with bands
6231:V-bar pulldown
6431:V-bar pullup
78896:Weighted ball hyperextension
c8:Weighted ball side bend
2801:Weighted bench dip
c8:Weighted crunches
a0d897:Weighted jump squat
683:Weighted pull ups
a0d89:Weighted sissy squat
c8:Weighted sit-ups, with bands
a8d89:Weighted squat
a0d897:Wide stance barbell squat
90b87:Wide stance stiff legs
0012:Wide-grip barbell bench press
0012:Wide-grip decline barbell bench press
0012:Wide-grip decline barbell pullover
6231:Wide-grip pulldown behind the neck
6431:Wide-grip rear pull-up
30:Wide-grip standing barbell curl
481:Wrist roller
40:Wrist rotations with straight bar
a0d89:Zercher squats
314:Zottman curl
314:Zottman preacher curl
`;

export type LibraryEntry = {
  id: string; name: string; muscle: Muscle; others: Muscle[]; equipment: Equipment; kind: LoadKind; strengthLift: string | null;
};

export const exerciseId = (name: string) => 'ex_' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function library(): LibraryEntry[] {
  return LINES.trim().split('\n').map((line) => {
    const cut = line.indexOf(':');
    const name = line.slice(cut + 1);
    const equipment = EQUIPMENT_CODES[Number(line[1])];
    return {
      id: exerciseId(name), name, equipment, kind: KIND_OF[equipment], muscle: MUSCLE_CODES[line[0]],
      others: [...line.slice(2, cut)].map((c) => MUSCLE_CODES[c]), strengthLift: STRENGTH_LIFT[name] ?? null,
    };
  });
}
