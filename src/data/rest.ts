/* The rest timer. It keeps an end time, so it stays right when the phone is locked, and a notification marks the end. */
import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { type Rest, keep, readKept, resting, useStore } from './store.ts';

const KEY = 'rest';
const CHANNEL = 'rest';
const phone = Platform.OS !== 'web';

if (phone) {
  /* With the app open the screen and a vibration are enough. */
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

/* Picks up a rest that was running when the app closed, or before the sample data was opened. */
export function restoreRest() {
  try {
    const saved = JSON.parse(readKept(KEY) ?? 'null') as Rest;
    resting.set(saved && saved.end > Date.now() ? saved : null);
  } catch { resting.set(null); /* a broken value only loses the running timer */ }
}

function save(rest: Rest) {
  resting.set(rest);
  keep(KEY, JSON.stringify(rest));
}

let latest = 0;

async function notify(rest: NonNullable<Rest>) {
  const mine = ++latest;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Rest timer', importance: Notifications.AndroidImportance.HIGH });
  }
  const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
  if (!granted && !(canAskAgain && (await Notifications.requestPermissionsAsync()).granted)) return;
  /* The person may have skipped the rest, or logged another set, while the question was on screen. */
  if (mine !== latest || rest.end <= Date.now() + 1000) return;
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Rest is over', body: rest.exercise ? `Next: ${rest.exercise}` : 'Time for the next set', sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: rest.end, channelId: CHANNEL },
  });
}

export function startRest(seconds: number, exercise: string) {
  if (seconds <= 0) { skipRest(); return; }
  const rest = { end: Date.now() + seconds * 1000, total: seconds, exercise };
  save(rest);
  /* The timer on screen works without notifications, so a refusal is fine. */
  if (phone) notify(rest).catch(() => {});
}

export function skipRest() {
  latest++;
  save(null);
  if (phone) Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
}

/* Seconds left, or null when there is no rest. */
export function useRest() {
  const rest = useStore(resting);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!rest) return;
    setNow(Date.now());
    const tick = () => {
      const t = Date.now();
      if (t < rest.end) { setNow(t); return; }
      if (resting.get() !== rest) return;
      save(null);
      if (phone && AppState.currentState === 'active' && t - rest.end < 2000) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    };
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [rest]);
  if (!rest) return null;
  const left = Math.max(0, Math.min(rest.total, Math.ceil((rest.end - now) / 1000)));
  return { left, share: left / rest.total, text: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` };
}
