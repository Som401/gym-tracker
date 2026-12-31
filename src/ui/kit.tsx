/* The small parts every screen is made of. */
import { type ReactNode, useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, type PressableProps, StyleSheet, Text, type TextProps, type TextStyle, View, type ViewStyle } from 'react-native';
import Animated, { FadeIn, SlideInDown, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';
import { C, spring } from './theme';

type TProps = TextProps & { size?: number; weight?: TextStyle['fontWeight']; color?: string; tight?: number; line?: number };

/* Text. Big sizes get tighter spacing, as San Francisco does. Numbers keep one width so they don't jump. */
export function T({ size = 17, weight = '400', color = C.white, tight, line, style, ...rest }: TProps) {
  const spacing = (tight ?? (size >= 34 ? -0.028 : size >= 26 ? -0.022 : size >= 19 ? -0.015 : weight === '400' ? 0 : -0.008)) * size;
  return (
    <Text
      maxFontSizeMultiplier={size > 24 ? 1.1 : 1.25}
      style={[{ fontSize: size, fontWeight: weight, color, letterSpacing: spacing, lineHeight: Math.round(size * (line ?? (size >= 26 ? 1.14 : 1.3))), fontVariant: ['tabular-nums'] }, style]}
      {...rest}
    />
  );
}

const APressable = Animated.createAnimatedComponent(Pressable);

/* A button that answers the moment the finger lands. */
export function Tap({ style, children, scale = 0.97, ...rest }: Omit<PressableProps, 'style' | 'children'> & { style?: ViewStyle | ViewStyle[]; children?: ReactNode; scale?: number }) {
  const down = useSharedValue(0);
  const move = useAnimatedStyle(() => ({ transform: [{ scale: 1 - (1 - scale) * down.value }] }));
  return (
    <APressable
      accessibilityRole="button"
      {...rest}
      onPressIn={(e) => { down.value = withTiming(1, { duration: 80 }); rest.onPressIn?.(e); }}
      onPressOut={(e) => { down.value = withSpring(0, spring(1, 0.3)); rest.onPressOut?.(e); }}
      style={[style as ViewStyle, move]}
    >
      {children}
    </APressable>
  );
}

export function Big({ label, onPress, quiet, disabled, style }: { label: string; onPress: () => void; quiet?: boolean; disabled?: boolean; style?: ViewStyle }) {
  const off = quiet || disabled;
  return (
    <Tap onPress={onPress} disabled={disabled} accessibilityState={{ disabled: !!disabled }} style={{ ...s.big, backgroundColor: off ? 'rgba(255,255,255,0.16)' : C.yellow, ...style }}>
      <T size={19} weight="700" color={off ? C.white : C.black} numberOfLines={1} style={disabled && { color: C.dim }}>{label}</T>
    </Tap>
  );
}

export function Link({ label, onPress, size = 17, danger }: { label: string; onPress: () => void; size?: number; danger?: boolean }) {
  return (
    <Tap onPress={onPress} style={s.link} hitSlop={6}>
      <T size={size} weight="600" color={danger ? C.below : C.yellow}>{label}</T>
    </Tap>
  );
}

export function Icon({ d, size = 16, color = C.white, width = 2.25, box = 14 }: { d: string; size?: number; color?: string; width?: number; box?: number }) {
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${box} ${box}`} fill="none">
      <Path d={d} stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
export const I = {
  close: 'M2 2l10 10M12 2L2 12', plus: 'M2 7h10M7 2v10', minus: 'M2 7h10', chevron: 'M5 2l5 5-5 5', check: 'M2.5 7.5l3 3L11.5 4',
  up: 'M7 12.5V2M2.5 6.5L7 2l4.5 4.5', same: 'M2.5 5h9M2.5 9h9', down: 'M7 1.5V12M2.5 7.5L7 12l4.5-4.5', dash: 'M3 7h8',
  cup: 'M4 1.5h6v4a3 3 0 0 1-6 0zM4 2.5H1.800c0 2.200.8 3.300 2.400 3.500M10 2.500h2.200c0 2.200-.8 3.300-2.400 3.500M7 8.500v2.500M4.500 12.500h5M5.500 11h3',
  share: 'M7 9V1.5M4 4.5l3-3 3 3M2.5 7v5.5h9V7',
  pencil: 'M2 12l.7-2.8 6.6-6.6a1.3 1.3 0 0 1 1.9 0l.2.2a1.3 1.3 0 0 1 0 1.900L4.800 11.300z',
};

export function Round({ icon, label, onPress, size = 48, on }: { icon: string; label: string; onPress: () => void; size?: number; on?: boolean }) {
  return (
    <Tap onPress={onPress} accessibilityLabel={label} hitSlop={size < 44 ? (44 - size) / 2 : 0} scale={0.92}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: on ? C.yellow : C.fill, alignItems: 'center', justifyContent: 'center' }}>
      <Icon d={icon} size={size > 40 ? 17 : 14} color={on ? C.black : C.white} />
    </Tap>
  );
}

/* Minus, value, plus */
export function Stepper({ text, label, onLess, onMore }: { text: string; label: string; onLess: () => void; onMore: () => void }) {
  return (
    <View style={s.stepper} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'increment' ? onMore() : onLess())}>
      <Tap onPress={onLess} style={s.stepBtn} testID={`${label} less`} scale={0.9}><Icon d={I.minus} size={14} /></Tap>
      <T weight="600">{text}</T>
      <Tap onPress={onMore} style={s.stepBtn} testID={`${label} more`} scale={0.9}><Icon d={I.plus} size={14} /></Tap>
    </View>
  );
}

export function Segmented<K extends string | number>({ options, value, onChange, solid }: { options: [K, string][]; value: K; onChange: (k: K) => void; /* on the page itself, not on a card */ solid?: boolean }) {
  const [w, setW] = useState(0);
  const i = Math.max(0, options.findIndex(([k]) => k === value));
  const x = useSharedValue(i);
  useEffect(() => { x.value = withSpring(i, spring(1, 0.32)); }, [i, x]);
  const cell = (w - 4) / options.length;
  const thumb = useAnimatedStyle(() => ({ width: cell, transform: [{ translateX: x.value * cell }] }));
  return (
    <View style={[s.seg, solid && { backgroundColor: C.card }]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && options.some(([k]) => k === value) && <Animated.View style={[s.thumb, thumb]} />}
      {options.map(([k, name]) => (
        <Pressable key={k} style={s.segBtn} onPress={() => onChange(k)} accessibilityRole="button" accessibilityState={{ selected: k === value }}>
          <T size={15} weight="600" numberOfLines={1}>{name}</T>
        </Pressable>
      ))}
    </View>
  );
}

export function Chip({ label, on, onPress, bare }: { label: string; on: boolean; onPress: () => void; bare?: boolean }) {
  return (
    <Tap onPress={onPress} accessibilityState={{ selected: on }} style={{ ...s.chip, backgroundColor: on ? C.white : bare ? 'transparent' : C.fill }}>
      <T size={15} weight="600" color={on ? C.black : C.white}>{label}</T>
    </Tap>
  );
}

export function Ring({ share, size, width, track = C.track, color = C.yellow, children }: { share: number; size: number; width: number; track?: string; color?: string; children?: ReactNode }) {
  const r = (size - width) / 2;
  const c = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={width} fill="none" />
        {share > 0 && (
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={width} fill="none" strokeLinecap="round"
            strokeDasharray={`${Math.min(1, share) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        )}
      </Svg>
      {children}
    </View>
  );
}

