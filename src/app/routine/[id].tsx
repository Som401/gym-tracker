import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { DAYS } from '../../data/dates.ts';
import { activeRoutine, deleteRoutine, draftFrom, getRoutine, useRoutine as activate } from '../../data/routines.ts';
import { building, useQuery, write } from '../../data/store.ts';
import { Big, Link, Sheet, T, useFoot } from '../../ui/kit';
import { daysText } from '../../ui/text';
import { C } from '../../ui/theme';

export default function RoutineSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const r = useQuery((db) => getRoutine(db, id), [id]);
  const used = useQuery(activeRoutine, [])?.id === id;
  const [sure, setSure] = useState(false);
  const foot = useFoot();
  if (!r) return null;

  const edit = () => {
    building.set({ draft: draftFrom(r, r.isTemplate), day: r.days[0]?.weekday ?? 0 });
    router.replace('/build');
  };
  const use = () => { write((db) => activate(db, id)); router.dismissAll(); router.navigate('/'); };
  const remove = () => {
    if (!sure) { setSure(true); return; }
    router.back();
    write((db) => deleteRoutine(db, id));
  };

  return (
    <Sheet title={r.name} sub={daysText(r)} onClose={() => router.back()}>
      <ScrollView style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12, gap: 10 }} showsVerticalScrollIndicator={false}>
        {r.days.map((d) => (
          <View key={d.id} style={st.day}>
            <View style={st.line}>
              <T size={19} weight="700" style={{ flex: 1 }}>{d.name}</T><T size={15} color={C.mute}>{DAYS[d.weekday]}</T>
            </View>
            {d.items.map((x) => (
              <View key={x.exerciseId} style={[st.line, { marginTop: 5 }]}>
                <T style={{ flex: 1 }}>{x.name}</T><T color={C.mute}>{x.sets} × {x.reps}</T>
              </View>
            ))}
          </View>
        ))}
        {!r.isTemplate && <View style={{ alignItems: 'center' }}><Link danger label={sure ? 'Tap again to delete it' : 'Delete this routine'} onPress={remove} /></View>}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 10, paddingTop: 10, paddingBottom: foot }}>
        <Big quiet label={r.isTemplate ? 'Customize' : 'Edit'} onPress={edit} style={{ flex: 1 }} />
        {used
          ? <View style={{ flex: 1.5, alignItems: 'center', justifyContent: 'center' }}><T weight="600" color={C.mute}>You use this one</T></View>
          : <Big label="Use this routine" onPress={use} style={{ flex: 1.5 }} />}
      </View>
    </Sheet>
  );
}

const st = StyleSheet.create({
  day: { paddingVertical: 15, paddingHorizontal: 16, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.07)' },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
});
