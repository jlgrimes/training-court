import { router } from 'expo-router';

type Pending = (archetype: string) => void;
let pending: Pending | null = null;

/** Open the deck (archetype) picker sheet; `onPick` gets the comma-separated sprite names. */
export function openDeckPicker(initial: string, title: string, onPick: Pending) {
  pending = onPick;
  router.push({ pathname: '/deck-picker', params: { initial, title } });
}

export function resolveDeckPicker(archetype: string) {
  pending?.(archetype);
  pending = null;
}
