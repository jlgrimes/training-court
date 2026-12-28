import Cookies from 'js-cookie';
import { useEffect, useState } from 'react';
import { importDeck, importDeckKey, readImportDeck, type ImportDeck } from '@/packages/core/src/battle-log/import-deck';

// Browsers can cap persistent cookies, so renew the preference on each review.
const options = { expires: 3650, sameSite: 'lax' } as const;

export function useArchetypeLock(userId: string | undefined, review: { archetype: string | null } | null) {
  const key = userId ? importDeckKey(userId) : null;
  const [locked, setLocked] = useState(false);
  const [deck, setDeck] = useState(() => importDeck(null, null));

  useEffect(() => {
    const saved = key && review ? readImportDeck(Cookies.get(key)) : null;
    setLocked(!!saved);
    setDeck(importDeck(review?.archetype ?? null, saved));
    if (key && saved) Cookies.set(key, JSON.stringify(saved), options);
  }, [key, review]);

  const edit = (change: Partial<ImportDeck>) => {
    const next = { ...deck, ...change };
    setDeck(next);
    if (key && locked) Cookies.set(key, JSON.stringify(next), options);
  };

  const toggle = () => {
    if (!key) return;
    if (locked) Cookies.remove(key);
    else Cookies.set(key, JSON.stringify(deck), options);
    setLocked(Cookies.get(key) !== undefined);
  };

  return {
    ...deck, locked, toggle,
    setArchetype: (archetype: string) => edit({ archetype }),
    setDecklistId: (decklistId: string | null) => edit({ decklistId }),
  };
}
