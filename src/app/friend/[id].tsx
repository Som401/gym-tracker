import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { type LiftScore, me, rankAt, versus } from '../../data/board.ts';
import { RANKS } from '../../data/body.ts';
import { removeFriend, useFriends } from '../../data/friends.ts';
import { monthName, monthOf } from '../../data/stats.ts';
import { useQuery, useToday } from '../../data/store.ts';
import { Badge, EXAMPLE, Pin, RankBar } from '../../ui/friends';
import { Link, Sheet, T, useFoot } from '../../ui/kit';
import { C } from '../../ui/theme';

export default function Friend() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const today = useToday();
  const { board } = useFriends(today);
  const mine = useQuery((db) => me(db, today), [today]);
  const [sure, setSure] = useState(false);
  const [problem, setProblem] = useState(false);
  const foot = useFoot();
  const them = board?.friends.find((f) => f.id === id);
  if (!board || !them) return null;

  const v = versus(mine, them);
  const you = { ...mine, mine: true };
  const other = { ...them, mine: false };
  const facts: [string, number | null, number | null][] = [
    ['Workouts this week', mine.week!.done, them.week?.done ?? null],
    ['Full weeks in a row', mine.week!.streak, them.week?.streak ?? null],
    [`Records in ${monthName(monthOf(today))}`, mine.records, them.records],
  ];
  const secret = them.lifts.length > 0 && them.lifts.every((l) => l.kg === null);
  const text = (l: LiftScore | null) => (!l ? '–' : l.kg ? `${l.kg} kg` : RANKS[rankAt(l.score)]);
  const remove = () => {
    if (!sure) { setSure(true); return; }
    removeFriend(id).then(() => router.back(), () => setProblem(true));
  };
  const rank = (score: number | null) => <T size={15} weight="600" numberOfLines={1}>{score === null ? 'No rank' : RANKS[rankAt(score)]}</T>;

  return (
    <Sheet title={`You and ${them.name}`} sub="Side by side, lift by lift" note={EXAMPLE} onClose={() => router.back()}>
      <ScrollView style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: foot }} showsVerticalScrollIndicator={false}>
        <View style={st.top}>
          <View style={st.side}><Badge who={you} size={60} />{rank(mine.score)}</View>
          <View style={{ flex: 1, alignItems: 'center' }}>
            {v.compared > 0 && <T size={36} weight="700" line={1.1} numberOfLines={1}>{v.ahead} to {v.behind}</T>}
            <T size={15} color={C.mute} style={{ textAlign: 'center' }}>{v.say}</T>
          </View>
          <View style={st.side}><Badge who={other} size={60} />{rank(them.score)}</View>
        </View>

        <View style={st.facts}>
          {facts.map(([name, a, b], i) => (
            <View key={name} style={[st.fact, i > 0 && st.rule]} accessible accessibilityLabel={`${name}: you ${a ?? 'none'}, ${them.name} ${b ?? 'not shared'}`}>
              <T weight="700" color={(a ?? 0) >= (b ?? 0) ? C.white : C.dim} style={{ width: 44 }}>{a ?? '–'}</T>
              <T size={15} weight="600">{name}</T>
              <T weight="700" color={(b ?? -1) >= (a ?? 0) ? C.white : C.dim} style={{ width: 44, textAlign: 'right' }}>{b ?? '–'}</T>
            </View>
          ))}
        </View>

        <View style={{ marginTop: 8 }}>
          {v.rows.map((r) => {
            const [a, b] = [r.mine?.score ?? -1, r.theirs?.score ?? -1];
            return (
              <View key={r.id} style={{ paddingTop: 14, paddingBottom: 6 }} accessible
                accessibilityLabel={`${r.name}: you ${r.mine ? RANKS[rankAt(a)] : 'not done'}, ${them.name} ${r.theirs ? RANKS[rankAt(b)] : 'not done'}`}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                  <T weight="700" numberOfLines={1} color={a >= b ? C.white : C.dim} style={{ width: 104 }}>{text(r.mine)}</T>
                  <T size={15} weight="600" line={1.25} style={{ flex: 1, textAlign: 'center' }}>{r.name}</T>
                  <T weight="700" numberOfLines={1} color={b >= a ? C.white : C.dim} style={{ width: 104, textAlign: 'right' }}>{text(r.theirs)}</T>
                </View>
                <View style={{ height: 61, marginTop: 8 }}>
                  <RankBar height={7} top={27} />
                  {r.theirs && <Pin who={other} score={b} up={false} size={24} stem={11} height={61} />}
                  {r.mine && <Pin who={you} score={a} up size={24} stem={11} height={61} />}
                </View>
              </View>
            );
          })}
        </View>
        {!mine.lifts.length && <T size={15} color={C.mute} line={1.4} style={{ marginTop: 10 }}>Your lifts join in once you have saved a main lift, and your bodyweight and sex are in your profile.</T>}
        {v.rows.length > 0 && <T size={15} color={C.mute} line={1.4} style={{ marginTop: 14 }}>{secret ? `${them.name} keeps kilos private. ` : ''}Each pin is placed for that person’s own bodyweight, so fewer kilos can still rank higher.</T>}
        {board.canRemove && <View style={{ alignItems: 'flex-start', marginTop: 10, marginLeft: -4 }}><Link danger label={sure ? `Tap again to remove ${them.name}` : `Remove ${them.name} from the board`} onPress={remove} /></View>}
        {problem && <T size={15} color={C.below}>That didn’t work. Check your connection and try again.</T>}
      </ScrollView>
    </Sheet>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingTop: 4 },
  side: { width: 98, alignItems: 'center', gap: 5 },
  facts: { marginTop: 16, paddingHorizontal: 16, paddingVertical: 2, borderRadius: 20, backgroundColor: C.wash },
  fact: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rule: { borderTopWidth: 1, borderTopColor: C.fill },
});
