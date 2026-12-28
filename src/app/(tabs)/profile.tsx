import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RANKS, RANK_COLORS, type Level, age, closest, liftsFor, muscleSets, overall, person, rankOf, ranks, saveWeight } from '../../data/body.ts';
import { shareSettings, sharedList } from '../../data/board.ts';
import { MONTHS, fromKey } from '../../data/dates.ts';
import { connected, useFriends } from '../../data/friends.ts';
import { MUSCLE_NAMES, many } from '../../data/logic.ts';
import { sessions } from '../../data/stats.ts';
import { sampling, useQuery, useStore, useToday, write } from '../../data/store.ts';
import type { Muscle } from '../../data/types.ts';
import { Figure } from '../../ui/Figure';
import { H2, I, Icon, Link, Ring, Round, Segmented, T, Tap, s } from '../../ui/kit';
import { C } from '../../ui/theme';

const ALL = Object.keys(MUSCLE_NAMES) as Muscle[];
/* trained, but no lift gives it a rank yet */
const PLAIN = '#A8A8B0';
const listed = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0]);
const edit = () => router.push('/about');

export default function Profile() {
  const { top } = useSafeAreaInsets();
  const width = useWindowDimensions().width;
  const today = useToday();
  const me = useQuery(person, []);
  const list = useQuery(sessions, []);
  const ranked = useQuery((db) => ranks(db, me), [me]);
  const [week, setWeek] = useState(true);
  const [muscle, setMuscle] = useState<Muscle>('chest');
  const sets = useQuery((db) => muscleSets(db, list, today, week), [list, today, week]);
  const { board } = useFriends(today);
  const share = useQuery(shareSettings, []);
  const sample = useStore(sampling);
  const known = me.sex !== null && me.weight !== null;
  const all = overall(ranked);
  const near = closest(ranked);

  const colors = useMemo(() => {
    const out: Partial<Record<Muscle, string>> = {};
    for (const m of ALL) { const r = rankOf(m, ranked); if (sets[m]) out[m] = r ? RANK_COLORS[r.rank] : PLAIN; }
    return out;
  }, [sets, ranked]);
  const pick = useCallback((m: Muscle) => setMuscle(m), []);
  const say = (side: string) => `${side} of the body. ${ALL.map((m) => { const r = rankOf(m, ranked); return `${MUSCLE_NAMES[m]}: ${!sets[m] ? 'not trained' : r ? RANKS[r.rank] : 'trained'}`; }).join(', ')}`;
  const resting = ALL.filter((m) => !sets[m]).map((m) => MUSCLE_NAMES[m].toLowerCase());
  const figure = Math.min(163, (width - 32 - 32) / 2);
  const mine = rankOf(muscle, ranked);
  const bump = (by: number) => () => { if (me.weight) write((db) => saveWeight(db, me.weight! + by)); else edit(); };
  const first = list[0] && fromKey(list[0].day);

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: top + 11, paddingHorizontal: 16, paddingBottom: 190 }} showsVerticalScrollIndicator={false}>
      <Tap style={st.head} scale={0.98} onPress={edit} accessibilityLabel={`${me.name || 'Your details'}, edit`}>
        <Ring size={64} width={5} share={all?.share ?? 0} color={all ? RANK_COLORS[all.rank] : C.track}>
          <View style={st.face}>
            {me.name ? <T size={26} weight="700" maxFontSizeMultiplier={1}>{[...me.name][0].toUpperCase()}</T> : <Icon box={26} size={28} width={2.2} color={C.mute} d="M13 13a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9zM4.500 22c1-4 4.500-6 8.500-6s7.500 2 8.500 6" />}
          </View>
        </Ring>
        <View style={{ flex: 1 }}>
          <T size={32} weight="700" numberOfLines={1} adjustsFontSizeToFit>{me.name || 'Profile'}</T>
          {all ? <Rank rank={all.rank} after=" overall" /> : <T weight="600" color={C.yellow}>{known ? 'Edit your details' : 'Add your details'}</T>}
        </View>
        {all && <Icon d={I.pencil} size={18} width={1.6} color="#8E8E96" />}
      </Tap>

      <View style={[s.card, st.facts]}>
        <Fact width={58} name="Age" value={me.birthDate ? String(age(me.birthDate, today)) : '–'} />
        <Fact width={82} name="Height" value={me.height ? `${me.height} cm` : '–'} />
        <View style={{ flex: 1 }}><Fact name="Bodyweight" value={me.weight ? `${me.weight} kg` : 'Add it'} /></View>
        <Round size={44} icon={I.minus} label="Lower bodyweight" onPress={bump(-0.5)} />
        <View style={{ width: 8 }} />
        <Round size={44} icon={I.plus} label="Raise bodyweight" onPress={bump(0.5)} />
      </View>

      <View style={[s.card, st.body]}>
        <Segmented options={[[1, 'This week'], [0, 'All time']]} value={week ? 1 : 0} onChange={(v) => setWeek(v === 1)} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 }}>
          <Figure side="front" width={figure} colors={colors} picked={muscle} onPick={pick} label={say('Front')} />
          <Figure side="back" width={figure} colors={colors} picked={muscle} onPick={pick} label={say('Back')} />
        </View>
        <View style={{ flexDirection: 'row', gap: 4, marginTop: 16 }}>
          {RANKS.map((name, i) => (
            <View key={name} style={{ flexGrow: 1 }}>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: RANK_COLORS[i] }} />
              <T size={12} weight="600" color={C.mute} maxFontSizeMultiplier={1} style={{ marginTop: 4 }}>{name}</T>
            </View>
          ))}
        </View>
        <View style={st.panel}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <T size={19} weight="700">{MUSCLE_NAMES[muscle]}</T>
            {mine ? <Rank size={15} rank={mine.rank} /> : <T size={15} weight="600" color={C.mute}>No rank yet</T>}
          </View>
          <T size={15} color={C.mute}>{sets[muscle] ? many(sets[muscle], 'set') : 'No sets'} {week ? 'this week' : 'so far'}</T>
          {mine && <Ladder at={mine} edge="#2A2A2F" style={{ marginTop: 13, marginBottom: 11 }} />}
          <T size={15} line={1.35} color={C.soft} style={!mine && { marginTop: 8 }}>
            {mine ? `${mine.name} at about ${mine.max} kg for one rep.${mine.more ? ` Add ${mine.more} kg to reach ${RANKS[mine.rank + 1]}.` : ''}`
              : !liftsFor(muscle).length ? 'No lift ranks this muscle, so it turns grey when you train it.'
                : !known ? 'Add your bodyweight and sex to see your ranks.' : `Do the ${listed(liftsFor(muscle)).toLowerCase()} to get a rank here.`}
          </T>
        </View>
        {week && <T size={15} line={1.35} color={C.mute} style={{ marginTop: 12, marginHorizontal: 2 }}>{resting.length === ALL.length ? 'Nothing trained yet this week.' : resting.length ? `Not trained yet this week: ${listed(resting)}.` : 'You trained every muscle group this week.'}</T>}
      </View>

      <H2>Your strength ranks</H2>
      {ranked.length > 0 ? (
        <>
          <T size={15} color={C.mute} style={{ marginHorizontal: 4, marginBottom: 10, marginTop: -4 }}>{near ? `Closest rank-up: ${near.name.toLowerCase()}, ${near.more} kg to ${RANKS[near.rank + 1]}` : 'You are Elite in every lift you do.'}</T>
          <View style={[s.card, { paddingHorizontal: 16, paddingVertical: 4 }]}>
            {ranked.map((r) => (
              <View key={r.lift} style={{ paddingTop: 13, paddingBottom: 15 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }}>
                  <View style={{ flex: 1 }}><T weight="600">{r.name}</T><T size={15} color="#B4B4BC">{RANKS[r.rank]}{r.more ? `, ${r.more} kg to ${RANKS[r.rank + 1]}` : ''}</T></View>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}><T size={22} weight="700">{r.max}</T><T size={15} weight="600" color="#B4B4BC">kg</T></View>
                </View>
                <Ladder at={r} edge={C.card} />
              </View>
            ))}
          </View>
          <T size={13} line={1.45} color={C.dim} style={{ marginHorizontal: 4, marginTop: 12 }}>The kilos are one-rep maxes, estimated from your best sets. The ranks are this app's own rough guide for {me.sex === 'female' ? 'women' : 'men'} at your bodyweight, not an official table.</T>
        </>
      ) : (
        <View style={[s.card, { padding: 18 }]}>
          <T color={C.mute}>{known ? 'Save a workout with a bench press, squat, deadlift or another main lift, and its rank shows here.' : 'Add your bodyweight and sex, and your main lifts get a rank from Beginner to Elite.'}</T>
          {!known && <View style={{ alignItems: 'flex-start' }}><Link label="Add your details" onPress={edit} /></View>}
        </View>
      )}

      <H2>Your workouts</H2>
      <View style={s.card}>
        <Go name="History" sub={first ? `${many(list.length, 'workout')} since ${first.getDate()} ${MONTHS[first.getMonth()]}` : 'No workouts yet'} onPress={() => router.navigate({ pathname: '/progress', params: { view: 'calendar' } })} />
        <View style={{ height: 1, marginLeft: 18, backgroundColor: C.line }} />
        <Go name="Sharing with friends" sub={!board ? 'Nothing is shared' : connected ? sharedList(share) : 'Example board, nothing is sent'} onPress={() => (board ? router.push('/sharing') : router.navigate('/friends'))} />
        <View style={{ height: 1, marginLeft: 18, backgroundColor: C.line }} />
        <Go name="Export and backup" sub="A file you can keep or send" onPress={() => router.push('/export')} />
        <View style={{ height: 1, marginLeft: 18, backgroundColor: C.line }} />
        <Go name="Sample data" sub={sample ? 'On. Your own workouts are hidden' : 'Try the app with invented workouts'} onPress={() => router.push('/sample')} />
      </View>
    </ScrollView>
  );
}

