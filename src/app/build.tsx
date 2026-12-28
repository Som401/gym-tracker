import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { DAYS } from '../data/dates.ts';
import { dayTitle, many } from '../data/logic.ts';
import { type Draft, type DraftItem, activeRoutine, saveRoutine, useRoutine as activate } from '../data/routines.ts';
import { building, useStore, write } from '../data/store.ts';
import { Big, I, Icon, Link, Sheet, Stepper, T, Tap, useFoot } from '../ui/kit';
import { C } from '../ui/theme';

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export default function Build() {
  const { draft, day } = useStore(building);
  const [moving, setMoving] = useState(false);
  const foot = useFoot();
  const cur = draft.days[day];
  const items = cur?.items ?? [];
  const full = Object.keys(draft.days).map(Number).filter((d) => draft.days[d].items.length);
  const auto = dayTitle(items);

  const set = (next: Partial<Draft>) => building.set({ day, draft: { ...draft, ...next } });
  const setItems = (list: DraftItem[]) => set({ days: { ...draft.days, [day]: { name: cur?.name ?? '', short: cur?.short ?? '', items: list } } });
  const change = (i: number, to: Partial<DraftItem>) => setItems(items.map((x, j) => (j === i ? { ...x, ...to } : x)));
  const swap = (i: number) => {
    const list = items.map((x) => ({ ...x, paired: false }));
    [list[i], list[i + 1]] = [list[i + 1], list[i]];
    setItems(list);
  };
  const remove = (i: number) => setItems(items.map((x, j) => (j === i - 1 ? { ...x, paired: false } : x)).filter((_, j) => j !== i));
  const press = (d: number) => {
    if (!moving || d === day) { building.set({ draft, day: d }); setMoving(false); return; }
    const days = { ...draft.days };
    const there = days[d];
    days[d] = cur;
    if (there) days[day] = there; else delete days[day];
    building.set({ draft: { ...draft, days }, day: d });
    setMoving(false);
  };
  const save = () => {
    write((x) => {
      const id = saveRoutine(x, draft);
      if (!activeRoutine(x)) activate(x, id);
    });
    router.back();
  };

  return (
    <Sheet title={draft.id ? 'Edit routine' : 'New routine'} sub={moving ? `Tap the day to move ${DAYS[day]} to` : 'Pick a day, then fill it'} onClose={() => router.back()}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <T size={15} weight="600" color={C.mute} style={{ marginBottom: 6 }}>Name</T>
          <TextInput value={draft.name} onChangeText={(name) => set({ name })} placeholder="My routine" placeholderTextColor={C.dim} accessibilityLabel="Name" style={st.input} returnKeyType="done" maxLength={40} />
          <View style={st.week}>
            {DAYS.map((name, i) => {
              const has = full.includes(i);
              return (
                <Tap key={name} onPress={() => press(i)} scale={0.9} accessibilityLabel={`${name}, ${has ? many(draft.days[i].items.length, 'exercise') : 'rest'}`} accessibilityState={{ selected: i === day }}
                  style={{ ...st.dayBtn, borderColor: i === day ? C.white : 'transparent', backgroundColor: has ? C.yellow : C.fill }}>
                  <T weight="700" color={has ? C.black : C.white} maxFontSizeMultiplier={1}>{name[0]}</T>
                </Tap>
              );
            })}
          </View>
          <View style={st.title}>
            <View style={{ flex: 1 }}>
              <T size={21} weight="700">{DAYS[day]}</T>
              <T size={15} color={C.mute}>{items.length ? many(items.reduce((a, x) => a + x.sets, 0), 'set') : 'Rest day. Add an exercise to train on it.'}</T>
            </View>
            {items.length > 0 && <Link label={moving ? 'Cancel' : 'Move day'} onPress={() => setMoving(!moving)} />}
          </View>
          {items.length > 0 && (
            <TextInput value={cur.name} onChangeText={(name) => set({ days: { ...draft.days, [day]: { ...cur, name, short: '' } } })} placeholder={auto.name} placeholderTextColor={C.dim}
              accessibilityLabel={`Name of ${DAYS[day]}'s workout`} style={[st.input, { marginTop: 8 }]} returnKeyType="done" maxLength={30} />
          )}
          {items.map((x, i) => (
            <View key={x.exerciseId}>
              <View style={st.item}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <T weight="600" style={{ flex: 1 }}>{x.name}</T>
                  {i < items.length - 1 && <Tap style={st.mini} onPress={() => swap(i)} accessibilityLabel={`Move ${x.name} down`}><Icon d={I.down} size={15} color="#B4B4BC" /></Tap>}
                  <Tap style={st.mini} onPress={() => remove(i)} accessibilityLabel={`Remove ${x.name}`}><Icon d={I.close} size={14} color="#B4B4BC" /></Tap>
                </View>
                <View style={{ flexDirection: 'row', gap: 8, paddingRight: 8 }}>
                  <Stepper label={`${x.name}, sets`} text={many(x.sets, 'set')} onLess={() => change(i, { sets: clamp(x.sets - 1, 1, 10) })} onMore={() => change(i, { sets: clamp(x.sets + 1, 1, 10) })} />
                  <Stepper label={`${x.name}, reps`} text={many(x.reps, 'rep')} onLess={() => change(i, { reps: clamp(x.reps - 1, 1, 50) })} onMore={() => change(i, { reps: clamp(x.reps + 1, 1, 50) })} />
                </View>
              </View>
              {i < items.length - 1 && !items[i - 1]?.paired && !items[i + 1]?.paired && (
                <View style={{ alignItems: 'center' }}><Link size={15} label={x.paired ? 'Superset, tap to separate' : 'Make a superset'} onPress={() => change(i, { paired: !x.paired })} /></View>
              )}
            </View>
          ))}
          <Big label="Add exercises" quiet={items.length > 0} onPress={() => router.push('/add?into=build')} style={{ marginTop: 12 }} />
        </ScrollView>
        {full.length > 0 && <View style={{ paddingTop: 10, paddingBottom: foot }}><Big label={`Save, ${many(full.length, 'day')} a week`} onPress={save} /></View>}
      </KeyboardAvoidingView>
    </Sheet>
  );
}

const st = StyleSheet.create({
  input: { height: 50, paddingHorizontal: 16, borderWidth: 1, borderColor: '#7C7C85', borderRadius: 16, backgroundColor: C.wash, color: C.white, fontSize: 17 },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  dayBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  title: { flexDirection: 'row', alignItems: 'center', marginTop: 16, marginBottom: 4 },
  item: { paddingTop: 6, paddingRight: 6, paddingBottom: 12, paddingLeft: 14, marginTop: 8, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.07)' },
  mini: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
