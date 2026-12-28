import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { dayKey, fromKey, longDay } from '../../data/dates.ts';
import { shareAgain } from '../../data/friends.ts';
import { type Verdict, many, thousands } from '../../data/logic.ts';
import { skipRest } from '../../data/rest.ts';
import { useQuery, write } from '../../data/store.ts';
import { deleteWorkout, finishWorkout, getWorkout, openWorkout, reopenWorkout, resultOf } from '../../data/workouts.ts';
import { Big, I, Icon, Link, Sheet, T, useFoot } from '../../ui/kit';
import { C } from '../../ui/theme';

const LOOK: Record<Verdict, [word: string, icon: string, color: string]> = {
  improved: ['Improved', I.up, C.yellow], same: ['Same', I.same, C.white], below: ['Below', I.down, C.below], first: ['First time', I.plus, C.mute], skipped: ['Not done', I.dash, C.dim],
};

export default function Result() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const w = useQuery((db) => getWorkout(db, id), [id]);
  const busy = useQuery((db) => openWorkout(db) !== null, []);
  const r = useQuery((db) => w && resultOf(db, w), [w]);
  const [sure, setSure] = useState(false);
  const foot = useFoot();
  if (!w || !r) return null;

  const saved = w.finishedAt !== null;
  const sets = w.exercises.flatMap((e) => e.sets);
  const done = sets.filter((x) => x.doneAt).length;
  const left = sets.length - done;
  const gap = r.before ? r.total - r.before.total : 0;

  const save = () => { write((db) => finishWorkout(db, id)); skipRest(); shareAgain(dayKey(new Date())); router.back(); };
  const goOn = () => { write((db) => reopenWorkout(db, id)); router.back(); };
  const remove = () => {
    if (!sure) { setSure(true); return; }
    skipRest();
    router.back();
    write((db) => deleteWorkout(db, id));
  };

  return (
    <Sheet title={done ? 'How it went' : 'Nothing done yet'} sub={r.before ? `${w.name}, against ${longDay(fromKey(r.before.day))}` : `${w.name}, ${longDay(fromKey(w.day))}`} onClose={() => router.back()}>
      <ScrollView style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12 }} showsVerticalScrollIndicator={false}>
        {done > 0 && (
          <>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
              {([['improved', r.improved], ['same', r.same], ['below', r.below]] as const).map(([v, n]) => (
                <View key={v} style={st.tile} accessible accessibilityLabel={`${LOOK[v][0]}: ${n}`}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><T size={42} weight="700">{n}</T><Icon d={LOOK[v][1]} size={21} width={2} color={LOOK[v][2]} /></View>
                  <T size={15} weight="600" numberOfLines={1} maxFontSizeMultiplier={1}>{LOOK[v][0]}</T>
                </View>
              ))}
            </View>
            {!saved && left > 0 && <T size={15} color={C.mute} style={{ marginTop: 12 }}>{many(left, 'planned set')} not done. They stay out of your results.</T>}
            <View style={{ marginTop: 6 }}>
              {r.rows.map((x, i) => {
                const [word, icon, color] = LOOK[x.verdict];
                const up = x.verdict === 'improved';
                return (
                  <View key={x.id} style={[st.row, i > 0 && st.rule]} accessible accessibilityLabel={`${x.name}, ${word}${x.delta ? `, ${x.delta}` : ''}. ${x.now}. ${x.was ? `Last time ${x.was}` : ''}`}>
                    <View style={[st.dot, { backgroundColor: up ? C.yellow : C.fill }]}><Icon d={icon} color={up ? C.black : color} /></View>
                    <View style={{ flex: 1 }}>
                      <T weight="600" line={1.25}>{x.name}</T>
                      {!!x.now && <T size={15} color={C.soft}>{x.now}</T>}
                      {!!x.was && <T size={15} color={C.dim}>Last time {x.was}</T>}
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <T weight="700" color={color}>{x.delta || word}</T>
                      {!!x.delta && <T size={15} color={C.mute}>{x.record ? 'New record' : word}</T>}
                    </View>
                  </View>
                );
              })}
            </View>
            <View style={st.facts}>
              <View style={{ flex: 1.7 }}>
                <T size={15} color={C.mute}>Lifted</T><T size={19} weight="700">{thousands(r.total)} kg</T>
                {r.before && <T size={13} color={C.mute}>{gap === 0 ? 'Same as last time' : `${gap > 0 ? '+' : '−'}${thousands(Math.abs(gap))} kg on last time`}</T>}
              </View>
              <View style={{ flex: 1 }}><T size={15} color={C.mute}>Time</T><T size={19} weight="700">{r.minutes} min</T></View>
              <View style={{ flex: 0.9 }}><T size={15} color={C.mute}>Records</T><T size={19} weight="700">{r.records}</T></View>
            </View>
          </>
        )}
        {!done && <T color={C.mute} style={{ marginTop: 6 }}>Log a set or tick an exercise, and you see here how it compares with last time.</T>}
        <View style={{ alignItems: 'center', marginTop: 8 }}>
          {saved && !busy && <Link label="Carry on with this workout" onPress={goOn} />}
          <Link danger label={sure ? 'Tap again to delete it for good' : 'Delete this workout'} onPress={remove} />
        </View>
      </ScrollView>
      <View style={{ paddingTop: 10, paddingBottom: foot }}>
        {done > 0 && !saved ? <Big label="Save workout" onPress={save} /> : <Big quiet label={saved ? 'Done' : 'Back to the workout'} onPress={() => router.back()} />}
      </View>
    </Sheet>
  );
}

const st = StyleSheet.create({
  tile: { flex: 1, padding: 12, borderRadius: 20, backgroundColor: C.wash },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 76, paddingVertical: 8 },
  rule: { borderTopWidth: 1, borderTopColor: C.fill },
  dot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  facts: { flexDirection: 'row', gap: 14, marginTop: 8, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 20, backgroundColor: C.wash },
});