const Fact = ({ name, value, width }: { name: string; value: string; width?: number }) => (
  <View style={{ width }}><T size={13} weight="600" color={C.dim} maxFontSizeMultiplier={1.1}>{name}</T><T weight="600" numberOfLines={1} maxFontSizeMultiplier={1.1}>{value}</T></View>
);

const Rank = ({ rank, size = 17, after = '' }: { rank: number; size?: number; after?: string }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: RANK_COLORS[rank] }} /><T size={size} weight="600" color={C.soft}>{RANKS[rank]}{after}</T></View>
);

function Ladder({ at, edge, style }: { at: Level; edge: string; style?: object }) {
  return (
    <View style={[{ flexDirection: 'row', gap: 3, height: 8 }, style]} aria-hidden>
      {RANK_COLORS.map((c, i) => <View key={c} style={{ flex: 1, borderRadius: 4, backgroundColor: c, opacity: i <= at.rank ? 1 : 0.28 }} />)}
      <View style={[st.pin, { left: `${at.place * 100}%`, borderColor: edge }]} />
    </View>
  );
}

const Go = ({ name, sub, onPress }: { name: string; sub: string; onPress: () => void }) => (
  <Tap style={st.go} scale={0.99} onPress={onPress}><View style={{ flex: 1 }}><T weight="600">{name}</T><T size={15} color="#B4B4BC">{sub}</T></View><Icon d={I.chevron} color="#8E8E96" /></Tap>
);

const st = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 4 },
  face: { width: 54, height: 54, borderRadius: 27, backgroundColor: C.raised, alignItems: 'center', justifyContent: 'center' },
  facts: { flexDirection: 'row', alignItems: 'center', marginTop: 14, paddingVertical: 8, paddingLeft: 18, paddingRight: 8, borderRadius: 22 },
  body: { marginTop: 12, paddingTop: 12, paddingHorizontal: 16, paddingBottom: 16 },
  panel: { marginTop: 14, padding: 14, borderRadius: 18, backgroundColor: '#2A2A2F' },
  pin: { position: 'absolute', top: -4, width: 16, height: 16, marginLeft: -8, borderRadius: 8, borderWidth: 3, backgroundColor: C.white },
  go: { minHeight: 66, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center' },
});
