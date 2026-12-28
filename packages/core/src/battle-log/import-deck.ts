export type ImportDeck = { archetype: string; decklistId: string | null };

export const importDeckKey = (userId: string) => `ptcg-log-archetype-${userId}`;

export function readImportDeck(raw: string | undefined | null): ImportDeck | null {
  if (raw == null) return null;
  // The first web preview stored only comma-separated sprites.
  if (!raw.startsWith('{')) return { archetype: raw, decklistId: null };
  try {
    const { archetype, decklistId } = JSON.parse(raw);
    if (typeof archetype === 'string' && (decklistId === null || typeof decklistId === 'string')) {
      return { archetype, decklistId };
    }
  } catch {
    // An unreadable preference should leave normal detection available.
  }
  return null;
}

export function importDeck(predicted: string | null, lock: ImportDeck | null): ImportDeck {
  return lock ?? { archetype: predicted ?? '', decklistId: null };
}
