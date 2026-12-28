import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { shortDay } from '../../data/dates.ts';
import { many, thousands } from '../../data/logic.ts';
import { type Lift, type Session, lifts, sessions } from '../../data/stats.ts';
import { useQuery, useToday } from '../../data/store.ts';
import { Calendar } from '../../ui/Calendar';
import { Chart, Spark } from '../../ui/Chart';
import { H2, Segmented, T, Tap, s } from '../../ui/kit';
import { C } from '../../ui/theme';

type View_ = 'lifts' | 'calendar';

export default function Progress() {
  const { top } = useSafeAreaInsets();
  const today = useToday();
  const { view = 'lifts' } = useLocalSearchParams<{ view?: View_ }>();
  const list = useQuery(sessions, []);
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: top + 8, paddingHorizontal: 16, paddingBottom: 190 }} showsVerticalScrollIndicator={false}>
      <T size={36} weight="700" accessibilityRole="header" style={{ paddingHorizontal: 4, marginBottom: 12 }}>Progress</T>
      <Segmented solid options={[['lifts', 'Lifts'], ['calendar', 'Calendar']]} value={view} onChange={(v) => router.setParams({ view: v })} />
      {view === 'calendar' ? <Calendar list={list} today={today} /> : list.length ? <Lifts list={list} today={today} /> : <Empty />}
    </ScrollView>
  );
}

const Empty = () => (
  <View style={[s.card, { marginTop: 14, padding: 18 }]}>
    <T size={21} weight="700">Your charts start here</T>
    <T color={C.mute} style={{ marginTop: 6 }}>Save your first workout, and each exercise gets a line that shows how it grows.</T>
  </View>
);

/* 72.5 stays 72.5, and 8960 becomes 8,960 */
const nice = (n: number) => (n < 1000 ? String(Math.round(n * 100) / 100) : thousands(n));
const gainText = (n: number, unit: string) => `${n < 0 ? '−' : '+'}${nice(Math.abs(n))} ${unit}`;

function Lifts({ list, today }: { list: Session[]; today: string }) {
  const all = lifts(list);
  const [id, setId] = useState<string | null>(null);
  const [volume, setVolume] = useState(false);
  const [point, setPoint] = useState<number | null>(null);
  const cur = all.find((l) => l.id === id) ?? all[0];
  const byVolume = volume && !cur.byReps;
  const unit = cur.byReps ? 'reps' : 'kg';
  const best = (l: Lift) => l.points.map((p) => (l.byReps ? p.reps : p.top));
  const values = byVolume ? cur.points.map((p) => p.volume) : best(cur);
  const last = values.length - 1;
  const k = Math.min(point ?? last, last);
  const day = (i: number) => (cur.points[i].day === today ? 'Today' : shortDay(cur.points[i].day, today));
  const when = day(k) === 'Today' ? 'today' : day(k);
  const what = byVolume ? 'Total lifted' : cur.byReps ? 'Best set' : 'Top set';
  const change = values[k] - values[0];

  return (
    <>
      <View style={[s.card, st.card]}>
        <T size={19} weight="700">{cur.name}</T>
        <View style={st.top}>
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 5 }}><T size={50} weight="700" line={1.1}>{nice(values[k])}</T><T size={19} weight="600" color="#B4B4BC">{unit}</T></View>
            <T size={15} color={C.mute}>{what}, {when}</T>
          </View>
          {last > 0 && (
            <View style={{ alignItems: 'flex-end' }}>
              <T size={22} weight="700" color={change < 0 ? C.below : C.yellow}>{gainText(change, unit)}</T>
              <T size={15} color={C.mute}>since {day(0)}</T>
            </View>
          )}
        </View>
        <Chart values={values} picked={k} onPick={setPoint} from={day(0)} to={day(last)} label={`${cur.name}, ${what.toLowerCase()} per workout`} valueText={`${day(k)}, ${nice(values[k])} ${unit}`} />
        {last === 0 && <T size={15} color={C.mute} style={{ marginTop: 6 }}>One workout so far. The line starts with the next one.</T>}
        {!cur.byReps && <View style={{ marginTop: 12 }}><Segmented options={[[0, 'Top weight'], [1, 'Total volume']]} value={volume ? 1 : 0} onChange={(v) => setVolume(v === 1)} /></View>}
      </View>
      <H2>Your lifts</H2>
      <View style={s.card}>
        {all.map((l) => {
          const h = best(l);
          const u = l.byReps ? 'reps' : 'kg';
          return (
            <Tap key={l.id} scale={0.99} accessibilityState={{ selected: l.id === cur.id }} onPress={() => { setId(l.id); setPoint(null); }} style={{ ...st.row, backgroundColor: l.id === cur.id ? C.line : 'transparent' }}>
              <View style={{ flex: 1 }}>
                <T size={16} weight="600">{l.name}</T>
                <T size={15} color="#B4B4BC">Best {nice(Math.max(...h))} {u}</T>
              </View>
              {h.length > 1 && <><Spark values={h.slice(-12)} width={44} /><T size={16} weight="600" style={{ width: 74, textAlign: 'right' }}>{gainText(h[h.length - 1] - h[0], u)}</T></>}
              {h.length === 1 && <T size={15} color={C.dim}>{many(1, 'workout')}</T>}
            </Tap>
          );
        })}
      </View>
    </>
  );
}

const st = StyleSheet.create({
  card: { marginTop: 14, paddingTop: 16, paddingHorizontal: 16, paddingBottom: 14 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 2 },
  row: { minHeight: 66, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
});
