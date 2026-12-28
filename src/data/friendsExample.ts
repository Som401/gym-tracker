/* Made-up friends, so the friends part can be used before there is a server. Nothing here is sent anywhere. */
import type { Board, Friend, FriendEvent, LiftScore } from './board.ts';
import { LIFTS } from './body.ts';
import { addDays, dayKey, weekdayOf } from './dates.ts';
import type { FriendsService } from './friends.ts';

/* Scores and kilos in the order of LIFTS */
const at = (scores: number[], kilos: number[] | null): LiftScore[] => LIFTS.map(({ id }, i) => ({ lift: id, score: scores[i], kg: kilos?.[i] ?? null }));
const friend = (id: string, name: string, plan: number, done: number, streak: number, records: number, scores: number[], kilos: number[] | null): Friend => ({
  id, name, week: { plan, done, streak }, records, score: scores.reduce((a, x) => a + x, 0) / scores.length, lifts: at(scores, kilos),
});

const CREW = [
  friend('lea', 'Lea', 4, 4, 11, 6, [3.1, 3.0, 2.8, 3.3, 2.9, 3.4, 3.3, 3.8], [62, 41, 52, 60, 15, 124, 98, 108]),
  friend('karim', 'Karim', 6, 5, 3, 4, [2.6, 1.5, 2.5, 2.9, 0.7, 2.8, 2.9, 3.3], [112, 62, 90, 104, 14, 205, 150, 178]),
  friend('sara', 'Sara', 5, 3, 2, 3, [1.9, 1.8, 2.0, 2.3, 1.7, 2.4, 2.3, 2.4], null),
  friend('tom', 'Tom', 3, 3, 6, 2, [1.4, 1.1, 1.2, 1.3, 0.9, 1.5, 1.0, 1.2], [84, 46, 74, 72, 12, 128, 92, 104]),
  friend('yanis', 'Yanis', 3, 1, 0, 1, [0.7, 0.4, 0.5, 0.8, 0.3, 0.9, 0.5, 0.7], null),
];

/* `day` is how many days ago it was. */
const EVENTS: FriendEvent[] = [
  { key: 'example-1', friend: 'karim', day: '0', kind: 'record', lift: 'Deadlift', gained: 5, cheers: 2, cheered: false },
  { key: 'example-2', friend: 'lea', day: '1', kind: 'level', lift: 'Bench press', level: 3, cheers: 3, cheered: false },
  { key: 'example-3', friend: 'tom', day: '2', kind: 'streak', weeks: 6, cheers: 1, cheered: false },
];

type Kept = { crew: string[]; cheers: string[] };
type Storage = { read: () => string | null; save: (v: string) => void };

export function exampleService(storage: Storage, now = () => new Date()): FriendsService {
  const get = (): Kept | null => { try { return JSON.parse(storage.read() || 'null'); } catch { return null; } };
  const set = (k: Kept | null) => storage.save(JSON.stringify(k));
  const everyone = CREW.map((f) => f.id);
  const change = (fn: (k: Kept) => Kept) => { const k = get(); if (k) set(fn(k)); };

  return {
    connected: false,
    load: async (): Promise<Board | null> => {
      const kept = get();
      if (!kept) return null;
      const today = now();
      const events = EVENTS.filter((e) => kept.crew.includes(e.friend)).map((e) => {
        const cheered = kept.cheers.includes(e.key);
        return { ...e, day: dayKey(addDays(today, -Number(e.day))), cheered, cheers: e.cheers + (cheered ? 1 : 0) };
      });
      /* Nobody trains more often than once a day, so early in the week everyone has done less. */
      const most = weekdayOf(today) + 1;
      return {
        friends: CREW.filter((f) => kept.crew.includes(f.id)).map((f) => ({ ...f, week: { ...f.week!, done: Math.min(f.week!.done, most) } })),
        events, canRemove: true,
      };
    },
    start: async () => { set({ crew: [], cheers: [] }); },
    join: async () => { set({ crew: everyone, cheers: [] }); return 'joined'; },
    invite: async () => '000000',
    fill: async () => { change((k) => ({ ...k, crew: everyone })); },
    share: async () => {},
    cheer: async (key, on) => { change((k) => ({ ...k, cheers: on ? [...k.cheers.filter((x) => x !== key), key] : k.cheers.filter((x) => x !== key) })); },
    remove: async (id) => { change((k) => ({ ...k, crew: k.crew.filter((x) => x !== id) })); },
    leave: async () => { set(null); },
  };
}
