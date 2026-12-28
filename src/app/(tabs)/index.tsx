import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DAYS, MONTHS, addDays, dayKey, fromKey, longDay, mondayOf, weekdayOf } from '../../data/dates.ts';
import { isDone, many, thousands } from '../../data/logic.ts';
import { activeRoutine } from '../../data/routines.ts';
import { useQuery, useToday, write } from '../../data/store.ts';
import type { RoutineDay, Workout } from '../../data/types.ts';
import { finishedOn, lifted, openWorkout, planFor, previousTotal, startWorkout, trainedDays } from '../../data/workouts.ts';
import { ExerciseRow } from '../../ui/ExerciseRow';
import { Big, H2, I, Icon, Link, PlateRing, Ring, T, Tap, s } from '../../ui/kit';
import { C } from '../../ui/theme';

export default function Today() {
  const { top } = useSafeAreaInsets();
  const today = useToday();
  const weekday = weekdayOf(fromKey(today));
  const open = useQuery(openWorkout, []);
  const finished = useQuery((db) => finishedOn(db, today), [today]);
  const routine = useQuery(activeRoutine, []);
  const planned = routine?.days.find((d) => d.weekday === weekday);
  const workout = open ?? finished;
  const title = workout?.name ?? planned?.name ?? (routine ? 'Rest day' : 'Welcome');

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: top + 8, paddingHorizontal: 16, paddingBottom: 190 }} showsVerticalScrollIndicator={false}>
      <T size={15} weight="600" color={C.dim} style={st.edge}>{longDay(fromKey(open?.day ?? today))}</T>
      <T size={36} weight="700" accessibilityRole="header" style={st.edge}>{title}</T>
      <Week today={today} workout={workout} plan={routine?.days ?? []} />
      {workout && <Session w={workout} />}
      {!workout && planned && <Preview day={planned} />}
      {!workout && !planned && routine && <Rest days={routine.days} weekday={weekday} />}
      {!routine && !workout && <Welcome />}
      {routine && !open && <OtherDays days={routine.days.filter((d) => finished ? d.id !== finished.routineDayId : d.id !== planned?.id)} />}
    </ScrollView>
  );
}

/* "Push day" inside a sentence. Names the person wrote stay as written. */
const lower = (name: string) => (/^(Push|Pull|Leg|Upper|Lower|Full|Chest|Back|Shoulders|Arms|Legs|Core|Workout)\b/.test(name) ? name[0].toLowerCase() + name.slice(1) : name);
const begin = (dayId: string | null) => { write((db) => startWorkout(db, dayId)); };

function Week({ today, workout, plan }: { today: string; workout: Workout | null; plan: RoutineDay[] }) {
  const trained = useQuery((db) => trainedDays(db, fromKey(today)), [today]);
  const monday = mondayOf(fromKey(today));
  const sets = workout?.exercises.flatMap((e) => e.sets) ?? [];
  return (
    <View style={st.week}>
      {DAYS.map((name, i) => {
        const d = addDays(monday, i);
        const key = dayKey(d);
        const now = key === today;
        const full = trained.includes(key);
        const share = full ? 1 : workout?.day === key && sets.length ? sets.filter((x) => x.doneAt).length / sets.length : 0;
        const due = !full && key >= today && plan.some((p) => p.weekday === i);
        return (
          <View key={name} style={st.day} accessible accessibilityLabel={`${name} ${d.getDate()} ${MONTHS[d.getMonth()]}, ${full ? 'trained' : due ? 'planned' : now ? 'today' : 'no workout'}`}>
            <T size={13} weight="600" color={now ? C.white : C.dim} maxFontSizeMultiplier={1}>{name[0]}</T>
            <Ring size={38} width={3} share={share} track={share || now ? C.track : 'transparent'}>
              <T size={15} weight="600" color={share || now ? C.white : C.dim} maxFontSizeMultiplier={1}>{d.getDate()}</T>
            </Ring>
            <View style={[st.due, { opacity: due && !now ? 1 : 0 }]} />
          </View>
        );
      })}
    </View>
  );
}

