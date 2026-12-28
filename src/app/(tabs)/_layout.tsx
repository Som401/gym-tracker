import { Tabs } from 'expo-router';
import { TabBar } from '../../ui/TabBar';
import { C } from '../../ui/theme';

export default function TabsLayout() {
  return (
    <Tabs tabBar={(p) => <TabBar index={p.state.index} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.page } }}>
      <Tabs.Screen name="index" options={{ title: 'Today' }} />
      <Tabs.Screen name="routines" options={{ title: 'Routines' }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress' }} />
      <Tabs.Screen name="friends" options={{ title: 'Friends' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
