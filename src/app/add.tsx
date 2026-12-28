import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { DAYS } from '../data/dates.ts';
import { KIND_OF } from '../data/library.ts';
import { GROUPS, MUSCLE_NAMES, many } from '../data/logic.ts';
import { addCustomExercise, listExercises } from '../data/routines.ts';
import { building, useQuery, useStore, write } from '../data/store.ts';
import type { Equipment, Exercise, LoadKind, Muscle } from '../data/types.ts';
import { addExercises, openWorkout } from '../data/workouts.ts';
import { Big, Chip, I, Icon, Link, Sheet, T, Tap, useFoot } from '../ui/kit';
import { C } from '../ui/theme';

const EQUIPMENT = Object.keys(KIND_OF) as Equipment[];
const GLYPH: Record<LoadKind, [steel: string, weights: string, color: string]> = {
  barbell: ['M3 18H33', 'M10 8V28M26 8V28', '#E8564F'], ez_bar: ['M3 18l6-3 6 5 6-5 6 5 6-2', 'M8 11V25M28 11V25', '#E8564F'],
  dumbbell: ['M12 18H24', 'M9 12V24M27 12V24', '#8E929A'], stack: ['M18 4V14', 'M11 17H25M11 23H25M11 29H25', '#8E929A'],
  bodyweight: ['M10 17H26M18 15V24M18 24L12 32M18 24L24 32', 'M18 8V8.010', '#C9CCD2'],
};

export default function Add() {
  const { into } = useLocalSearchParams<{ into: 'workout' | 'build' }>();
  const { draft, day } = useStore(building);
  const all = useQuery(listExercises, []);
  const workout = useQuery(openWorkout, []);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('All');
  const [gear, setGear] = useState<Equipment | 'All'>('All');
  const [picks, setPicks] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const foot = useFoot();

  const taken = new Set(into === 'build' ? draft.days[day]?.items.map((x) => x.exerciseId) : workout?.exercises.map((x) => x.exerciseId));
  const hits = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return all.filter((x) => (group === 'All' || GROUPS[group].includes(x.muscle)) && (gear === 'All' || x.equipment === gear) && words.every((w) => x.name.toLowerCase().includes(w)));
  }, [all, query, group, gear]);

  const flip = (id: string) => setPicks((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const done = () => {
    const chosen = picks.map((id) => all.find((x) => x.id === id)!);
    if (into === 'build') {
      const cur = draft.days[day] ?? { name: '', short: '', items: [] };
      const items = [...cur.items, ...chosen.map((x) => ({ exerciseId: x.id, name: x.name, muscle: x.muscle, kind: x.kind, sets: 3, reps: 10, paired: false }))];
      building.set({ day, draft: { ...draft, days: { ...draft.days, [day]: { ...cur, items } } } });
    } else if (workout) write((db) => addExercises(db, workout.id, chosen));
    router.back();
  };

  return (
    <Sheet title={into === 'build' ? `Add to ${DAYS[day]}` : 'Add exercises'} sub={creating ? 'Your own exercise' : hits.length < all.length ? `${hits.length} of ${all.length} exercises` : `${all.length} exercises`}
      back={into === 'build' || creating} onClose={() => (creating ? setCreating(false) : router.back())}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {creating
          ? <Create name={query.trim()} group={group} gear={gear} onDone={(x) => { flip(x.id); setCreating(false); setQuery(''); setGroup('All'); setGear('All'); }} />
          : (
            <>
              <TextInput value={query} onChangeText={setQuery} placeholder="Search" placeholderTextColor={C.dim} accessibilityLabel="Search exercises" style={st.input} autoCorrect={false} clearButtonMode="while-editing" returnKeyType="search" />
              <Row>{['All', ...Object.keys(GROUPS)].map((g) => <Chip key={g} label={g} on={g === group} onPress={() => setGroup(g)} />)}</Row>
              <Row>{(['All', ...EQUIPMENT] as const).map((e) => <Chip bare key={e} label={e === 'All' ? 'Any equipment' : e} on={e === gear} onPress={() => setGear(e)} />)}</Row>
              <FlatList
                data={hits} keyExtractor={(x) => x.id} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={{ flex: 1, marginTop: 6 }}
                initialNumToRender={12} getItemLayout={(_, i) => ({ length: 68, offset: 68 * i, index: i })}
                renderItem={({ item }) => <Item x={item} on={picks.includes(item.id)} taken={taken.has(item.id)} onPress={() => flip(item.id)} />}
                ListFooterComponent={(
                  <View style={{ alignItems: 'center', paddingVertical: 8 }}>
                    {!hits.length && <T color={C.mute} style={{ textAlign: 'center' }}>Nothing found here.</T>}
                    <Link label={query.trim() ? `Add “${query.trim()}” as your own` : 'Add your own exercise'} onPress={() => setCreating(true)} />
                  </View>
                )}
              />
              {picks.length > 0 && <View style={{ paddingTop: 8, paddingBottom: foot }}><Big label={`Add ${many(picks.length, 'exercise')}`} onPress={done} /></View>}
            </>
          )}
      </KeyboardAvoidingView>
    </Sheet>
  );
}

const Row = ({ children }: { children: React.ReactNode }) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, marginHorizontal: -20, marginTop: 8 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>{children}</ScrollView>
);

