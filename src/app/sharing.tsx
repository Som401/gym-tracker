import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { type Share, setShare, shareSettings } from '../data/board.ts';
import { person, savePerson } from '../data/body.ts';
import { type JoinAnswer, connected, joinBoard, leaveBoard, shareAgain, startBoard, useFriends } from '../data/friends.ts';
import { many } from '../data/logic.ts';
import { useQuery, useToday, write } from '../data/store.ts';
import { EXAMPLE } from '../ui/friends';
import { AboveKeyboard, Big, Link, Sheet, T, Tap, useFoot } from '../ui/kit';
import { C, spring } from '../ui/theme';

const SWITCHES: [keyof Share, name: string, sub: string][] = [
  ['weeks', 'Workouts each week', 'How many you did and how many you planned'],
  ['ranks', 'Strength ranks', 'Where you stand for each lift'],
  ['kilos', 'Kilos for each lift', 'With your ranks, friends could work out your bodyweight'],
  ['records', 'New records', 'How much you improved, so friends can cheer'],
];
const ANSWERS: Record<Exclude<JoinAnswer, 'joined'>, string> = {
  wrong_code: 'This code doesn’t work. It may be older than 7 days, so ask your friend for a new one.',
  too_many_tries: 'Too many wrong codes. Try again in an hour.',
  already_on_a_board: 'You are already on a board. Leave it first to join another one.',
};
const OFFLINE = 'That didn’t work. Check your connection and try again.';

/* The switches. With `ask`, the last step before starting or joining: nothing is shared until the button is pressed. */
export default function Sharing() {
  const { ask, code = '' } = useLocalSearchParams<{ ask?: 'start' | 'join'; code?: string }>();
  const today = useToday();
  const { board } = useFriends(today);
  const share = useQuery(shareSettings, []);
  const me = useQuery(person, []);
  const [name, setName] = useState(me.name);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const foot = useFoot();
  const n = board?.friends.length ?? 0;
  const asking = !!ask && !board;

  const flip = (k: keyof Share) => { write((db) => setShare(db, k, !share[k])); if (board) shareAgain(today); };
  const go = async () => {
    setBusy(true);
    setProblem('');
    const called = name.trim();
    if (called !== me.name) write((db) => savePerson(db, { ...me, name: called }));
    try {
      if (ask === 'start') { await startBoard(called, today); router.replace('/invite'); return; }
      const answer = await joinBoard(code, called, today);
      if (answer === 'joined') { router.back(); return; }
      setProblem(ANSWERS[answer]);
    } catch { setProblem(OFFLINE); }
    setBusy(false);
  };
  const leave = () => {
    if (!sure) { setSure(true); return; }
    leaveBoard().then(() => router.back(), () => setProblem(OFFLINE));
  };

  return (
    <Sheet title="What you share" sub={asking ? 'Choose before anyone sees anything' : n ? `With ${many(n, 'friend')} on your board` : board ? 'Nobody is on your board yet' : 'You are on no board'} note={EXAMPLE} onClose={() => router.back()}>
      <AboveKeyboard>
        <ScrollView style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: asking ? 12 : foot }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {asking && (
            <>
              <T size={15} weight="600" color={C.mute} style={{ marginBottom: 6 }}>Your name on the board</T>
              <TextInput value={name} onChangeText={setName} placeholder="The name friends know you by" placeholderTextColor={C.dim} accessibilityLabel="Your name on the board" maxLength={30} returnKeyType="done" style={st.input} />
            </>
          )}
          <View style={st.list}>
            {SWITCHES.map(([k, title, sub], i) => (
              <Tap key={k} scale={0.99} onPress={() => flip(k)} accessibilityRole="switch" accessibilityState={{ checked: share[k] }} accessibilityLabel={`${title}. ${sub}`} style={{ ...st.row, ...(i > 0 ? st.rule : {}) }}>
                <View style={{ flex: 1 }}><T weight="600" line={1.25}>{title}</T><T size={15} color={C.mute}>{sub}</T></View>
                <Switch on={share[k]} />
              </Tap>
            ))}
          </View>
          <T size={19} weight="700" accessibilityRole="header" style={{ marginTop: 24, marginBottom: 8 }}>Never on the board</T>
          {['Bodyweight, age and height', 'Every set, note and routine. You can send a routine yourself, as a file', 'Your calendar and history'].map((x) => <T key={x} color={C.soft} line={1.5}>{x}</T>)}
          {board && (
            <View style={{ alignItems: 'flex-start', marginTop: 26 }}>
              <T size={15} color={C.mute} line={1.4}>{connected ? 'Leaving deletes everything you shared. Your workouts stay on this phone.' : 'Leaving clears the example friends. Your workouts stay on this phone.'}</T>
              <View style={{ marginLeft: -4 }}><Link danger label={sure ? (connected ? 'Tap again to leave and delete it' : 'Tap again to leave') : 'Leave the board'} onPress={leave} /></View>
            </View>
          )}
          {!!problem && <T size={15} weight="600" color={C.below} accessibilityLiveRegion="polite" style={{ marginTop: 14 }}>{problem}</T>}
        </ScrollView>
        {asking && (
          <View style={{ paddingTop: 10, paddingBottom: foot }}>
            <Big label={connected ? (ask === 'start' ? 'Start the board' : 'Join the board') : 'Open the example board'} disabled={busy || (connected && !name.trim())} onPress={go} />
          </View>
        )}
      </AboveKeyboard>
    </Sheet>
  );
}

function Switch({ on }: { on: boolean }) {
  const dot = useAnimatedStyle(() => ({ transform: [{ translateX: withSpring(on ? 20 : 0, spring(1, 0.28)) }] }));
  return <View style={[st.track, { backgroundColor: on ? C.yellow : C.thumb }]}><Animated.View style={[st.dot, dot]} /></View>;
}

const st = StyleSheet.create({
  input: { height: 50, marginBottom: 14, paddingHorizontal: 16, borderWidth: 1, borderColor: '#7C7C85', borderRadius: 16, backgroundColor: C.wash, color: C.white, fontSize: 17 },
  list: { marginTop: 2, borderRadius: 22, backgroundColor: C.wash, overflow: 'hidden' },
  row: { minHeight: 76, paddingVertical: 12, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 16 },
  rule: { borderTopWidth: 1, borderTopColor: C.fill },
  track: { width: 51, height: 31, padding: 2, borderRadius: 16 },
  dot: { width: 27, height: 27, borderRadius: 14, backgroundColor: C.white },
});
