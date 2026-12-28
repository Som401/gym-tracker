/* A ruler to drag or flick, with a button on each side. It follows the finger, keeps its speed, and stops on a mark. */
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, useAnimatedReaction, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Path } from 'react-native-svg';
import { I, Round, T } from './kit';
import { C, spring } from './theme';

type Props = {
  value: number; min: number; step: number; count: number; gap: number; every: number;
  unit: string; label: string; /* last time's value, marked with a dot */ ghost?: number | null;
  /* changes when another set or exercise is shown: the ruler jumps instead of rolling */ subject: string;
  onChange: (v: number) => void; onSettle: (v: number) => void;
};

const PIECE = 60;

const Ruler = memo(function Ruler({ min, step, count, gap, every }: Pick<Props, 'min' | 'step' | 'count' | 'gap' | 'every'>) {
  /* In pieces, because one drawing of 500 marks is wider than a phone can draw. */
  const pieces: { minor: string; major: string }[] = [];
  const marks: { x: number; text: string }[] = [];
  const first = Math.round(min / step);
  for (let i = 0; i < count; i++) {
    if (i % PIECE === 0) pieces.push({ minor: '', major: '' });
    const piece = pieces[pieces.length - 1];
    const at = (i % PIECE) * gap + 1;
    const x = i * gap + 1;
    if ((first + i) % every === 0) { piece.major += `M${at} 8V22`; marks.push({ x, text: String(Math.round((min + i * step) * 100) / 100) }); } else piece.minor += `M${at} 12V22`;
  }
  return (
    <>
      {pieces.map(({ minor, major }, k) => (
      <Svg key={k} width={PIECE * gap + 2} height={24} style={{ position: 'absolute', left: k * PIECE * gap - 1, top: 0 }}>
        <Path d={minor} stroke="#77777F" strokeWidth={1.5} strokeLinecap="round" />
        <Path d={major} stroke="#D6D6DC" strokeWidth={1.5} strokeLinecap="round" />
      </Svg>
      ))}
      {marks.map((m) => <T key={m.x} size={13} weight="600" color={C.mute} maxFontSizeMultiplier={1} style={{ position: 'absolute', left: m.x - 21, top: 26, width: 40, textAlign: 'center' }}>{m.text}</T>)}
    </>
  );
});

const buzz = () => { if (Platform.OS !== 'web') Haptics.selectionAsync(); };

export function Dial({ value, min, step, count, gap, every, unit, label, ghost, subject, onChange, onSettle }: Props) {
  const at = (v: number) => (v - min) / step;
  const valueAt = (i: number) => Math.round((min + i * step) * 100) / 100;
  const max = count - 1;
  const [width, setWidth] = useState(0);
  const pos = useSharedValue(at(value));
  const start = useSharedValue(0);
  const busy = useSharedValue(false);

  const emit = (i: number) => { buzz(); onChange(valueAt(i)); };
  /* The shown value is sent too, in case the ruler was stopped halfway to a value set with a button. */
  const settle = (i: number) => { onChange(valueAt(i)); onSettle(valueAt(i)); };

  useEffect(() => { cancelAnimation(pos); busy.value = false; pos.value = at(value); }, [subject, min, step, count]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!busy.value) pos.value = withSpring(at(value), spring(1, 0.3)); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  useAnimatedReaction(
    () => Math.max(0, Math.min(max, Math.round(pos.value))),
    (i, before) => { if (busy.value && before !== null && i !== before) scheduleOnRN(emit, i); },
    [max, min, step, onChange],
  );

  const pan = useMemo(() => {
    const land = (velocity: number) => {
      'worklet';
      const to = Math.max(0, Math.min(max, Math.round(pos.value + ((velocity / 1000) * 0.99) / 0.01)));
      pos.value = withSpring(to, { ...spring(1, 0.4), velocity }, (finished) => {
        if (finished) { busy.value = false; scheduleOnRN(settle, to); }
      });
    };
    return Gesture.Pan().activeOffsetX([-5, 5]).failOffsetY([-14, 14])
      .onBegin(() => { cancelAnimation(pos); start.value = pos.value; })
      .onStart(() => { busy.value = true; })
      .onUpdate((e) => {
        const x = start.value - e.translationX / gap;
        const pull = (over: number) => (over * 12 * 0.55) / (12 + 0.55 * over);
        pos.value = x < 0 ? -pull(-x) : x > max ? max + pull(x - max) : x;
      })
      .onEnd((e) => land(-e.velocityX / gap))
      /* A tap that only stopped the ruler: let it rest on the nearest mark. */
      .onFinalize((_, ok) => { if (!ok) land(0); });
  }, [max, gap, min, step, onChange, onSettle]); // eslint-disable-line react-hooks/exhaustive-deps

  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: -pos.value * gap }] }));
  const nudge = (by: number) => {
    const i = Math.max(0, Math.min(max, by > 0 ? Math.floor(at(value) + 0.001) + 1 : Math.ceil(at(value) - 0.001) - 1));
    cancelAnimation(pos);
    busy.value = false;
    buzz();
    onChange(valueAt(i));
    onSettle(valueAt(i));
  };

  return (
    <View accessible={false}>
      <View style={st.row}>
        <Round icon={I.minus} label={`Less, ${label}`} onPress={() => nudge(-1)} />
        <View style={st.value} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: `${value} ${unit}` }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === 'increment' ? 1 : -1)}>
          <T size={52} weight="700" line={1.08} testID={`${label} value`}>{value}</T><T size={19} weight="600" color="#B4B4BC">{unit}</T>
        </View>
        <Round icon={I.plus} label={`More, ${label}`} onPress={() => nudge(1)} />
      </View>
      <GestureDetector gesture={pan}>
        <View style={st.track} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} testID={`${label} ruler`} collapsable={false}>
          <Animated.View style={[{ position: 'absolute', left: width / 2, top: 0 }, slide]}>
            <Ruler min={min} step={step} count={count} gap={gap} every={every} />
            {ghost != null && <View style={[st.ghost, { left: at(ghost) * gap - 3.5 }]} />}
          </Animated.View>
          <View pointerEvents="none" style={[st.needle, { left: width / 2 - 1.5 }]} />
          <LinearGradient pointerEvents="none" colors={[C.sheet, 'rgba(33,33,37,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[st.fade, { left: 0 }]} />
          <LinearGradient pointerEvents="none" colors={['rgba(33,33,37,0)', C.sheet]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[st.fade, { right: 0 }]} />
        </View>
      </GestureDetector>
    </View>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  value: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  track: { height: 46, marginTop: 2, marginHorizontal: -20, overflow: 'hidden' },
  needle: { position: 'absolute', top: 4, width: 3, height: 22, borderRadius: 2, backgroundColor: C.yellow },
  ghost: { position: 'absolute', top: 0, width: 7, height: 7, borderRadius: 4, backgroundColor: C.white },
  fade: { position: 'absolute', top: 0, bottom: 0, width: '26%' },
});