/* A gym plate seen from the front, with a number on it. */
export function Plate({ color, size, children }: { color: string; size: number; children: ReactNode }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <LinearGradient colors={['rgba(255,255,255,0.22)', 'rgba(255,255,255,0)', 'rgba(0,0,0,0.38)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={{ position: 'absolute', left: 5, right: 5, top: 5, bottom: 5, borderRadius: size / 2, borderWidth: 2, borderColor: 'rgba(0,0,0,0.28)' }} />
      {children}
    </View>
  );
}

/* The big ring on the Today screen: a black plate whose rim fills up. */
export function PlateRing({ share, children }: { share: number; children: ReactNode }) {
  const c = 2 * Math.PI * 59;
  return (
    <View style={{ width: 132, height: 132, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={132} height={132} style={StyleSheet.absoluteFill}>
        <Defs><SvgGradient id="iron" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#4A4A50" /><Stop offset="0.5" stopColor="#29292D" /><Stop offset="1" stopColor="#19191C" /></SvgGradient></Defs>
        <Circle cx={66} cy={66} r={66} fill="#000" />
        <Circle cx={66} cy={66} r={59} stroke={C.track} strokeWidth={12} fill="none" />
        {share > 0 && <Circle cx={66} cy={66} r={59} stroke={C.yellow} strokeWidth={12} fill="none" strokeLinecap="round" strokeDasharray={`${Math.min(1, share) * c} ${c}`} transform="rotate(-90 66 66)" />}
        <Circle cx={66} cy={66} r={50} fill="url(#iron)" />
        <Circle cx={66} cy={66} r={43} stroke="#000" strokeOpacity={0.45} strokeWidth={1.5} fill="none" />
        <Circle cx={66} cy={66} r={41.5} stroke="#FFF" strokeOpacity={0.1} strokeWidth={1} fill="none" />
        <Circle cx={66} cy={66} r={31} fill="#111113" stroke="#8E8E96" strokeWidth={2} />
      </Svg>
      {children}
    </View>
  );
}

/* A sheet. iPhones draw the card themselves; Android fills the screen; the browser gets the same card as on an iPhone. */
export function Sheet({ title, sub, dot, note, right, onClose, children, back }: { title: string; sub?: string; /* a white dot, the mark for "last time" on the dials */ dot?: boolean; note?: string; right?: ReactNode; onClose: () => void; children: ReactNode; back?: boolean }) {
  const { top } = useSafeAreaInsets();
  const body = (
    <>
      <View style={s.grab} />
      <View style={s.head}>
        <View style={{ flex: 1 }}>
          <T size={28} weight="700" accessibilityRole="header">{title}</T>
          {!!sub && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 2 }}>
              {dot && <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: C.white }} />}
              <T size={15} color={C.mute} style={{ flexShrink: 1 }}>{sub}</T>
            </View>
          )}
          {!!note && <T size={15} weight="600" color={C.yellow} numberOfLines={1} style={{ marginTop: 2 }}>{note}</T>}
        </View>
        {right}
        <Round icon={back ? 'M9 2L4 7l5 5' : I.close} label={back ? 'Back' : 'Close'} size={32} onPress={onClose} />
      </View>
      {children}
    </>
  );
  if (Platform.OS !== 'web') return <View style={[s.sheet, { paddingTop: Platform.OS === 'ios' ? 0 : top }]}>{body}</View>;
  return (
    <View style={{ flex: 1, paddingTop: Math.max(top + 15, 24) }}>
      <Animated.View entering={FadeIn.duration(200)} style={StyleSheet.absoluteFill}><Pressable aria-label="Close" onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.72)' }} /></Animated.View>
      <Animated.View entering={SlideInDown.duration(320)} style={[s.sheet, s.webSheet]}>{body}</Animated.View>
    </View>
  );
}

