import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { restoreRest } from '../data/rest.ts';
import { openDb } from '../data/store.ts';
import { C } from '../ui/theme';

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync();

const modal = { presentation: 'modal' as const, contentStyle: { backgroundColor: C.sheet } };

export default function Layout() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => { openDb().then(() => { restoreRest(); setReady(true); }, setError).finally(() => SplashScreen.hideAsync()); }, []);
  /* Shown by the error screen, instead of an app that looks empty. */
  if (error) throw error;
  if (!ready) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.page }}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.page } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="log/[id]" options={modal} />
        <Stack.Screen name="result/[id]" options={modal} />
        <Stack.Screen name="routine/[id]" options={modal} />
        <Stack.Screen name="build" options={modal} />
        <Stack.Screen name="add" options={modal} />
      </Stack>
    </GestureHandlerRootView>
  );
}
