import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DAYS, fromKey, weekdayOf } from '../../data/dates.ts';
import { many } from '../../data/logic.ts';
import { activeRoutine, listRoutines } from '../../data/routines.ts';
import { building, useQuery, useToday } from '../../data/store.ts';
import type { Routine } from '../../data/types.ts';
import { Big, H2, I, Icon, T, Tap, s } from '../../ui/kit';
import { daysText } from '../../ui/text';
import { C } from '../../ui/theme';

export default function Routines() {
  const { top } = useSafeAreaInsets();
  const today = weekdayOf(fromKey(useToday()));
  const all = useQuery(listRoutines, []);
  const active = useQuery(activeRoutine, []);
  const own = all.filter((r) => !r.isTemplate);
  const create = () => { building.set({ draft: { id: null, name: '', days: {} }, day: 0 }); router.push('/build'); };
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: top + 8, paddingHorizontal: 16, paddingBottom: 190 }} showsVerticalScrollIndicator={false}>
      <T size={36} weight="700" accessibilityRole="header" style={{ paddingHorizontal: 4 }}>Routines</T>
      {active && (
        <Tap style={{ ...s.card, ...st.active }} onPress={() => router.push(`/routine/${active.id}`)} accessibilityLabel={`${active.name}, in use`}>
          <View style={st.head}>
            <View style={{ flex: 1 }}>
              <T size={19} weight="700">{active.name}</T>
              <T size={15} color={C.mute}>In use, {many(active.days.length, 'day')} a week</T>
            </View>
            <Icon d={I.chevron} color="#8E8E96" />
          </View>
          <View style={{ flexDirection: 'row', gap: 4, marginTop: 14 }}>
            {DAYS.map((d, i) => {
              const day = active.days.find((x) => x.weekday === i);
              const now = !!day && i === today;
              const color = now ? C.black : day ? C.white : C.dim;
              return (
                <View key={d} style={[st.cell, { backgroundColor: now ? C.yellow : day ? C.track : 'transparent', borderColor: day ? 'transparent' : C.track }]}>
                  <T size={13} weight="600" color={color} maxFontSizeMultiplier={1}>{d[0]}</T>
                  <T size={13} weight="700" color={color} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1} style={{ paddingHorizontal: 2 }}>{day?.shortName ?? 'Rest'}</T>
                </View>
              );
            })}
          </View>
        </Tap>
      )}
      {own.length > 0 && <><H2>Your own</H2><List routines={own} /></>}
      <H2>Ready to use</H2>
      <List routines={all.filter((r) => r.isTemplate)} />
      <Big label="Build a routine" onPress={create} style={{ marginTop: 14 }} />
      <T size={15} color={C.mute} style={{ marginTop: 10, marginHorizontal: 4 }}>Pick your days and choose from 657 exercises, or add your own.</T>
    </ScrollView>
  );
}

function List({ routines }: { routines: Routine[] }) {
  return (
    <View style={s.card}>
      {routines.map((r, i) => (
        <View key={r.id}>
          {i > 0 && <View style={st.rule} />}
          <Tap style={st.row} onPress={() => router.push(`/routine/${r.id}`)}>
            <View style={[st.plate, { backgroundColor: r.color }]}>
              <View style={st.groove} />
              <T size={21} weight="800" color={r.color === '#F2B50A' ? C.black : C.white} maxFontSizeMultiplier={1}>{r.days.length}</T>
            </View>
            <View style={{ flex: 1 }}><T weight="600">{r.name}</T><T size={15} color="#B4B4BC">{daysText(r)}</T></View>
            <Icon d={I.chevron} color="#8E8E96" />
          </Tap>
        </View>
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  active: { marginTop: 14, paddingTop: 16, paddingHorizontal: 12, paddingBottom: 12 },
  head: { flexDirection: 'row', alignItems: 'center', paddingLeft: 4, paddingRight: 6 },
  cell: { flex: 1, height: 60, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  row: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 16, paddingLeft: 16, paddingRight: 18, paddingVertical: 8 },
  rule: { height: 1, backgroundColor: C.line, marginLeft: 82 },
  plate: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  groove: { position: 'absolute', left: 5, right: 5, top: 5, bottom: 5, borderRadius: 20, borderWidth: 2, borderColor: 'rgba(0,0,0,0.28)' },
});
