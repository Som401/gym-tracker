import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { saveFile } from '../../data/files';
import { routineFile, routineFileName } from '../../data/routineFile.ts';
import { activeRoutine, deleteRoutine, draftFrom, getRoutine, useRoutine as activate } from '../../data/routines.ts';
import { building, readOnce, useQuery, write } from '../../data/store.ts';
import { DayCard } from '../../ui/DayCard';
import { Big, I, Link, Round, Sheet, T, useFoot } from '../../ui/kit';
import { daysText } from '../../ui/text';
import { C } from '../../ui/theme';

export default function RoutineSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const r = useQuery((db) => getRoutine(db, id), [id]);
  const used = useQuery(activeRoutine, [])?.id === id;
  const [sure, setSure] = useState(false);
  const [problem, setProblem] = useState(false);
  const foot = useFoot();
  if (!r) return null;

  const edit = () => {
    building.set({ draft: draftFrom(r, r.isTemplate), day: r.days[0]?.weekday ?? 0 });
    router.replace('/build');
  };
  const use = () => { write((db) => activate(db, id)); router.dismissAll(); router.navigate('/'); };
  const share = async () => {
    setProblem(false);
    try { await saveFile(routineFileName(r.name), readOnce((db) => routineFile(db, id)), 'application/json'); } catch { setProblem(true); }
  };
  const remove = () => {
    if (!sure) { setSure(true); return; }
    router.back();
    write((db) => deleteRoutine(db, id));
  };

  return (
    <Sheet title={r.name} sub={daysText(r)} onClose={() => router.back()}
      right={<Round icon={I.share} label="Share this routine" size={32} onPress={share} />}>
      <View accessibilityLiveRegion="polite">{problem && <T size={15} color={C.below} style={{ marginBottom: 10 }}>The file could not be made. Try again.</T>}</View>
      <ScrollView style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12, gap: 10 }} showsVerticalScrollIndicator={false}>
        {r.days.map((d) => (
          <DayCard key={d.id} weekday={d.weekday} name={d.name} items={d.items} />
        ))}
        <T size={15} color={C.mute} style={{ textAlign: 'center' }}>Sharing sends the plan only, not your weights or notes.</T>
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
