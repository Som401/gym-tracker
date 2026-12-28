import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Share as ShareSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { connected, fillBoard, inviteCode, useFriends } from '../data/friends.ts';
import { useToday } from '../data/store.ts';
import { EXAMPLE } from '../ui/friends';
import { Big, Sheet, T, useFoot } from '../ui/kit';
import { C } from '../ui/theme';

const spaced = (code: string) => `${code.slice(0, 3)} ${code.slice(3)}`;

export default function Invite() {
  const today = useToday();
  const { board } = useFriends(today);
  const { width, height } = useWindowDimensions();
  const [code, setCode] = useState<string | null>(null);
  const [problem, setProblem] = useState(false);
  const foot = useFoot();
  const load = () => { setProblem(false); inviteCode().then(setCode, () => setProblem(true)); };
  useEffect(load, []);
  const size = Math.min(340, width - 40, height - 380);
  const some = !!board?.friends.length;

  const send = async () => {
    if (!connected) { await fillBoard(); router.back(); return; }
    if (!code) { load(); return; }
    /* Closing the share sheet without choosing anything is fine too. */
    try { await ShareSheet.share({ message: `Join my board in Gym tracker with the code ${spaced(code)}. It works for 7 days.` }); } catch { /* nothing to undo */ }
  };

  return (
    <Sheet title="Invite friends" sub={connected ? 'They join your board with this code' : 'This is how inviting will look'} note={EXAMPLE} onClose={() => router.back()}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessible accessibilityLabel={connected ? `Your board code is ${code ?? 'loading'}` : 'Example code, it does not work'}>
          <Svg width={size} height={size} viewBox="0 0 340 340" style={{ position: 'absolute' }}>
            <Defs><LinearGradient id="disc" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#FFF" stopOpacity={0.22} /><Stop offset="0.5" stopColor="#FFF" stopOpacity={0} /><Stop offset="1" stopColor="#000" stopOpacity={0.38} /></LinearGradient></Defs>
            <Circle cx={170} cy={170} r={168} fill="#2B2B30" /><Circle cx={170} cy={170} r={168} fill="url(#disc)" />
            <Circle cx={170} cy={170} r={160} fill="none" stroke={C.yellow} strokeWidth={5} />
            <Circle cx={170} cy={170} r={134} fill="none" stroke="#000" strokeOpacity={0.4} strokeWidth={4} /><Circle cx={170} cy={170} r={131} fill="none" stroke="#FFF" strokeOpacity={0.08} strokeWidth={2} />
            <Circle cx={170} cy={170} r={106} fill="#131316" stroke="#5F5F67" strokeWidth={2.5} />
          </Svg>
          <T size={15} weight="600" color={C.mute} maxFontSizeMultiplier={1}>{connected ? 'Your code' : 'Example code'}</T>
          <T size={46 * (size / 340)} weight="700" color={connected ? C.white : C.dim} maxFontSizeMultiplier={1}>{code ? spaced(code) : '··· ···'}</T>
        </View>
      </View>
      <View style={{ paddingTop: 10, paddingBottom: foot }}>
        <T size={15} color={problem ? C.below : C.mute} line={1.35} accessibilityLiveRegion="polite" style={{ textAlign: 'center', marginBottom: 14 }}>
          {problem ? 'No code yet. Check your connection and try again.' : connected ? 'It works for 7 days, on iPhone and Android.' : 'Nobody can join with this code yet. Real codes come once the board is connected.'}
        </T>
        {connected ? <Big label={problem ? 'Try again' : 'Send the code'} onPress={send} disabled={!code && !problem} />
          : <Big label={some ? 'Bring all example friends back' : 'Add the example friends'} onPress={send} />}
      </View>
    </Sheet>
  );
}
