/*
 * The one place where the friends part meets a server.
 *
 * To connect it, write another FriendsService that talks to the server and use it for `service` below. The screens don't change:
 * they stop saying "example" by themselves once `connected` is true. Signing in belongs at the start of start() and join(), the only
 * two ways onto a board. Until someone has a board, nothing asks for an account.
 */
import { useEffect } from 'react';
import { type Board, type Shared, toShare } from './board.ts';
import { exampleService } from './friendsExample.ts';
import { createStore, keep, readKept, readOnce, sampling, useStore } from './store.ts';

export type JoinAnswer = 'joined' | 'wrong_code' | 'too_many_tries' | 'already_on_a_board';

export interface FriendsService {
  /* false while the friends are made up */
  connected: boolean;
  /* null when the person is on no board */
  load(): Promise<Board | null>;
  start(name: string, mine: Shared): Promise<void>;
  join(code: string, name: string, mine: Shared): Promise<JoinAnswer>;
  /* a code of 6 digits that works for 7 days */
  invite(): Promise<string>;
  /* only for the examples: puts the made-up friends on the board */
  fill?(): Promise<void>;
  /* Replaces everything shared before, so a switch that goes off also deletes it from the server. */
  share(mine: Shared): Promise<void>;
  cheer(key: string, on: boolean): Promise<void>;
  remove(id: string): Promise<void>;
  /* deletes everything the person shared */
  leave(): Promise<void>;
}

/* When this becomes a server, sample data must not reach it: use exampleService while `sampling` is on. */
const service: FriendsService = exampleService({ read: () => readKept('friends-example'), save: (v) => keep('friends-example', v) });
export const connected = service.connected;

type State = { board: Board | null; loaded: boolean; failed: boolean };
const state = createStore<State>({ board: null, loaded: false, failed: false });

export async function refresh() {
  try { state.set({ board: await service.load(), loaded: true, failed: false }); } catch { state.set({ ...state.get(), loaded: true, failed: true }); }
}

export function useFriends(today: string) {
  const sample = useStore(sampling);
  /* Sharing again on each visit also makes up for a time without a connection. */
  useEffect(() => { refresh().then(() => shareAgain(today)); }, [today, sample]);
  return useStore(state);
}

/* Each action reads the board again afterwards. They throw when the server can't be reached, and the screen says so. */
const then = async <T>(work: Promise<T>) => { const out = await work; await refresh(); return out; };
const mine = (today: string) => readOnce((db) => toShare(db, today));

export const startBoard = (name: string, today: string) => then(service.start(name, mine(today)));
export const joinBoard = (code: string, name: string, today: string) => then(service.join(code, name, mine(today)));
export const inviteCode = () => service.invite();
export const fillBoard = () => then(service.fill?.() ?? Promise.resolve());
export const cheer = (key: string, on: boolean) => then(service.cheer(key, on));
export const removeFriend = (id: string) => then(service.remove(id));
export const leaveBoard = () => then(service.leave());
/* Call it after a change of the switches, and after each saved workout. Does nothing without a board. */
export const shareAgain = async (today: string) => { try { if (state.get().board) await service.share(mine(today)); } catch { /* the next visit tries again */ } };
