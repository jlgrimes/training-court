import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

export type ReplaySpeed = 1 | 2;
export type ReplaySettings = {
  /** Start playing as soon as a battle log opens. */
  autoPlay: boolean;
  /** The speed a battle log opens at. The 1x / 2x button in the controls only changes the open log. */
  speed: ReplaySpeed;
};

const KEY = 'tc.replay-settings.v1';
export const REPLAY_DEFAULTS: ReplaySettings = { autoPlay: true, speed: 1 };

/** Saved on this phone. Null until read, so a log never starts playing before we know the player turned that off. */
let current: ReplaySettings | null = null;
const listeners = new Set<() => void>();
const publish = (next: ReplaySettings) => {
  current = next;
  listeners.forEach((l) => l());
};

export async function loadReplaySettings() {
  let saved: Partial<ReplaySettings> | null = null;
  try {
    saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null');
  } catch {
    // Unreadable: use the defaults.
  }
  publish({ autoPlay: saved?.autoPlay !== false, speed: saved?.speed === 2 ? 2 : 1 });
}

export function setReplaySettings(change: Partial<ReplaySettings>) {
  const next = { ...(current ?? REPLAY_DEFAULTS), ...change };
  publish(next);
  return AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => undefined);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const get = () => current;
export const useReplaySettings = () => useSyncExternalStore(subscribe, get, get);

void loadReplaySettings();
