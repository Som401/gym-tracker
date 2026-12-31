import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Board, type Line, type Share, bestLift, byStrength, byWeek, liftName, lines, me, myEvents, news, nth, placeOf, rankAt, shareSettings, sharedList, weekHint } from '../../data/board.ts';
import { RANKS, RANK_COLORS } from '../../data/body.ts';
import { holders, standings } from '../../data/compete.ts';
import { addDays, dayKey, fromKey, longDay, weekdayOf } from '../../data/dates.ts';
import { cheer, connected, refresh, useFriends } from '../../data/friends.ts';
import { many } from '../../data/logic.ts';
import { useQuery, useToday } from '../../data/store.ts';
import { Badge, GroupBar, Notice, Pin, RankBar, WeekBar } from '../../ui/friends';
import { AboveKeyboard, Big, H2, I, Icon, Link, Segmented, T, Tap, s } from '../../ui/kit';
import { C } from '../../ui/theme';

export default function Friends() {
  const { top } = useSafeAreaInsets();
  const today = useToday();
  const { board, loaded, failed } = useFriends(today);
  return (
    <AboveKeyboard>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: top + 8, paddingHorizontal: 16, paddingBottom: 190 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={st.title}>
          <T size={36} weight="700" accessibilityRole="header">Friends</T>
          {board && <Link label="Invite" onPress={() => router.push('/invite')} />}
        </View>
        {failed && <View style={{ alignItems: 'flex-start', paddingHorizontal: 4 }}><T size={15} color={C.below}>The board can’t be reached right now.</T><Link label="Try again" onPress={refresh} /></View>}
        {loaded && (board ? <OnBoard board={board} today={today} /> : !failed && <NoBoard />)}
      </ScrollView>
    </AboveKeyboard>
  );
}

function NoBoard() {
  const [joining, setJoining] = useState(false);
  const [code, setCode] = useState('');
  const ready = code.length === 6;
  return (
    <>
      <View style={{ marginTop: 18, marginHorizontal: -16 }}><GroupBar total={18} mine={5} height={150} /></View>
      <T size={28} weight="700" style={st.edge}>Train together, wherever you are</T>
      <T color={C.soft} line={1.4} style={{ marginTop: 8, marginHorizontal: 4 }}>See who keeps to their week and who climbs the ranks. Your sets, notes and bodyweight stay on this phone.</T>
      {!connected && !joining && <Notice title="Not connected yet">You can look around with made-up friends. Real friends can’t join yet, and nothing leaves this phone.</Notice>}
      <Big label={connected ? 'Start a board' : 'Start an example board'} quiet={joining} onPress={() => router.push('/sharing?ask=start')} style={{ marginTop: 20 }} />
      {!joining ? <Big quiet label="Join with a code" onPress={() => setJoining(true)} style={{ marginTop: 10 }} /> : (
        <View style={{ marginTop: 16 }}>
          <T size={15} weight="600" color={C.mute} style={{ marginBottom: 6 }}>Code from your friend, 6 digits</T>
          <TextInput value={code} onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" autoFocus autoComplete="off" accessibilityLabel="Code from your friend" style={st.code} />
          {!connected && <T size={15} color={C.mute} style={{ marginTop: 8 }}>Codes can’t be checked yet, so any 6 digits open the example board.</T>}
          <Big label="Continue" disabled={!ready} onPress={() => router.push(`/sharing?ask=join&code=${code}`)} style={{ marginTop: 10 }} />
        </View>
      )}
    </>
  );
}

