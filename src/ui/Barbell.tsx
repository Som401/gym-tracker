/* The weight on the bar, drawn with the real plates and their gym colours. */
import { memo, useId } from 'react';
import Svg, { Defs, Ellipse, G, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { plates } from '../data/logic.ts';
import type { LoadKind } from '../data/types.ts';

export type Part = { a: number; b: number; ry: number; color: string; label?: string; plate?: boolean };
export const STEEL = '#B9BDC4';
const RUBBER = '#4A4A51';
const PLATE: Record<number, [color: string, radius: number, thickness: number]> = {
  25: ['#D8322B', 72, 26], 20: ['#2463EB', 72, 22], 15: ['#F2B50A', 66, 19], 10: ['#23A455', 58, 16], 5: ['#E9E9EC', 45, 12], 2.5: [RUBBER, 38, 10], 1.25: ['#7D818B', 31, 9],
};

/* Parts from left to right. Each is a round bar or plate lying on its side, from x = a to x = b. */
function parts(kind: LoadKind, w: number): Part[] {
  const bar = (a: number, b: number, ry: number, color = STEEL): Part => ({ a, b, ry, color });
  const plate = (a: number, b: number, ry: number, color: string, label = ''): Part => ({ a, b, ry, color, label, plate: true });
  if (kind === 'dumbbell') {
    const r = Math.min(64, 36 + w * 0.6);
    return [bar(34, 62, r - 7, RUBBER), plate(64, 88, r, RUBBER), bar(88, 172, 9), bar(172, 196, r, RUBBER), plate(198, 226, r - 7, RUBBER, String(w))];
  }
  if (kind === 'stack') {
    const n = Math.min(5, 1 + Math.floor(w / 25));
    return [bar(-60, 78, 5), ...Array.from({ length: n }, (_, i) => plate(80 + i * 26, 102 + i * 26, 62, RUBBER, i === n - 1 ? String(w) : '')), bar(80 + n * 26, 262, 9)];
  }
  if (kind === 'bodyweight') return w ? [bar(-60, 120, 7), plate(121, 147, 56, RUBBER, String(w)), bar(148, 262, 7)] : [bar(-60, 262, 7)];
  const out = [bar(-60, 88, 6), bar(88, 98, 18)];
  let x = 99;
  for (const kg of plates(kind, w).list) {
    const [color, radius, thickness] = PLATE[kg];
    out.push(plate(x, x + thickness, radius, color, kg >= 5 ? String(kg) : ''));
    x += thickness + 1;
  }
  return [...out, bar(x, x + 3, 15, '#8E929A'), bar(x + 3, Math.max(252, x + 50), 9)];
}

const rightEnd = (list: Part[]) => Math.max(...list.filter((p) => p.plate || p.ry > 12).map((p) => p.b));

export const Barbell = memo(function Barbell({ kind, weight, width, height }: { kind: LoadKind; weight: number; width: number | `${number}%`; height: number | `${number}%` }) {
  const list = parts(kind, weight);
  /* A very heavy bar gets a wider view, so every plate stays on screen. */
  const view = Math.max(312, rightEnd(list) + 72);
  return <Bar list={list} view={`-22 2 ${view} 156`} width={width} height={height} />;
});

/* Draws parts lying on their side, from left to right. */
export function Bar({ list, view, width, height }: { list: Part[]; view: string; width: number | `${number}%`; height: number | `${number}%` }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg width={width} height={height} viewBox={view} preserveAspectRatio="xMinYMid meet">
      <Defs>
        <LinearGradient id={`shade${uid}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#000" stopOpacity={0.25} /><Stop offset="0.16" stopColor="#FFF" stopOpacity={0.5} />
          <Stop offset="0.42" stopColor="#FFF" stopOpacity={0} /><Stop offset="1" stopColor="#000" stopOpacity={0.72} />
        </LinearGradient>
        <LinearGradient id={`face${uid}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FFF" stopOpacity={0.22} /><Stop offset="0.5" stopColor="#FFF" stopOpacity={0} /><Stop offset="1" stopColor="#000" stopOpacity={0.38} />
        </LinearGradient>
      </Defs>
      {list.map((p, i) => {
        const rx = p.ry * 0.34;
        const side = `M${p.b} ${80 - p.ry}L${p.a} ${80 - p.ry}A${rx} ${p.ry} 0 0 0 ${p.a} ${80 + p.ry}L${p.b} ${80 + p.ry}Z`;
        /* The label goes near the rim when a smaller plate sits in front, and away when that plate would cover it. */
        const front = list[i + 1]?.plate ? list[i + 1].ry : 0;
        const rim = front ? 0.74 : 0.58;
        const light = p.color === '#F2B50A' || p.color === '#E9E9EC';
        return (
          <G key={i}>
            <Path d={side} fill={p.color} /><Path d={side} fill={`url(#shade${uid})`} />
            <Ellipse cx={p.b} cy={80} rx={rx} ry={p.ry} fill={p.color} /><Ellipse cx={p.b} cy={80} rx={rx} ry={p.ry} fill={`url(#face${uid})`} />
            {p.plate && <Ellipse cx={p.b} cy={80} rx={rx * 0.8} ry={p.ry * 0.8} fill="none" stroke="#000" strokeOpacity={0.28} strokeWidth={2} />}
            {!!p.label && p.ry * rim >= front && <SvgText transform={`translate(${p.b} ${80 - p.ry * rim}) scale(0.6 1)`} textAnchor="middle" fontSize={14} fontWeight="800" fill={light ? '#000' : '#FFF'}>{p.label}</SvgText>}
          </G>
        );
      })}
    </Svg>
  );
}
