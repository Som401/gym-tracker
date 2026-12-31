import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, type ScrollViewInstance, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, LinearTransition, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { lines, me, nth, shareSettings } from '../data/board.ts';
import { type By, type Entry, type EventId, EVENTS, gap, holders, standings, unit } from '../data/compete.ts';
import { useFriends } from '../data/friends.ts';
import { useQuery, useToday } from '../data/store.ts';
import { Badge, EXAMPLE } from '../ui/friends';
import { Chip, Link, Segmented, Sheet, T, Tap, useFoot } from '../ui/kit';
import { C, spring } from '../ui/theme';

const TABS: [EventId, string][] = [['total', 'All five'], ...EVENTS.map((e): [EventId, string] => [e.id, e.name])];
/* People glide to their new place, without a bounce. The phone's reduced motion setting turns this off. */
const MOVE = spring(1, 0.4);
const glide = LinearTransition.springify().mass(1).damping(MOVE.damping!).stiffness(MOVE.stiffness!);
const CLEAR = 'rgba(33,33,37,0)'; /* C.sheet, see-through */
const nameOf = (e: Entry['who']) => (e.mine ? 'You' : e.name);

export default function Compete() {
  const today = useToday();
  const { board } = useFriends(today);
  const mine = useQuery((db) => me(db, today), [today]);
  const share = useQuery(shareSettings, []);
  const [event, setEvent] = useState<EventId>('total');
  const [by, setBy] = useState<By>('kilos');
  const foot = useFoot();
  const page = useRef<ScrollViewInstance>(null);
  const tabs = useRef<ScrollViewInstance>(null);
  const spots = useRef<Partial<Record<EventId, number>>>({});
  if (!board) return null;

  const all = lines(mine, board.friends);
  const list = standings(all, event, by);
  const own = list.find((e) => e.who.mine)!;
  const ranked = list.filter((e) => e.value !== null);
  /* The podium takes the first three, and the list goes on from there. */
  const podium = ranked.length > 1 ? ranked.slice(0, 3) : [];
  const rest = list.filter((e) => !podium.includes(e));
  const tick = () => { if (Platform.OS !== 'web') Haptics.selectionAsync(); };
  const open = (id: EventId) => {
    if (id === event) return;
    tick();
    setEvent(id);
    page.current?.scrollTo({ y: 0, animated: true });
    tabs.current?.scrollTo({ x: Math.max(0, (spots.current[id] ?? 0) - 60), animated: true });
  };
  const unseen = by === 'kilos' ? !share.kilos : !share.ranks;

  return (
    <Sheet title="Competition" sub="Who lifts the most in the big five" note={EXAMPLE} onClose={() => router.back()}>
      <Segmented options={[['kilos', 'Heaviest'], ['pound', 'Pound for pound']]} value={by} onChange={(v) => { if (v !== by) tick(); setBy(v); }} />
      <View style={{ marginHorizontal: -20, marginTop: 10 }}>
        <ScrollView ref={tabs} horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
          {TABS.map(([id, name]) => <View key={id} onLayout={(e) => { spots.current[id] = e.nativeEvent.layout.x; }}><Chip label={name} on={event === id} onPress={() => open(id)} /></View>)}
        </ScrollView>
        <LinearGradient pointerEvents="none" colors={[CLEAR, C.sheet]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 20 }} />
      </View>
      <View style={{ flex: 1, marginHorizontal: -20 }}>
      <ScrollView ref={page} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 18, paddingBottom: foot }} showsVerticalScrollIndicator={false}>
        <View style={{ marginHorizontal: 4, marginBottom: 18 }} accessibilityLiveRegion="polite">
          <T size={28} weight="700">{own.place === null ? 'You’re not in this one yet' : `You’re ${nth(own.place - 1)}`}</T>
          <T color={C.mute}>{own.value === null && !mine.lifts.length ? 'Save one of these lifts, and add your sex and bodyweight in your profile.' : own.value === null && event === 'total' ? 'Save a workout with one of the five lifts to join in.' : gap(list, by)}</T>
        </View>

        {podium.length > 0 && <Podium list={podium} by={by} total={event === 'total'} />}

        {rest.length > 0 && (
          <Animated.View layout={glide} style={st.card}>
            {rest.map((e, i) => <Animated.View key={e.who.id} layout={glide} entering={FadeIn.duration(200)}><Row e={e} by={by} total={event === 'total'} rule={i > 0} /></Animated.View>)}
          </Animated.View>
        )}
        {unseen && own.value !== null && (
          <View style={{ marginTop: 10, marginHorizontal: 4, alignItems: 'flex-start' }}>
            <T size={15} color={C.mute} line={1.4}>Friends can’t see your {by === 'kilos' ? 'kilos' : 'ranks'}, so you’re missing from their list.</T>
            <View style={{ marginLeft: -4 }}><Link size={15} label="Change what you share" onPress={() => router.push('/sharing')} /></View>
          </View>
        )}

        {event === 'total' && (
          <>
            <T size={19} weight="700" accessibilityRole="header" style={{ marginTop: 20, marginHorizontal: 4 }}>First in each lift</T>
            <View style={st.card}>
              {holders(all, by).map((h, i) => (
                <Tap key={h.id} scale={0.99} onPress={() => open(h.id)} style={{ ...st.lift, ...(i > 0 ? st.rule : {}) }}>
                  <View style={{ flex: 1 }}><T weight="600">{h.name}</T><T size={15} color={C.mute} numberOfLines={1}>{h.who.length ? h.who.map(nameOf).join(' and ') : 'Nobody yet'}</T></View>
                  {h.value !== null && <T weight="700" color={h.who.some((w) => w.mine) ? C.yellow : C.white}>{unit(by, h.value)}</T>}
                </Tap>
              ))}
            </View>
          </>
        )}

        <T size={15} color={C.mute} line={1.4} style={{ marginTop: 16, marginHorizontal: 4 }}>
          {by === 'kilos' ? 'Each lift is the one-rep max estimated from your best set, so 100 kg for 5 beats 105 kg for 1.' : 'Points from 0 to 100 for how strong a lift is for that person’s bodyweight and sex, so fewer kilos can still win.'}
          {event === 'total' ? (by === 'kilos' ? ' All five are added up.' : ' This is the average of all five, and a missing lift counts as 0.') : ''}
        </T>
      </ScrollView>
      <LinearGradient pointerEvents="none" colors={[C.sheet, CLEAR]} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 16 }} />
      </View>
    </Sheet>
  );
}