function OnBoard({ board, today }: { board: Board; today: string }) {
  const [week, setWeek] = useState(true);
  const mine = useQuery((db) => me(db, today), [today]);
  const share = useQuery(shareSettings, []);
  const from = dayKey(addDays(fromKey(today), -7));
  const events = useQuery((db) => myEvents(db, today, from), [today]);
  const all = lines(mine, board.friends);
  const alone = !board.friends.length;
  const order = week ? byWeek(all) : byStrength(all);
  const place = placeOf(order);
  const above = order[place - 1];
  const total = all.reduce((a, x) => a + (x.week?.done ?? 0), 0);
  const lately = news(events, board.events, (id) => board.friends.find((f) => f.id === id)?.name ?? 'A friend');

  const hint = alone ? 'Invite a friend to compare.'
    : week ? weekHint(all, weekdayOf(fromKey(today)) === 6)
      : mine.score === null ? 'Your place shows once your main lifts have a rank.' : above ? `${above.name} is next. Adjusted for bodyweight.` : 'Adjusted for bodyweight.';

  return (
    <>
      {!connected && <Notice title="Example friends">They are made up, and nothing you do here is sent. Your own line is real.</Notice>}
      <Competition all={all} alone={alone} />
      <View style={{ marginTop: 12 }}><Segmented solid options={[[1, 'This week'], [0, 'Strength']]} value={week ? 1 : 0} onChange={(v) => setWeek(v === 1)} /></View>

      {week ? (
        <View style={[s.card, { marginTop: 12, paddingTop: 15, paddingBottom: 8 }]}>
          <View style={{ paddingHorizontal: 18 }}>
            <T size={21} weight="700">{many(total, 'workout')} {alone ? 'this week' : 'together'}</T>
            <T size={15} color={C.mute}>{alone ? 'Yours so far' : `This week, ${mine.week!.done} of them yours`}</T>
          </View>
          <View style={{ marginTop: 4 }}><GroupBar total={total} mine={mine.week!.done} height={126} /></View>
        </View>
      ) : <Ladder all={all} />}

      <View style={[s.card, { marginTop: 12, paddingTop: 14, paddingBottom: 6 }]}>
        <View style={{ paddingHorizontal: 18, paddingBottom: 8 }}>
          <T size={21} weight="700">{alone ? 'Just you so far' : !week && mine.score === null ? 'No rank yet' : `You’re ${nth(place)}`}</T>
          <T size={15} color={C.mute}>{hint}</T>
        </View>
        {order.map((x, i) => <Person key={x.id} x={x} place={i + 1} week={week} share={share} />)}
      </View>

      {lately.length > 0 && (
        <>
          <H2>Lately</H2>
          <View style={s.card}>
            {lately.map((n, i) => {
              const who = all.find((x) => (n.friend ? x.id === n.friend : x.mine))!;
              return (
                <View key={n.key} style={[st.news, i > 0 && st.rule]}>
                  <Badge who={who} size={42} />
                  <View style={{ flex: 1 }}><T weight="600" line={1.25}>{n.text}</T><T size={15} color="#B4B4BC">{ago(n.day, today)}</T></View>
                  {n.friend && (
                    <Tap onPress={() => cheer(n.key, !n.cheered).catch(refresh)} accessibilityState={{ selected: n.cheered }} accessibilityLabel={`${n.cheered ? 'Take back your cheer for' : 'Cheer for'} ${who.name}`}
                      style={{ ...st.cheer, backgroundColor: n.cheered ? C.yellow : C.fill }}>
                      <T size={15} weight="600" color={n.cheered ? C.black : C.white}>{n.cheered ? 'Cheered' : 'Cheer'} {n.cheers}</T>
                    </Tap>
                  )}
                </View>
              );
            })}
          </View>
        </>
      )}

      <Tap style={{ ...s.card, ...st.go }} scale={0.99} onPress={() => router.push('/sharing')}>
        <View style={{ flex: 1 }}><T weight="600">What you share</T><T size={15} color="#B4B4BC">{sharedList(share)}</T></View><Icon d={I.chevron} color="#8E8E96" />
      </Tap>
    </>
  );
}

/* The way into the competition, with my place in all five lifts together. */
function Competition({ all, alone }: { all: Line[]; alone: boolean }) {
  const place = standings(all, 'total', 'kilos').find((e) => e.who.mine)!.place;
  const first = holders(all, 'kilos').filter((h) => h.who.some((w) => w.mine)).length;
  const sub = alone ? 'Squat, deadlift, bench, shoulder press and row' : place === null ? 'Do one of the big five lifts to join in' : `You’re ${nth(place - 1)}${first ? `, and first in ${many(first, 'lift')}` : ' in the big five'}`;
  return (
    <Tap style={{ ...s.card, ...st.go, minHeight: 76, gap: 14 }} scale={0.99} onPress={() => router.push('/compete')}>
      <View style={st.cup}><Icon d={I.cup} size={24} color={C.black} width={1.4} /></View>
      <View style={{ flex: 1 }}><T size={19} weight="700">Competition</T><T size={15} color="#B4B4BC">{sub}</T></View><Icon d={I.chevron} color="#8E8E96" />
    </Tap>
  );
}

