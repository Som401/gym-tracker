import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useRest } from '../data/rest.ts';
import { sampling, useQuery, useStore } from '../data/store.ts';
import { openWorkout } from '../data/workouts.ts';
import { isDone } from '../data/logic.ts';
import { Ring, T, Tap } from './kit';
import { C, spring } from './theme';

const TABS = [
  { name: 'Today', path: '/' as const, icon: 'M4 7l2 2 3.500-4M4 17.500l2 2 3.500-4M14 7.500h8M14 18h8' },
  { name: 'Routines', path: '/routines' as const, icon: 'M7.500 7v12M18.500 7v12M3.500 10v6M22.500 10v6M7.500 13h11' },
  { name: 'Progress', path: '/progress' as const, icon: 'M4 19l6-6 4 3.500L22 7M16.500 7H22v5.500' },
  { name: 'Friends', path: '/friends' as const, icon: 'M9.500 12.500a3.750 3.750 0 1 0 0-7.500 3.750 3.750 0 0 0 0 7.500zM2.500 21c.8-3.500 3.600-5.200 7-5.200s6.200 1.700 7 5.200M17.500 5.300a3.750 3.750 0 0 1 0 6.900M19.500 16.200c2.100.7 3.500 2.300 4 4.800' },
  { name: 'Profile', path: '/profile' as const, icon: 'M13 13a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9zM4.500 22c1-4 4.500-6 8.500-6s7.500 2 8.500 6' },
];

export function TabBar({ index }: { index: number }) {
  const { bottom } = useSafeAreaInsets();
  const width = Math.min(useWindowDimensions().width - 32, 480);
  const sample = useStore(sampling);
  const x = useSharedValue(index);
  useEffect(() => { x.value = withSpring(index, spring(1, 0.35)); }, [index, x]);
  const cell = (width - 10) / TABS.length;
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * cell }] }));
  return (
    <View style={[st.wrap, { paddingBottom: Math.max(bottom, 16) }]} pointerEvents="box-none">
      <LinearGradient colors={['rgba(10,10,12,0)', 'rgba(10,10,12,0.92)']} locations={[0, 0.75]} style={StyleSheet.absoluteFill} pointerEvents="none" />
      <View style={[st.pills, sample && { width }]} pointerEvents="box-none">
        {sample && (
          <Tap style={st.sample} onPress={() => router.push('/sample')} accessibilityLabel="Sample data is on, open its options">
            <T size={15} weight="700" color={C.yellow} maxFontSizeMultiplier={1.1}>Sample data</T>
          </Tap>
        )}
        <RestPill />
      </View>
      <View style={[st.bar, { width }]} accessibilityRole="tablist">
        <BlurView intensity={50} tint="dark" style={[StyleSheet.absoluteFill, { borderRadius: 32, overflow: 'hidden' }]} />
        <Animated.View style={[st.thumb, { width: cell }, thumb]} />
        {TABS.map((t, i) => {
          const color = i === index ? C.yellow : C.soft;
          return (
            <Pressable key={t.name} style={st.tab} onPress={() => router.navigate(t.path)} accessibilityRole="tab" accessibilityState={{ selected: i === index }} accessibilityLabel={t.name}>
              <Svg width={24} height={24} viewBox="0 0 26 26" fill="none"><Path d={t.icon} stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" /></Svg>
              <T size={13} weight="600" color={color} maxFontSizeMultiplier={1.1}>{t.name}</T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/* The running rest timer. Tapping it opens the exercise you are on. */
function RestPill() {
  const rest = useRest();
  const next = useQuery((db) => {
    const list = openWorkout(db)?.exercises ?? [];
    return (list.find((e) => !isDone(e) && e.sets.some((s) => s.doneAt)) ?? list.find((e) => !isDone(e)))?.id;
  }, []);
  if (!rest) return null;
  return (
    <Animated.View entering={FadeInDown.springify().damping(30).stiffness(320)} exiting={FadeOutDown.duration(150)}>
      <Tap style={st.pill} disabled={!next} onPress={() => next && router.push(`/log/${next}`)} accessibilityLabel={`Rest, ${rest.text} left`}>
        <Ring size={28} width={4} share={rest.share} track="#6A6A72" />
        <T weight="600" style={{ flex: 1 }}>Rest</T>
        <T size={20} weight="700">{rest.text}</T>
      </Tap>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 30, alignItems: 'center', gap: 10 },
  bar: { flexDirection: 'row', padding: 4, borderRadius: 33, borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', backgroundColor: 'rgba(48,48,54,0.62)', overflow: 'hidden' },
  thumb: { position: 'absolute', left: 4, top: 4, bottom: 4, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.13)' },
  tab: { flex: 1, height: 56, alignItems: 'center', justifyContent: 'center', gap: 1 },
  /* The sample mark sits on the left, clear of the buttons on the right of the lists. */
  pills: { flexDirection: 'row', justifyContent: 'space-between' },
  sample: { height: 50, borderRadius: 25, paddingHorizontal: 16, justifyContent: 'center', backgroundColor: '#3A3A40', borderWidth: 1, borderColor: 'rgba(255,212,38,0.55)' },
  pill: { width: 190, height: 50, borderRadius: 25, paddingLeft: 12, paddingRight: 18, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#3A3A40', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)' },
});