/* Lifts what is inside above the keyboard. Sheets reach the bottom of the screen, so the keyboard's height is the room needed. */
export function AboveKeyboard({ children }: { children: ReactNode }) {
  const [keys, setKeys] = useState(0);
  const [height, setHeight] = useState({ full: 0, now: 0 });
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const up = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => { if (ios) Keyboard.scheduleLayoutAnimation(e); setKeys(e.endCoordinates.height); });
    const down = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', (e) => { if (ios) Keyboard.scheduleLayoutAnimation(e); setKeys(0); });
    return () => { up.remove(); down.remove(); };
  }, []);
  /* Some Android phones shrink the screen themselves; then only the difference is added. */
  const room = keys ? Math.max(0, keys - (height.full - height.now)) : 0;
  return (
    <View style={{ flex: 1, paddingBottom: room }} onLayout={(e) => { const now = e.nativeEvent.layout.height; setHeight((h) => ({ full: Math.max(h.full, now), now })); }}>
      {children}
    </View>
  );
}

/* Room at the bottom of a sheet, above the home bar. */
export const useFoot = () => Math.max(useSafeAreaInsets().bottom, 16) + 6;

export const H2 = ({ children }: { children: ReactNode }) => (
  <T size={21} weight="700" accessibilityRole="header" style={{ marginTop: 22, marginBottom: 8, marginHorizontal: 4 }}>{children}</T>
);

export const s = StyleSheet.create({
  big: { minHeight: 58, borderRadius: 29, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  link: { minHeight: 44, paddingHorizontal: 4, justifyContent: 'center' },
  stepper: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.1)' },
  stepBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  seg: { flexDirection: 'row', padding: 2, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.09)' },
  segBtn: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  thumb: { position: 'absolute', left: 2, top: 2, bottom: 2, borderRadius: 12, backgroundColor: C.thumb },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, justifyContent: 'center' },
  sheet: { flex: 1, backgroundColor: C.sheet, paddingHorizontal: 20 },
  webSheet: { borderTopLeftRadius: 38, borderTopRightRadius: 38, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.22)', overflow: 'hidden' },
  grab: { width: 38, height: 5, borderRadius: 3, backgroundColor: '#85858D', alignSelf: 'center', marginTop: 8, marginBottom: 12 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingBottom: 10 },
  card: { borderRadius: 26, backgroundColor: C.card, overflow: 'hidden' },
});