function ago(day: string, today: string) {
  if (day === today) return 'Today';
  return day === dayKey(addDays(fromKey(today), -1)) ? 'Yesterday' : longDay(fromKey(day));
}

/* Everyone on the ladder from Beginner to Elite. */
function Ladder({ all }: { all: Line[] }) {
  const list = all.filter((x) => x.score !== null).sort((a, b) => a.score! - b.score!);
  return (
    <View style={[s.card, { marginTop: 12, paddingVertical: 18, paddingHorizontal: 30 }]}>
      <View style={{ height: 74 }} accessible accessibilityRole="image" accessibilityLabel={list.map((x) => `${x.mine ? 'You' : x.name}: ${RANKS[rankAt(x.score!)]}`).join(', ')}>
        <RankBar height={12} top={31} wide={12} />
        {list.map((x, i) => <Pin key={x.id} who={x} score={x.score!} up={i % 2 === 0} size={30} stem={8} height={74} />)}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, marginHorizontal: -12 }}>
        {['Beginner', 'Intermediate', 'Elite'].map((x) => <T key={x} size={13} weight="600" color={C.mute} maxFontSizeMultiplier={1}>{x}</T>)}
      </View>
    </View>
  );
}

function Person({ x, place, week, share }: { x: Line; place: number; week: boolean; share: Share }) {
  const hidden = x.mine && !(week ? share.weeks : share.ranks);
  const rank = x.score === null ? null : rankAt(x.score);
  const best = bestLift(x);
  const sub = hidden ? 'Hidden from friends' : week
    ? !x.week ? 'Doesn’t share this' : x.week.done >= x.week.plan ? `All ${x.week.plan} done` : `${x.week.done} of ${many(x.week.plan, 'workout')}`
    : rank === null ? (x.mine ? 'No rank yet' : 'Doesn’t share this') : RANKS[rank];
  return (
    <Tap scale={0.99} style={{ ...st.person, backgroundColor: x.mine ? '#303036' : 'transparent' }} onPress={() => router.push(x.mine ? '/sharing' : `/friend/${x.id}`)}
      accessibilityLabel={`${place}. ${x.mine ? 'You' : x.name}, ${sub}. ${x.mine ? 'Choose what you share' : 'Compare'}`}>
      <T weight="700" color={C.mute} maxFontSizeMultiplier={1} style={{ width: 20, textAlign: 'center' }}>{place}</T>
      <Badge who={x} size={42} />
      <View style={{ flex: 1 }}>
        <T weight="600" line={1.25} numberOfLines={1}>{x.mine ? 'You' : x.name}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {!week && rank !== null && !hidden && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: RANK_COLORS[rank] }} />}
          <T size={15} color={C.mute} numberOfLines={1} style={{ flexShrink: 1 }}>{sub}</T>
        </View>
      </View>
      {week ? x.week && <WeekBar week={x.week} mine={x.mine} /> : best && !hidden && <T size={13} color="#B4B4BC" style={{ width: 118, textAlign: 'right' }}>Best at {liftName(best).toLowerCase()}</T>}
    </Tap>
  );
}

const st = StyleSheet.create({
  title: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  edge: { marginTop: 18, marginHorizontal: 4 },
  code: { height: 58, paddingHorizontal: 18, borderWidth: 1, borderColor: '#7C7C85', borderRadius: 18, backgroundColor: C.wash, color: C.white, fontSize: 26, fontWeight: '700', letterSpacing: 3 },
  person: { minHeight: 64, paddingLeft: 9, paddingRight: 14, flexDirection: 'row', alignItems: 'center', gap: 11 },
  news: { minHeight: 76, paddingVertical: 10, paddingLeft: 16, paddingRight: 14, flexDirection: 'row', alignItems: 'center', gap: 11 },
  rule: { borderTopWidth: 1, borderTopColor: C.line },
  cheer: { minHeight: 44, paddingHorizontal: 15, borderRadius: 22, justifyContent: 'center' },
  cup: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.yellow, alignItems: 'center', justifyContent: 'center' },
  go: { marginTop: 12, minHeight: 66, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center' },
});
