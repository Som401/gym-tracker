/* The body, front and back, with a colour per muscle. Tap a muscle to read about it. */
import { memo } from 'react';
import { Platform, View } from 'react-native';
import Svg, { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { MUSCLE_NAMES } from '../data/logic.ts';
import type { Muscle } from '../data/types.ts';
import { FIGURE } from './figurePaths.ts';

const ALIAS: Record<string, Muscle> = { obliques: 'abs', tibialis: 'calves' };
const muscleOf = (part: string): Muscle | null => ALIAS[part] ?? (part in MUSCLE_NAMES ? (part as Muscle) : null);

/* Browsers warn about the touch handlers that onPress adds to a shape, so they get a plain click. react-native-svg only keeps it when onPress is null. */
const press = (go: () => void) => (Platform.OS === 'web' ? ({ onPress: null, onClick: go } as object) : { onPress: go });

type Props = { side: 'front' | 'back'; colors: Partial<Record<Muscle, string>>; picked: Muscle; onPick: (m: Muscle) => void; label: string; width: number };

export const Figure = memo(function Figure({ side, colors, picked, onPick, label, width }: Props) {
  /* The picked muscle comes last, so its white edge is not covered. */
  const parts = [...FIGURE[side]].sort((a, b) => Number(muscleOf(a[0]) === picked) - Number(muscleOf(b[0]) === picked));
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label}>
    <Svg width={width} height={(width * 1258) / 634} viewBox={`${side === 'front' ? 48 : 766} 88 634 1258`}>
      <Defs>
        <LinearGradient id={`muscle-${side}`} x1="0" y1="0" x2="0.35" y2="1">
          <Stop offset="0" stopColor="#FFF" stopOpacity={0.3} /><Stop offset="0.45" stopColor="#FFF" stopOpacity={0} /><Stop offset="1" stopColor="#000" stopOpacity={0.38} />
        </LinearGradient>
      </Defs>
      {parts.map(([part, d]) => {
        const m = muscleOf(part);
        const pick = m ? press(() => onPick(m)) : undefined;
        return (
          <G key={part} {...pick}>
            <Path d={d} fill={m ? colors[m] ?? '#3E3E45' : part === 'hair' ? '#5A5A63' : '#2E2E34'} stroke={m && m === picked ? '#FFF' : 'none'} strokeWidth={7} strokeLinejoin="round" />
            <Path d={d} fill={`url(#muscle-${side})`} />
          </G>
        );
      })}
    </Svg>
    </View>
  );
});