function Item({ x, on, taken, onPress }: { x: Exercise; on: boolean; taken: boolean; onPress: () => void }) {
  const [steel, weights, color] = GLYPH[x.kind];
  return (
    <Tap style={{ ...st.item, opacity: taken ? 0.5 : 1 }} disabled={taken} onPress={onPress} accessibilityState={{ selected: on, disabled: taken }}>
      <View style={st.glyph}>
        <Svg width={34} height={34} viewBox="0 0 36 36" fill="none">
          <Path d={steel} stroke="#C9CCD2" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" /><Path d={weights} stroke={color} strokeWidth={5} strokeLinecap="round" />
        </Svg>
      </View>
      <View style={{ flex: 1 }}>
        <T weight="600" line={1.2} numberOfLines={2}>{x.name}</T>
        <T size={15} color={C.mute} numberOfLines={1}>{MUSCLE_NAMES[x.muscle]}, {x.equipment.toLowerCase()}{taken ? ', already in' : x.isCustom ? ', yours' : ''}</T>
      </View>
      <View style={[st.tick, on ? { backgroundColor: C.yellow } : { borderWidth: 2, borderColor: '#85858D' }]}>{on && <Icon d={I.check} color={C.black} width={2.4} />}</View>
    </Tap>
  );
}

/* What the app needs to know about an exercise that is not in the list. */
function Create({ name: start, group, gear, onDone }: { name: string; group: string; gear: Equipment | 'All'; onDone: (x: Exercise) => void }) {
  const [name, setName] = useState(start);
  const [muscle, setMuscle] = useState<Muscle | null>(GROUPS[group]?.[0] ?? null);
  const [equipment, setEquipment] = useState<Equipment | null>(gear === 'All' ? null : gear);
  const foot = useFoot();
  const ready = !!name.trim() && !!muscle && !!equipment;
  const save = () => { if (ready) onDone(write((db) => addCustomExercise(db, { name, muscle, equipment, kind: KIND_OF[equipment] }))); };
  return (
    <>
      <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 20 }}>
        <TextInput value={name} onChangeText={setName} placeholder="Name" placeholderTextColor={C.dim} accessibilityLabel="Exercise name" autoFocus={!start} style={st.input} maxLength={60} returnKeyType="done" />
        <T size={19} weight="700" style={st.ask}>Which muscle does it train most?</T>
        <View style={st.wrap}>{(Object.keys(MUSCLE_NAMES) as Muscle[]).map((m) => <Chip key={m} label={MUSCLE_NAMES[m]} on={m === muscle} onPress={() => setMuscle(m)} />)}</View>
        <T size={19} weight="700" style={st.ask}>What do you use?</T>
        <View style={st.wrap}>{EQUIPMENT.map((e) => <Chip key={e} label={e} on={e === equipment} onPress={() => setEquipment(e)} />)}</View>
      </ScrollView>
      <View style={{ paddingTop: 8, paddingBottom: foot }}><Big label="Save exercise" disabled={!ready} onPress={save} /></View>
    </>
  );
}

const st = StyleSheet.create({
  input: { height: 50, paddingHorizontal: 16, borderWidth: 1, borderColor: '#7C7C85', borderRadius: 16, backgroundColor: C.wash, color: C.white, fontSize: 17 },
  item: { height: 68, flexDirection: 'row', alignItems: 'center', gap: 14 },
  glyph: { width: 48, height: 48, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  tick: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  ask: { marginTop: 22, marginBottom: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
