import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { restoreRest } from '../data/rest.ts';
import { openDb } from '../data/store.ts';
import { C } from '../ui/theme';

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync();

const modal = Platform.OS === 'web'
  ? { presentation: 'transparentModal' as const, animation: 'none' as const, contentStyle: { backgroundColor: 'transparent' } }
  : { presentation: 'modal' as const, contentStyle: { backgroundColor: C.sheet } };

/* phone.html draws a status bar and a home bar around the browser version, so leave the same room for them as on an iPhone. */
const framed = Platform.OS === 'web' && window.parent !== window;
const FRAME = { top: 47, bottom: 24, left: 0, right: 0 };

export default function Layout() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => { openDb().then(() => { restoreRest(); setReady(true); }, setError).finally(() => SplashScreen.hideAsync()); }, []);
  /* Shown by the error screen, instead of an app that looks empty. */
  if (error) throw error;
  if (!ready) return null;
  const app = (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.page }}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.page } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="log/[id]" options={modal} />
        <Stack.Screen name="result/[id]" options={modal} />
        <Stack.Screen name="routine/[id]" options={modal} />
        <Stack.Screen name="build" options={modal} />
        <Stack.Screen name="add" options={modal} />
        <Stack.Screen name="import" options={modal} />
        <Stack.Screen name="recap/[month]" options={modal} />
        <Stack.Screen name="export" options={modal} />
        <Stack.Screen name="sample" options={modal} />
        <Stack.Screen name="about" options={modal} />
        <Stack.Screen name="friend/[id]" options={modal} />
        <Stack.Screen name="compete" options={modal} />
        <Stack.Screen name="sharing" options={modal} />
        <Stack.Screen name="invite" options={modal} />
      </Stack>
    </GestureHandlerRootView>
  );
  return framed ? <SafeAreaInsetsContext.Provider value={FRAME}>{app}</SafeAreaInsetsContext.Provider> : app;
}
