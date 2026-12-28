/* One lift over time. Slide a finger along it to read each workout. */
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { thousands } from '../data/logic.ts';
import { scale } from '../data/stats.ts';
import { T } from './kit';
import { C } from './theme';

const [TOP, BOTTOM, HEIGHT, RIGHT, EDGE] = [12, 168, 196, 46, 8];

type Props = { values: number[]; picked: number; onPick: (i: number) => void; from: string; to: string; label: string; valueText: string };

export function Chart({ values, picked, onPick, from, to, label, valueText }: Props) {
  const [width, setWidth] = useState(0);
  const { min, max, ticks } = scale(values);
  const plot = Math.max(1, width - RIGHT);
  const last = values.length - 1;
  const x = (i: number) => (last ? EDGE + (i * (plot - 2 * EDGE)) / last : plot / 2);
  const y = (v: number) => BOTTOM - ((v - min) / (max - min)) * (BOTTOM - TOP);
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');

  const move = (at: number) => {
    const i = last ? Math.max(0, Math.min(last, Math.round(((at - EDGE) / (plot - 2 * EDGE)) * last))) : 0;
    if (i !== picked) onPick(i);
  };
  /* Sideways reads the chart, up and down still scrolls the page. */
  const drag = Gesture.Pan().activeOffsetX([-6, 6]).failOffsetY([-12, 12]).onStart((g) => { scheduleOnRN(move, g.x); }).onUpdate((g) => { scheduleOnRN(move, g.x); });
  const tap = Gesture.Tap().onEnd((g) => { scheduleOnRN(move, g.x); });

  return (
    <GestureDetector gesture={Gesture.Race(drag, tap)}>
      <View style={{ height: HEIGHT, marginTop: 14 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: valueText }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onPick(Math.max(0, Math.min(last, picked + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}>
        {width > 0 && (
          <Svg width={width} height={HEIGHT} style={StyleSheet.absoluteFill}>
            {ticks.map((t) => <Line key={t} x1={0} x2={plot} y1={y(t)} y2={y(t)} stroke={C.line} strokeWidth={1} />)}
            {last > 0 && <Path d={`${line} L${x(last)} ${BOTTOM} L${x(0)} ${BOTTOM} Z`} fill={C.yellow} fillOpacity={0.12} />}
            <Line x1={x(picked)} x2={x(picked)} y1={0} y2={BOTTOM} stroke={C.dim} strokeWidth={1} />
            {last > 0 && <Path d={line} fill="none" stroke={C.yellow} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />}
            <Circle cx={x(picked)} cy={y(values[picked])} r={8} fill={C.yellow} stroke={C.card} strokeWidth={3} />
          </Svg>
        )}
        {ticks.map((t) => <T key={t} size={13} line={1.38} color={C.dim} maxFontSizeMultiplier={1} style={[st.tick, { top: y(t) - 9 }]}>{thousands(t)}</T>)}
        <T size={13} color={C.dim} maxFontSizeMultiplier={1} style={{ position: 'absolute', left: 0, bottom: 0 }}>{from}</T>
        {last > 0 && <T size={13} color={C.dim} maxFontSizeMultiplier={1} style={{ position: 'absolute', right: RIGHT - 4, bottom: 0 }}>{to}</T>}
      </View>
    </GestureDetector>
  );
}

export function Spark({ values, width = 58, color = C.yellow }: { values: number[]; width?: number; color?: string }) {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${(2 + (i * (width - 4)) / (values.length - 1)).toFixed(1)} ${(hi === lo ? 11 : 19 - ((v - lo) / (hi - lo)) * 16).toFixed(1)}`).join(' ');
  return <Svg width={width} height={22} fill="none"><Path d={d} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /></Svg>;
}

const st = StyleSheet.create({ tick: { position: 'absolute', right: 0 } });
