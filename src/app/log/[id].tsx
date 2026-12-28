import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { LOAD, MAX_REPS, afterSet, dialRange, isDone, loadText, many, matching, nextAfter, partnerOf, suggestSet, working } from '../../data/logic.ts';
import { skipRest, startRest, useRest } from '../../data/rest.ts';
import { useQuery, write } from '../../data/store.ts';
import type { PastSet, SetType, WorkoutExercise } from '../../data/types.ts';
import { addSet, changeSet, markSet, openWorkout, pairExercises, removeExercise, removeSet, setExerciseSetting, setType } from '../../data/workouts.ts';
import { Barbell } from '../../ui/Barbell';
import { Dial } from '../../ui/Dial';
import { Big, I, Link, Ring, Round, Segmented, Sheet, Stepper, T, Tap, useFoot } from '../../ui/kit';
import { C } from '../../ui/theme';

const TYPES: [SetType, string][] = [['normal', 'Normal'], ['warmup', 'Warm-up'], ['drop', 'Drop set'], ['failure', 'Failure']];
const BIG_MARK: Record<number, number> = { 1: 5, 1.25: 4, 2: 5, 2.5: 4, 5: 4, 10: 5 };
const short = (s: PastSet) => (s.weight ? `${s.weight} × ` : '') + s.reps;
const restWords = (n: number) => (n % 60 ? `${restText(n)} minutes` : many(n / 60, 'minute'));
const restText = (n: number) => (n ? `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}` : 'No rest');

export default function Log() {
  useKeepAwake();
  const params = useLocalSearchParams<{ id: string }>();
  const [id, setId] = useState(params.id);
  const [picked, setPicked] = useState<number | null>(null);
  const [options, setOptions] = useState(false);
  /* the numbers on the dials while they move, before they are saved */
  const [live, setLive] = useState<{ set: string; weight?: number; reps?: number } | null>(null);
  const list = useQuery(openWorkout, [])?.exercises ?? [];
  const rest = useRest();
  const foot = useFoot();
  const e = list.find((x) => x.id === id);
  const missing = !e;
  useEffect(() => { if (missing && router.canGoBack()) router.back(); }, [missing]);
  if (!e) return null;

  const show = (next: string) => { setId(next); setPicked(null); setLive(null); };
  const complete = isDone(e);
  const todo = e.sets.findIndex((s) => !s.doneAt);
  const i = Math.min(picked ?? (todo < 0 ? e.sets.length - 1 : todo), e.sets.length - 1);
  const set = e.sets[i];
  const resting = complete && picked === null;
  const old = set ? matching(e, i) : null;
  const sub = !e.last ? 'First time doing this one' : old ? `Last time, set ${working(e.sets.slice(0, i)).length + 1}: ${old.weight ? `${old.weight} kg × ` : ''}${old.reps}${old.weight ? '' : ' reps'}` : `Last time you did ${many(e.last.sets.length, 'set')}`;

  return (
    <Sheet title={e.name} sub={sub} dot={!!old} note={options ? undefined : e.note} onClose={() => router.back()}
      right={<Round icon={I.pencil} label={options ? 'Close the options' : 'Note and options'} size={32} on={options} onPress={() => setOptions(!options)} />}>
      {options || !set
        ? <Options key={e.id} e={e} list={list} setIndex={i} onSetRemoved={() => setPicked(null)} />
        : <Sets {...{ e, list, i, resting, old, live, setLive, picked, setPicked, show, rest, foot }} />}
    </Sheet>
  );
}

type SetsProps = {
  e: WorkoutExercise; list: WorkoutExercise[]; i: number; resting: boolean; old: PastSet | null;
  live: { set: string; weight?: number; reps?: number } | null; setLive: (v: SetsProps['live'] | ((v: SetsProps['live']) => SetsProps['live'])) => void;
  picked: number | null; setPicked: (n: number | null) => void; show: (id: string) => void; rest: ReturnType<typeof useRest>; foot: number;
};

