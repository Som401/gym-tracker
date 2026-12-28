import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { restoreRest, skipRest } from '../data/rest.ts';
import { CASES } from '../data/sample.ts';
import { leaveSample, openSample, sampling, useStore } from '../data/store.ts';
import { Big, Link, Sheet, T, useFoot } from '../ui/kit';
import { C } from '../ui/theme';

export default function Sample() {
  const on = useStore(sampling);
  const [busy, setBusy] = useState<'open' | 'leave' | null>(null);
  const [failed, setFailed] = useState(false);
  const foot = useFoot();

  const go = (to: 'open' | 'leave') => {
    setBusy(to);
    setFailed(false);
    /* A moment first, so the button can say what is happening. */
    setTimeout(async () => {
      try {
        if (on) skipRest();
        await (to === 'open' ? openSample() : leaveSample());
        restoreRest();
        router.dismissTo('/');
      } catch { setFailed(true); }
      setBusy(null);
    }, 50);
  };

  return (
    <Sheet title="Sample data" sub={on ? 'You are looking at invented workouts' : 'Twelve weeks of invented workouts'} onClose={() => router.back()}>
      <ScrollView style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 12 }} showsVerticalScrollIndicator={false}>
        <T color={C.soft} line={1.35}>
          {on ? 'Change anything you like. Your own workouts are kept apart and nothing you do here touches them.'
            : 'Your own workouts stay as they are. They are hidden while the sample data is on, and come back when you leave it.'}
        </T>
        <T size={19} weight="700" accessibilityRole="header" style={{ marginTop: 20, marginBottom: 8, marginHorizontal: 4 }}>What is in it</T>
        <View style={{ borderRadius: 18, backgroundColor: C.wash, paddingHorizontal: 14, paddingVertical: 4 }}>
          {CASES.map(([title, text]) => (
            <View key={title} style={{ paddingVertical: 9 }}>
              <T weight="600">{title}</T>
              <T size={15} color={C.mute} line={1.3}>{text}</T>
            </View>
          ))}
        </View>
        {on && <View style={{ alignItems: 'center', marginTop: 8 }}><Link label={busy === 'open' ? 'Starting again…' : 'Start again with new sample data'} onPress={() => { if (!busy) go('open'); }} /></View>}
      </ScrollView>
      <View style={{ paddingTop: 10, paddingBottom: foot }}>
        <View accessibilityLiveRegion="polite">
          <T size={15} color={failed ? C.below : C.mute} style={{ textAlign: 'center', marginBottom: 10 }}>
            {failed ? 'That did not work. Your own workouts are safe. Try again.' : on ? 'Going back removes the sample data and your changes to it.' : 'You can remove it at any time from this page.'}
          </T>
        </View>
        {on ? <Big label={busy === 'leave' ? 'Going back…' : 'Go back to my workouts'} onPress={() => go('leave')} disabled={!!busy} />
          : <Big label={busy ? 'Filling it in…' : 'Open the sample data'} onPress={() => go('open')} disabled={!!busy} />}
      </View>
    </Sheet>
  );
}