/* The workout of today, while it goes on and once it is saved. */
function Session({ w }: { w: Workout }) {
  const saved = w.finishedAt !== null;
  const sets = w.exercises.flatMap((e) => e.sets);
  const done = sets.filter((x) => x.doneAt).length;
  const before = useQuery((db) => previousTotal(db, w), [w.id]);
  const next = saved ? undefined : w.exercises.find((e) => !isDone(e) && e.sets.some((x) => x.doneAt)) ?? w.exercises.find((e) => !isDone(e));
  const name = lower(w.name);
  return (
    <>
      <View style={[s.card, st.total]}>
        <PlateRing share={sets.length ? done / sets.length : 0}>
          <T size={24} weight="700" line={1.05} maxFontSizeMultiplier={1} accessibilityLabel={`${done} of ${many(sets.length, 'set')} done`}>{done}</T>
          <T size={13} weight="600" line={1.2} maxFontSizeMultiplier={1} accessible={false}>of {sets.length}</T>
        </PlateRing>
        <View style={{ flex: 1 }}>
          <T size={15} weight="600" color={C.dim}>{saved ? 'Lifted today' : 'Lifted so far'}</T>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 5 }}>
            <T size={40} weight="700" numberOfLines={1} adjustsFontSizeToFit style={{ flexShrink: 1 }}>{thousands(lifted(w))}</T><T weight="600" color="#B4B4BC">kg</T>
          </View>
          <T size={15} color={C.mute} style={{ marginTop: 4 }}>{before ? `Last ${name} you reached ${thousands(before.total)} kg` : `Your first ${name}`}</T>
        </View>
      </View>
      <View style={st.between}>
        <T size={21} weight="700" accessibilityRole="header">Exercises</T>
        {!saved && <Link label="Add" onPress={() => router.push('/add?into=workout')} />}
      </View>
      {w.exercises.length > 0 && (
        <View style={s.card}>
          {w.exercises.map((e) => (
            <ExerciseRow key={e.id} e={e} list={w.exercises} startedAt={w.startedAt} active={e.id === next?.id} locked={saved}
              onOpen={() => (saved ? router.push(`/result/${w.id}`) : router.push(`/log/${e.id}`))} />
          ))}
        </View>
      )}
      {!w.exercises.length && <Big label="Add exercises" onPress={() => router.push('/add?into=workout')} />}
      <Big label={saved ? 'See how it went' : 'Finish workout'} quiet={saved || done < sets.length || !sets.length} onPress={() => router.push(`/result/${w.id}`)} style={{ marginTop: 12 }} />
    </>
  );
}

/* What is planned, with the weights to use, before the workout starts. */
function Preview({ day }: { day: RoutineDay }) {
  const list = useQuery((db) => { const now = new Date().toISOString(); return day.items.map((x) => ({ ...x, ...planFor(db, x, now) })); }, [day.id]);
  return (
    <>
      <View style={[s.card, { marginTop: 16, paddingVertical: 8 }]}>
        {list.map((x) => (
          <View key={x.exerciseId} style={st.planned}>
            <T weight="600" style={{ flex: 1 }}>{x.name}</T>
            <View style={{ alignItems: 'flex-end' }}>
              <T weight="600">{x.sets} × {x.reps}{x.last && x.weight ? `, ${x.weight} kg` : ''}</T>
              <T size={13} color={C.dim}>{x.last ? `Last time ${x.last.sets[0].weight ? `${Math.max(...x.last.sets.map((q) => q.weight))} kg` : x.last.sets.map((q) => q.reps).join(', ')}` : 'First time'}</T>
            </View>
          </View>
        ))}
      </View>
      <Big label="Start workout" onPress={() => begin(day.id)} style={{ marginTop: 12 }} />
    </>
  );
}

function Rest({ days, weekday }: { days: RoutineDay[]; weekday: number }) {
  const next = [...days].sort((a, b) => ((a.weekday - weekday + 7) % 7) - ((b.weekday - weekday + 7) % 7))[0];
  return (
    <View style={[s.card, { marginTop: 16, padding: 18 }]}>
      <T size={21} weight="700">Nothing planned today</T>
      {next && <T color={C.mute} style={{ marginTop: 4 }}>Next is {next.name}, {(next.weekday - weekday + 7) % 7 === 1 ? 'tomorrow' : `on ${DAYS[next.weekday]}`}.</T>}
    </View>
  );
}

function OtherDays({ days }: { days: RoutineDay[] }) {
  return (
    <>
      <H2>Train something else</H2>
      <View style={s.card}>
        {days.map((d) => (
          <Tap key={d.id} style={st.other} onPress={() => begin(d.id)} accessibilityLabel={`Start ${d.name}`}>
            <View style={{ flex: 1 }}><T weight="600">{d.name}</T><T size={15} color={C.dim}>{DAYS[d.weekday]}, {many(d.items.length, 'exercise')}</T></View>
            <T weight="600" color={C.yellow}>Start</T>
          </Tap>
        ))}
        <Tap style={st.other} onPress={() => begin(null)}>
          <View style={{ flex: 1 }}><T weight="600">Empty workout</T><T size={15} color={C.dim}>Pick the exercises as you go</T></View>
          <T weight="600" color={C.yellow}>Start</T>
        </Tap>
      </View>
    </>
  );
}

function Welcome() {
  return (
    <>
      <View style={[s.card, { marginTop: 16, padding: 18 }]}>
        <T size={21} weight="700">Choose the routine you train with</T>
        <T color={C.mute} style={{ marginTop: 6 }}>Your exercises for the day then wait for you here, each with the weight from last time and the one to try next.</T>
      </View>
      <Big label="Choose a routine" onPress={() => router.navigate('/routines')} style={{ marginTop: 12 }} />
      <Tap style={{ ...s.card, ...st.other, marginTop: 12, borderRadius: 26 }} onPress={() => begin(null)}>
        <T weight="600" style={{ flex: 1 }}>Start an empty workout</T><Icon d={I.chevron} color="#8E8E96" />
      </Tap>
    </>
  );
}

const st = StyleSheet.create({
  edge: { paddingHorizontal: 4 },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14, paddingHorizontal: 2 },
  day: { width: 42, alignItems: 'center', gap: 4 },
  due: { width: 5, height: 5, borderRadius: 3, backgroundColor: C.dim },
  total: { marginTop: 14, paddingVertical: 16, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 18 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, marginBottom: 2, paddingHorizontal: 4 },
  planned: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 9 },
  other: { minHeight: 66, paddingHorizontal: 18, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 },
});