function Sets({ e, list, i, resting, old, live, setLive, setPicked, show, rest, foot }: SetsProps) {
  const workoutId = useQuery((db) => openWorkout(db)?.id, []);
  const set = e.sets[i];
  const mine = live?.set === set.id ? live : null;
  const weight = mine?.weight ?? set.weight;
  const reps = mine?.reps ?? set.reps;
  const range = dialRange(e.kind, e.step);
  const tip = set.type === 'warmup' || set.type === 'drop' ? null : suggestSet(e.kind, e.step, e.targetReps, e.last, working(e.sets.slice(0, i)).length);
  const best = e.best > 0 && weight > e.best && set.type !== 'warmup';
  const [loadLabel, load] = loadText(e.kind, weight);
  const mate = partnerOf(list, e);
  const after = nextAfter(list, e);
  const kindName = set.type === 'warmup' ? 'warm-up' : set.type === 'drop' ? 'drop set' : `set ${working(e.sets.slice(0, i + 1)).length}`;

  /* The latest values, for callbacks that the dials call later. */
  const now = useRef({ e, i });
  now.current = { e, i };
  const [on] = useState(() => {
    const move = (k: 'weight' | 'reps') => (v: number) => {
      const s = now.current.e.sets[now.current.i];
      setLive((l) => ({ ...(l?.set === s.id ? l : { set: s.id }), [k]: v }));
    };
    const keep = (k: 'weight' | 'reps') => (v: number) => {
      const { e: x, i: n } = now.current;
      if (x.sets[n][k] !== v) write((db) => changeSet(db, x, n, { [k]: v }));
      setLive((l) => (l?.set === x.sets[n].id ? { ...l, [k]: undefined } : l));
    };
    return { weight: { move: move('weight'), keep: keep('weight') }, reps: { move: move('reps'), keep: keep('reps') } };
  });

  const log = () => {
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const fresh = write((db) => {
      if (weight !== set.weight || reps !== set.reps) changeSet(db, e, i, { weight, reps });
      markSet(db, set.id, true);
      return openWorkout(db)!.exercises;
    });
    const me = fresh.find((x) => x.id === e.id)!;
    const { rest: pause, goTo } = afterSet(fresh, me, i);
    const next = isDone(goTo) ? nextAfter(fresh, goTo) : goTo;
    if (pause && next) startRest(e.restSeconds, next.name); else skipRest();
    show(goTo.id);
  };
  const undo = () => { write((db) => markSet(db, set.id, false)); setPicked(null); };
  const main = resting
    ? after ? { label: `Next: ${after.name}`, go: () => show(after.id) } : { label: 'Finish workout', go: () => router.replace(`/result/${workoutId}`) }
    : set.doneAt ? { label: `Undo ${kindName}`, go: undo } : { label: `Log ${kindName}`, go: log };

  const nextDrop = e.sets[i + 1]?.type === 'drop' && !e.sets[i + 1].doneAt;
  const count = (x: WorkoutExercise) => x.sets.filter((s) => s.doneAt).length;
  const hint = resting ? 'All sets done' : nextDrop ? 'Next, straight into the drop set'
    : mate && !isDone(mate) && count(mate) <= count(e) ? `Next, straight into ${mate.name.toLowerCase()}`
      : e.restSeconds ? `Then rest for ${e.restSeconds < 60 ? many(e.restSeconds, 'second') : restWords(e.restSeconds)}` : 'No rest after this one';

  let order = 0;
  const [height, setHeight] = useState(0);
  const small = height > 0 && height < 600;
  return (
    <View style={{ flex: 1, paddingBottom: foot }} onLayout={(x) => setHeight(x.nativeEvent.layout.height)}>
      <ScrollView style={{ flex: 1, marginHorizontal: -20 }} contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20 }} scrollEnabled={small} showsVerticalScrollIndicator={false}>
      <View style={[st.scene, small && { minHeight: 24 }]}>
        {/* Laid over the room that is left, so the drawing never pushes the sets off the screen. */}
        {!small && <View style={StyleSheet.absoluteFill}><Barbell kind={e.kind} weight={weight} width="100%" height="100%" /></View>}
        {best && <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(120)} style={[st.best, small && st.bestSmall]}><T size={15} weight="600" color={C.yellow}>New best</T><T size={15} weight="600" color={C.yellow}>+{Math.round((weight - e.best) * 100) / 100} kg</T></Animated.View>}
        <View style={[st.load, small && st.loadSmall]} pointerEvents="none"><T size={15} weight="600" color={C.mute}>{loadLabel}</T><T size={15} weight="600">{load}</T></View>
      </View>
      <View style={st.tip}>
        {set.type === 'warmup' ? <T size={15} color={C.mute}>Warm-ups stay out of your results</T>
          : set.type === 'drop' ? <T size={15} color={C.mute}>About 20% lighter, with no rest before it</T>
            : !tip ? <T size={15} color={C.mute}>Start light. Next time you get a suggestion</T>
              : weight === tip.weight && (tip.weight > 0 || reps === tip.reps) ? <T size={15} color={C.mute}>{tip.weight ? 'Suggested weight' : 'Suggested'}: {tip.why}</T>
                : !set.doneAt && <Link size={15} label={tip.weight ? `Use the suggested ${tip.weight} kg` : `Use the suggested ${tip.reps} reps`} onPress={() => { write((db) => changeSet(db, e, i, { weight: tip.weight, ...(tip.weight ? {} : { reps: tip.reps }) })); setLive(null); }} />}
      </View>
      <Dial label={`weight, ${e.name}`} unit="kg" subject={set.id} value={weight} {...range} gap={13} every={BIG_MARK[e.step] ?? 5} ghost={old?.weight} onChange={on.weight.move} onSettle={on.weight.keep} />
      {!small && <View style={{ height: 8 }} />}
      <Dial label={`reps, ${e.name}`} unit={reps === 1 ? 'rep' : 'reps'} subject={set.id} value={reps} min={1} step={1} count={MAX_REPS} gap={44} every={1} ghost={old?.reps} onChange={on.reps.move} onSettle={on.reps.keep} />
      <View style={{ marginTop: small ? 4 : 10 }}>
        <Segmented options={TYPES} value={set.type} onChange={(t) => { if (t !== set.type) { write((db) => setType(db, e, i, t)); setPicked(i); setLive(null); } }} />
      </View>
      <View style={{ flexDirection: 'row', marginTop: small ? 6 : 10 }}>
        <View style={{ width: 47, paddingTop: 27 }}><T size={14} weight="600" color="#B4B4BC" line={1.43} maxFontSizeMultiplier={1}>Last</T><T size={14} weight="600" line={1.5} maxFontSizeMultiplier={1}>Today</T></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginRight: -20 }} contentContainerStyle={{ gap: 6, paddingRight: 20, flexGrow: 1 }}>
          {e.sets.map((x, j) => {
            if (x.type !== 'warmup') order++;
            const was = matching(e, j);
            const head = x.type === 'warmup' ? 'Warm-up' : x.type === 'drop' ? 'Drop' : x.type === 'failure' ? 'Failure' : `Set ${order}`;
            const shown = j === i ? { ...x, weight, reps } : x;
            const color = x.doneAt ? C.black : C.white;
            return (
              <Tap key={x.id} onPress={() => { setLive(null); setPicked(j); }} accessibilityLabel={`${head}, ${short(shown)}${x.doneAt ? ', done' : ''}${was ? `, last time ${short(was)}` : ''}`} accessibilityState={{ selected: j === i }}
                style={{ ...st.set, borderColor: j === i && !resting ? C.white : 'transparent', backgroundColor: x.doneAt ? C.yellow : 'rgba(255,255,255,0.1)' }}>
                <T size={13} weight="600" color={color} maxFontSizeMultiplier={1}>{head}</T>
                <T size={14} weight="600" line={1.43} color={x.doneAt ? '#4A3E00' : '#B4B4BC'} maxFontSizeMultiplier={1}>{was ? short(was) : '–'}</T>
                <T size={15} weight="700" line={1.4} color={color} maxFontSizeMultiplier={1}>{short(shown)}</T>
              </Tap>
            );
          })}
        </ScrollView>
      </View>
      </ScrollView>
      <View style={st.rest}>
        {rest ? (
          <>
            <Ring size={28} width={4} share={rest.share} track={C.thumb} />
            <T weight="600">Rest</T><T size={24} weight="700" style={{ flex: 1 }}>{rest.text}</T>
            <Link label="Skip rest" onPress={skipRest} />
          </>
        ) : <T size={15} color={C.mute} style={{ flex: 1 }}>{hint}</T>}
        <Link label="Add set" onPress={() => { write((db) => addSet(db, e)); setPicked(null); setLive(null); }} />
      </View>
      <Big label={main.label} quiet={!!set.doneAt && !resting} onPress={main.go} />
    </View>
  );
}

