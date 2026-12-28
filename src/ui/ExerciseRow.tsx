/* One line of today's to-do list: tap the ring or swipe right to tick it, tap the rest to log its sets. */
import * as Haptics from 'expo-haptics';
import { useRef } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Path } from 'react-native-svg';
import { clock } from '../data/dates.ts';
import { doneSets, isDone, partnerOf } from '../data/logic.ts';
import { useQuery, write } from '../data/store.ts';
import type { WorkoutExercise } from '../data/types.ts';
import { toggleExercise, topSets } from '../data/workouts.ts';
import { Barbell } from './Barbell';
import { I, Icon, Ring, T, Tap } from './kit';
import { C, spring } from './theme';

function sparkline(h: number[]) {
  const lo = Math.min(...h);
  const hi = Math.max(...h);
  return h.map((v, i) => `${i ? 'L' : 'M'}${(2 + (i * 54) / (h.length - 1)).toFixed(1)} ${(hi === lo ? 11 : 19 - ((v - lo) / (hi - lo)) * 16).toFixed(1)}`).join(' ');
}

type Props = { e: WorkoutExercise; list: WorkoutExercise[]; startedAt: string; active: boolean; locked: boolean; onOpen: () => void };

export function ExerciseRow({ e, list, startedAt, active, locked, onOpen }: Props) {
  const done = isDone(e);
  const n = e.sets.filter((s) => s.doneAt).length;
  const next = e.sets.find((s) => !s.doneAt) ?? e.sets[e.sets.length - 1];
  const before = useQuery((db) => topSets(db, e.exerciseId, startedAt), [e.exerciseId, startedAt]);
  const today = doneSets(e.sets);
  const tops = today.length ? [...before, { weight: Math.max(...today.map((s) => s.weight)), reps: Math.max(...today.map((s) => s.reps)) }] : before;
  /* Without added weight the reps are what grows. */
  const byReps = e.kind === 'bodyweight' && tops.every((s) => !s.weight);
  const history = tops.map((s) => (byReps ? s.reps : s.weight));
  const gain = history.length > 1 ? Math.round((history[history.length - 1] - history[0]) * 100) / 100 : 0;
  const mate = partnerOf(list, e);
  const i = list.indexOf(e);
  const last = i === list.length - 1;
  const lastDone = e.sets.map((s) => s.doneAt).filter((t) => t !== null).sort().pop();

  const load = next && next.weight ? `${next.weight} kg` : e.kind === 'bodyweight' ? 'bodyweight' : '';
  const plan = !next ? 'No sets yet'
    : done ? (lastDone ? `Done at ${clock(lastDone)}` : 'Done')
      : n ? `Set ${n + 1} of ${e.sets.length}${load && `, ${load}`}`
        : `${mate ? 'Superset, ' : ''}${e.sets.length} × ${next.reps}${load && (next.weight ? ` at ${load}` : `, ${load}`)}`;

  const toggle = () => {
    if (!e.sets.length) return;
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    write((db) => toggleExercise(db, e));
  };

  /* Letting go of a swipe must not also count as a tap. */
  const swipedAt = useRef(0);
  const noteSwipe = () => { swipedAt.current = Date.now(); };
  const tap = (go: () => void) => () => { if (Date.now() - swipedAt.current > 250) go(); };

  const x = useSharedValue(0);
  const pan = Gesture.Pan().enabled(!locked).activeOffsetX(12).failOffsetX(-12).failOffsetY([-10, 10])
    .onUpdate((g) => { const d = Math.max(0, g.translationX); x.value = d > 130 ? 130 + ((d - 130) * 110) / (200 + 0.55 * (d - 130)) : d; })
    .onEnd((g) => {
      scheduleOnRN(noteSwipe);
      if (x.value + (g.velocityX / 1000) * 99 > 100) scheduleOnRN(toggle);
      x.value = withSpring(0, { ...spring(0.85, 0.35), velocity: g.velocityX });
    });
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: Math.max(0, x.value) }] }));
  const under = useAnimatedStyle(() => ({ opacity: x.value > 1 ? 1 : 0 }));

  return (
    <View style={{ overflow: 'hidden' }}>
      <Animated.View style={[st.under, under]}><T weight="700" color={C.black}>{done ? 'Undo' : 'Done'}</T></Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View style={[st.row, slide]}>
          <View style={st.line}>
            {mate && list.indexOf(mate) === i - 1 && <View style={[st.joint, { top: 0, bottom: '78%' }]} />}
            {mate && list.indexOf(mate) === i + 1 && <View style={[st.joint, { top: '78%', bottom: 0 }]} />}
            <Tap style={st.check} onPress={tap(toggle)} disabled={locked} scale={0.88} accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={`${e.name}, done`}>
              {done
                ? <View style={st.full}><Icon d={I.check} size={17} width={2.4} color={C.black} /></View>
                : <Ring size={30} width={n ? 4 : 2} share={n / Math.max(1, e.sets.length)} track={n ? C.thumb : '#7C7C85'} />}
            </Tap>
            <Pressable style={st.open} onPress={tap(onOpen)} accessibilityRole="button" accessibilityLabel={`${e.name}, ${plan}`}>
              <View style={{ flex: 1 }}>
                <T weight="600" line={1.25} color={done ? C.mute : C.white}>{e.name}</T>
                <T size={15} color={C.dim}>{plan}</T>
              </View>
              {history.length > 1 && (
                <View style={{ alignItems: 'flex-end' }}>
                  <Svg width={58} height={22} viewBox="0 0 58 22" fill="none"><Path d={sparkline(history)} stroke={done || active ? C.yellow : '#8E8E96'} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /></Svg>
                  {gain !== 0 && <T size={13} weight="600" color={C.mute}>{gain > 0 ? '+' : '−'}{Math.abs(gain)} {byReps ? (Math.abs(gain) === 1 ? 'rep' : 'reps') : 'kg'}</T>}
                </View>
              )}
            </Pressable>
          </View>
          {active && next && (
            <View style={st.now}>
              <Barbell kind={e.kind} weight={next.weight} width={172} height={90} />
              <Tap style={st.cta} onPress={tap(onOpen)}><T weight="700" color={C.black}>{n ? 'Continue' : 'Start'}</T></Tap>
            </View>
          )}
          {!last && <View style={st.rule} />}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const st = StyleSheet.create({
  under: { ...StyleSheet.absoluteFill, backgroundColor: C.yellow, justifyContent: 'center', paddingLeft: 24 },
  row: { backgroundColor: C.card, paddingLeft: 8, paddingRight: 16 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 68 },
  joint: { position: 'absolute', left: 21, width: 2, backgroundColor: C.yellow },
  check: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  full: { width: 30, height: 30, borderRadius: 15, backgroundColor: C.yellow, alignItems: 'center', justifyContent: 'center' },
  open: { flex: 1, minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  now: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginLeft: 8, paddingBottom: 14 },
  cta: { minHeight: 50, paddingHorizontal: 22, borderRadius: 25, backgroundColor: C.yellow, justifyContent: 'center' },
  rule: { height: StyleSheet.hairlineWidth * 2, backgroundColor: C.line, marginLeft: 50, marginRight: -16 },
});
