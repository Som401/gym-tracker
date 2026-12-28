import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { dayKey, fromKey } from '../../data/dates.ts';
import { MUSCLE_NAMES, many, thousands } from '../../data/logic.ts';
import { heavyAs, monthName, monthOf, recap, sessions, shiftMonth } from '../../data/stats.ts';
import { useQuery } from '../../data/store.ts';
import { Sheet, T, useFoot } from '../../ui/kit';
import { C } from '../../ui/theme';

export default function Recap() {
  const { month } = useLocalSearchParams<{ month: string }>();
  const r = recap(useQuery(sessions, []), month);
  const foot = useFoot();
  const today = dayKey(new Date());
  const name = monthName(month);
  const current = month === monthOf(today);
  const n = fromKey(today).getDate();
  const before = monthName(shiftMonth(month, -1));
  const diff = r.workouts - r.before;
  const peak = Math.max(1, ...r.weeks.map((w) => w.volume));
  const like = heavyAs(r.volume);

  return (
    <Sheet title={name} sub={!current ? 'The whole month' : n === 1 ? `1 ${name}` : `1 to ${n} ${name}`} onClose={() => router.back()}>
      <ScrollView style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: foot }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 7 }}>
          <T size={60} weight="700" line={1.08} numberOfLines={1} adjustsFontSizeToFit style={{ flexShrink: 1 }}>{thousands(r.volume)}</T><T size={21} weight="600" color="#B4B4BC">kg lifted</T>
        </View>
        {!!like && <T color={C.soft}>{like}</T>}

        {r.weeks.length > 0 && (
          <View style={st.bars}>
            {r.weeks.map((w) => (
              <View key={w.from} style={{ flex: 1, alignItems: 'center' }} accessible accessibilityLabel={`${w.from} to ${w.to} ${name}, ${thousands(w.volume)} kg`}>
                <T size={15} weight="600" numberOfLines={1} maxFontSizeMultiplier={1}>{thousands(w.volume)}</T>
                <View style={[st.bar, { height: Math.max(4, Math.round((w.volume / peak) * 92)) }]} />
                <T size={13} weight="600" color={C.dim} maxFontSizeMultiplier={1}>{w.from === w.to ? w.from : `${w.from}–${w.to}`}</T>
              </View>
            ))}
          </View>
        )}

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 18 }}>
          <Tile grow={1.1} value={String(r.workouts)} word={r.workouts === 1 ? 'Workout' : 'Workouts'}
            note={!r.hasEarlier ? 'Your first month here' : diff === 0 ? `Same as ${before}` : `${Math.abs(diff)} ${diff > 0 ? 'more' : 'fewer'} than ${before}`} />
          <Tile grow={1.45} value={r.minutes < 60 ? `${r.minutes} min` : `${Math.floor(r.minutes / 60)} h ${String(r.minutes % 60).padStart(2, '0')}`} word="In the gym" note={r.workouts ? `${Math.round(r.minutes / r.workouts)} min each` : ''} />
          <Tile grow={0.95} value={String(r.records)} word={r.records === 1 ? 'Record' : 'Records'} />
        </View>

        {r.star && (
          <View style={st.star}>
            <T size={15} weight="600" color={C.black}>Most improved</T>
            <T size={21} weight="700" color={C.black}>{r.star.name}</T>
            <T size={15} color={C.black}>{r.star.from} to {r.star.to} kg, {r.star.percent}% heavier</T>
          </View>
        )}

        {r.muscles.length > 0 && <T size={19} weight="700" accessibilityRole="header" style={{ marginTop: 20, marginBottom: 4 }}>Trained most</T>}
        {r.muscles.map((m) => (
          <View key={m.muscle} style={st.muscle}>
            <T weight="600" numberOfLines={1} style={{ width: 106 }}>{MUSCLE_NAMES[m.muscle]}</T>
            <View style={st.track}><View style={{ width: `${(m.sets / r.muscles[0].sets) * 100}%`, height: 8, borderRadius: 4, backgroundColor: C.yellow }} /></View>
            <T size={15} color="#B4B4BC" style={{ width: 60, textAlign: 'right' }}>{many(m.sets, 'set')}</T>
          </View>
        ))}
        {!r.workouts && <T color={C.mute}>No workouts in {name}.</T>}
      </ScrollView>
    </Sheet>
  );
}

const Tile = ({ value, word, note, grow }: { value: string; word: string; note?: string; grow: number }) => (
  <View style={[st.tile, { flexGrow: grow }]}>
    <T size={26} weight="700" numberOfLines={1} adjustsFontSizeToFit>{value}</T>
    <T weight="600" numberOfLines={1} adjustsFontSizeToFit>{word}</T>
    {!!note && <T size={13} color={C.mute}>{note}</T>}
  </View>
);

const st = StyleSheet.create({
  bars: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 18 },
  bar: { width: 44, marginVertical: 5, borderTopLeftRadius: 8, borderTopRightRadius: 8, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, backgroundColor: C.yellow },
  tile: { flexBasis: 0, padding: 12, paddingLeft: 13, borderRadius: 20, backgroundColor: C.wash },
  star: { marginTop: 10, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 20, backgroundColor: C.yellow },
  muscle: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 8 },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: C.track },
});