/* The note, rest, weight steps and superset of this exercise. */
function Options({ e, list, setIndex, onSetRemoved }: { e: WorkoutExercise; list: WorkoutExercise[]; setIndex: number; onSetRemoved: () => void }) {
  const [note, setNote] = useState(e.note);
  const [sure, setSure] = useState(false);
  const foot = useFoot();
  const at = list.indexOf(e);
  const mate = partnerOf(list, e);
  const partner = mate ?? list[at + 1] ?? list[at - 1];
  const save = (to: Parameters<typeof setExerciseSetting>[2]) => write((db) => setExerciseSetting(db, e.exerciseId, to));
  return (
    <ScrollView style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: foot }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <T size={15} weight="600" color={C.mute} style={{ marginBottom: 6 }}>Note, shown every time you do this</T>
      <TextInput value={note} onChangeText={(v) => { setNote(v); save({ note: v }); }} accessibilityLabel="Note" placeholder="Seat height, grip, anything to remember" placeholderTextColor={C.dim} style={st.input} maxLength={200} returnKeyType="done" />
      <T size={19} weight="700" style={st.ask}>Rest between sets</T>
      <View style={{ flexDirection: 'row' }}>
        <Stepper label="Rest between sets" text={restText(e.restSeconds)} onLess={() => save({ rest: Math.max(0, e.restSeconds - 15) })} onMore={() => save({ rest: Math.min(900, e.restSeconds + 15) })} />
      </View>
      <T size={19} weight="700" style={st.ask}>Weight goes up in steps of</T>
      <Segmented options={LOAD[e.kind].steps.map((v): [number, string] => [v, `${v} kg`])} value={e.step} onChange={(step) => save({ step })} />
      {partner && (
        <>
          <T size={19} weight="700" style={st.ask}>Superset</T>
          <Big quiet label={mate ? `Stop the superset with ${mate.name.toLowerCase()}` : `Pair with ${partner.name.toLowerCase()}`} onPress={() => write((db) => pairExercises(db, e, mate ? null : partner))} />
        </>
      )}
      <View style={{ alignItems: 'center', marginTop: 18 }}>
        {e.sets.length > 1 && <Link danger label={`Remove set ${setIndex + 1} of ${e.sets.length}`} onPress={() => { write((db) => removeSet(db, e.sets[setIndex].id)); onSetRemoved(); }} />}
        <Link danger label={sure ? 'Tap again to remove the exercise' : 'Remove from this workout'} onPress={() => (sure ? write((db) => removeExercise(db, e)) : setSure(true))} />
      </View>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  scene: { flex: 1, minHeight: 60, marginHorizontal: -20 },
  best: { position: 'absolute', right: 20, top: 4, alignItems: 'flex-end' },
  load: { position: 'absolute', right: 20, bottom: 4, alignItems: 'flex-end' },
  /* without the drawing there is one line for both */
  bestSmall: { right: undefined, left: 20, top: undefined, bottom: 0, flexDirection: 'row', gap: 6 },
  loadSmall: { bottom: 0, flexDirection: 'row', gap: 6 },
  tip: { height: 38, alignItems: 'center', justifyContent: 'center' },
  set: { flexGrow: 1, minWidth: 70, height: 78, paddingHorizontal: 4, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  rest: { minHeight: 44, marginVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { height: 50, paddingHorizontal: 16, borderWidth: 1, borderColor: '#7C7C85', borderRadius: 16, backgroundColor: C.wash, color: C.white, fontSize: 17 },
  ask: { marginTop: 22, marginBottom: 10 },
});
