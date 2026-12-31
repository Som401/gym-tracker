import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { pickTextFile } from '../data/files';
import { many } from '../data/logic.ts';
import { type Incoming, addRoutineFile, readRoutineFile } from '../data/routineFile.ts';
import { readOnce, write } from '../data/store.ts';
import { DayCard } from '../ui/DayCard';
import { Big, Link, Sheet, T, useFoot } from '../ui/kit';
import { C } from '../ui/theme';

export default function Import() {
  const [chosen, setChosen] = useState<(Incoming & { text: string }) | null>(null);
  const [problem, setProblem] = useState('');
  const foot = useFoot();
  /* Messages from the app's own checks are fit to show; anything else gets plain words. */
  const fail = (e: unknown, otherwise: string) => setProblem(e instanceof Error && /^This file /.test(e.message) ? e.message : otherwise);

  const pick = async () => {
    try {
      const text = await pickTextFile();
      if (text === null) return;
      setProblem('');
      setChosen(null);
      setChosen({ text, ...readOnce((db) => readRoutineFile(db, text)) });
    } catch (e) { fail(e, 'That file could not be read.'); }
  };
  const add = () => {
    if (!chosen) return;
    try {
      const id = write((db) => addRoutineFile(db, chosen.text));
      router.replace(`/routine/${id}`);
    } catch (e) { fail(e, 'The routine could not be added.'); }
  };
  const days = chosen ? Object.entries(chosen.draft.days) : [];

  return (
    <Sheet title={chosen ? chosen.draft.name : 'Import a routine'} sub={chosen ? `${many(days.length, 'day')} a week` : 'From a file a friend sent you'} onClose={() => router.back()}>
      <ScrollView style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12, gap: 10 }} showsVerticalScrollIndicator={false}>
        {!chosen && <T color={C.soft} line={1.4}>Save the file from your chat to this phone first, then choose it here. You see the whole routine before it is added, and your own routines and workouts stay as they are.</T>}
        {days.map(([w, d]) => <DayCard key={w} weekday={Number(w)} name={d.name} items={d.items} />)}
        {!!chosen?.added.length && (
          <T size={15} color={C.mute} line={1.4}>Also adds {many(chosen.added.length, 'exercise')} to your list: {chosen.added.map((x) => x.name).join(', ')}.</T>
        )}
      </ScrollView>
      <View style={{ paddingTop: 10, paddingBottom: foot }}>
        <View accessibilityLiveRegion="polite">
          {!!problem && <T size={15} color={C.below} style={{ textAlign: 'center', marginBottom: 10 }}>{problem}</T>}
        </View>
        {chosen && <View style={{ alignItems: 'center' }}><Link label="Choose another file" onPress={pick} /></View>}
        <Big label={chosen ? 'Add to my routines' : 'Choose a file'} onPress={chosen ? add : pick} />
      </View>
    </Sheet>
  );
}