/* Second, first, third, as on a real podium. */
function Podium({ list, by, total }: { list: Entry[]; by: By; total: boolean }) {
  const order = [list[1], list[0], list[2]].filter(Boolean);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 8 }}>
      {order.map((e) => (
        <Animated.View key={e.who.id} layout={glide} entering={FadeIn.duration(200)} style={{ flex: 1, maxWidth: 120 }}>
          <Tap disabled={e.who.mine} onPress={() => router.push(`/friend/${e.who.id}`)} style={{ alignItems: 'center' }} accessibilityRole={e.who.mine ? 'text' : 'button'}
            accessibilityLabel={`${nth(e.place! - 1)}: ${nameOf(e.who)}, ${unit(by, e.value!)}${total && e.lifts < 5 ? `, ${e.lifts} of 5 lifts` : ''}`}>
            <Badge who={e.who} size={e.place === 1 ? 60 : 48} />
            <T size={15} weight="600" numberOfLines={1} style={{ marginTop: 6 }}>{nameOf(e.who)}</T>
            <T size={15} weight="700" numberOfLines={1}>{unit(by, e.value!)}</T>
            {total && e.lifts < 5 && <T size={13} color={C.mute} numberOfLines={1}>{e.lifts} of 5 lifts</T>}
            <Block place={e.place!} />
          </Tap>
        </Animated.View>
      ))}
    </View>
  );
}

/* The height follows the place, so people who are level stand level. */
function Block({ place }: { place: number }) {
  const to = [84, 60, 42][place - 1];
  const height = useSharedValue(to);
  useEffect(() => { height.value = withSpring(to, MOVE); }, [to, height]);
  const grow = useAnimatedStyle(() => ({ height: height.value }));
  return (
    <Animated.View style={[st.block, { backgroundColor: place === 1 ? C.yellow : C.track }, grow]}>
      <T size={26} weight="800" color={place === 1 ? C.black : C.white} maxFontSizeMultiplier={1}>{place}</T>
    </Animated.View>
  );
}

function Row({ e, by, total, rule }: { e: Entry; by: By; total: boolean; rule: boolean }) {
  const sub = e.hidden ? 'Keeps kilos private' : e.value === null ? 'No lift yet' : total && e.lifts < 5 ? `${e.lifts} of 5 lifts` : null;
  const body = (
    <>
      <T weight="700" color={C.mute} maxFontSizeMultiplier={1} style={{ width: 20, textAlign: 'center' }}>{e.place ?? '–'}</T>
      <Badge who={e.who} size={42} />
      <View style={{ flex: 1 }}><T weight="600" numberOfLines={1}>{nameOf(e.who)}</T>{sub && <T size={15} color={C.mute} numberOfLines={1}>{sub}</T>}</View>
      {e.value !== null && <T weight="700">{unit(by, e.value)}</T>}
    </>
  );
  const style = { ...st.row, ...(rule ? st.rule : {}), ...(e.who.mine ? { backgroundColor: C.fill } : {}) };
  return e.who.mine ? <View style={style}>{body}</View> : <Tap scale={0.99} onPress={() => router.push(`/friend/${e.who.id}`)} style={style}>{body}</Tap>;
}

const st = StyleSheet.create({
  card: { marginTop: 12, borderRadius: 22, backgroundColor: C.wash, overflow: 'hidden' },
  row: { minHeight: 64, paddingLeft: 9, paddingRight: 16, flexDirection: 'row', alignItems: 'center', gap: 11 },
  lift: { minHeight: 62, paddingVertical: 8, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rule: { borderTopWidth: 1, borderTopColor: C.fill },
  block: { alignSelf: 'stretch', marginTop: 8, borderTopLeftRadius: 14, borderTopRightRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
