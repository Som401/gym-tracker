import { Tabs } from 'expo-router';
import { sampling, useStore } from '../../data/store.ts';
import { TabBar } from '../../ui/TabBar';
import { C } from '../../ui/theme';

export default function TabsLayout() {
  /* The key makes every tab start afresh when the app goes to the sample data or back. */
  const sample = useStore(sampling);
  return (
    <Tabs key={sample ? 'sample' : 'own'} tabBar={(p) => <TabBar index={p.state.index} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.page } }}>
      <Tabs.Screen name="index" options={{ title: 'Today' }} />
      <Tabs.Screen name="routines" options={{ title: 'Routines' }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress' }} />
      <Tabs.Screen name="friends" options={{ title: 'Friends' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
