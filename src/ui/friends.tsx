/* The parts the friends screens share. */
import { type ReactNode, useState } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { type Line, type Week, rankAt } from '../data/board.ts';
import { RANK_COLORS } from '../data/body.ts';
import { connected } from '../data/friends.ts';
import { Bar, type Part, STEEL } from './Barbell';
import { Ring, T } from './kit';
import { C } from './theme';

const letterOf = (x: { name: string; mine?: boolean }) => ([...x.name][0] ?? (x.mine ? 'Y' : '?')).toUpperCase();

/* A letter in a ring that shows how far the person is inside their rank. */
export function Badge({ who, size }: { who: Pick<Line, 'name' | 'mine' | 'score'>; size: number }) {
  const width = size / 20;
  const rank = who.score === null ? 0 : rankAt(who.score);
  return (
    <Ring size={size} width={width} share={who.score === null ? 0 : who.score - rank} color={RANK_COLORS[rank]} track="#45454C">
      <View style={{ width: size - 4 * width, height: size - 4 * width, borderRadius: size, backgroundColor: who.mine ? C.yellow : C.raised, alignItems: 'center', justifyContent: 'center' }}>
        <T size={size * 0.42} weight="700" color={who.mine ? C.black : C.white} maxFontSizeMultiplier={1}>{letterOf(who)}</T>
      </View>
    </Ring>
  );
}

/* A round pin with a letter, above or below a rank ladder. `score` goes from 0 to 5. */
export function Pin({ who, score, up, size, stem, height }: { who: Pick<Line, 'name' | 'mine'>; score: number; up: boolean; size: number; stem: number; height: number }) {
  const color = who.mine ? C.yellow : C.white;
  return (
    <View style={{ position: 'absolute', left: `${(Math.min(4.95, score) / 5) * 100}%`, marginLeft: -size / 2, width: size, height, alignItems: 'center', justifyContent: up ? 'flex-start' : 'flex-end' }} pointerEvents="none">
      {!up && <View style={{ width: 2, height: stem, backgroundColor: color }} />}
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
        <T size={size * 0.5} weight="700" line={1.1} color={C.black} maxFontSizeMultiplier={1}>{letterOf(who)}</T>
      </View>
      {up && <View style={{ width: 2, height: stem, backgroundColor: color }} />}
    </View>
  );
}

export const RankBar = ({ height, top, wide = 0 }: { height: number; top: number; wide?: number }) => (
  <View style={{ position: 'absolute', left: -wide, right: -wide, top, height, flexDirection: 'row', gap: 3 }}>
    {RANK_COLORS.map((c) => <View key={c} style={{ flex: 1, borderRadius: height / 2, backgroundColor: c }} />)}
  </View>
);

/* One plate for each workout of the group, mine in yellow at the front. */
export function GroupBar({ total, mine, height }: { total: number; mine: number; height: number }) {
  const [width, setWidth] = useState(0);
  const step = Math.min(8.5, 200 / Math.max(1, total));
  const end = 51 + total * step;
  const list: Part[] = [
    { a: -60, b: 40, ry: 6, color: STEEL }, { a: 40, b: 50, ry: 18, color: STEEL },
    ...Array.from({ length: total }, (_, i): Part => ({ a: 51 + i * step, b: 50 + (i + 1) * step, ry: 54, color: i >= total - mine ? C.yellow : '#55555D', plate: true })),
    { a: end, b: end + 3, ry: 15, color: '#8E929A' }, { a: end + 3, b: 300, ry: 9, color: STEEL },
  ];
  return (
    <View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} aria-hidden>
      {width > 0 && <Bar list={list} view="-22 20 334 118" width={width} height={height} />}
    </View>
  );
}

/* A small bar with a plate for each planned workout, filled once it is done. */
export function WeekBar({ week, mine }: { week: Week; mine: boolean }) {
  const step = Math.min(14, 84 / week.plan);
  const color = mine ? C.yellow : '#D3D5DA';
  return (
    <Svg width={98} height={36} viewBox="0 0 98 36" fill="none">
      <Path d="M0 18H94" stroke="#8E8E96" strokeWidth={4} strokeLinecap="round" /><Path d="M4 11v14" stroke="#8E8E96" strokeWidth={5} strokeLinecap="round" />
      {Array.from({ length: week.plan }, (_, i) => {
        const on = i < week.done;
        return <Rect key={i} x={9 + i * step} y={2} width={step - 3} height={32} rx={Math.min(3.5, step / 4)} fill={on ? color : C.card} stroke={on ? color : '#6A6A72'} strokeWidth={1.5} />;
      })}
    </Svg>
  );
}

/* Said on every friends screen as long as the friends are made up. */
export const EXAMPLE = connected ? undefined : 'Example friends, nothing is sent';

export const Notice = ({ title, children }: { title: string; children: ReactNode }) => (
  <View style={{ marginTop: 12, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,212,38,0.45)', backgroundColor: 'rgba(255,212,38,0.08)' }}>
    <T size={15} weight="700" color={C.yellow}>{title}</T>
    <T size={15} color={C.soft} style={{ marginTop: 1 }}>{children}</T>
  </View>
);
