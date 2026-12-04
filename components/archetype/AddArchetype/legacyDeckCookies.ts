import { getCookie, removeCookie } from 'typescript-cookie';

/**
 * TODO(remove): one-time flush of the old cookie-based local deck storage.
 *
 * Decks used to be kept only in cookies until a tournament ended. They are now always saved to the database, so
 * this uploads any deck still sitting in a leftover cookie the next time its owner opens that tournament, then
 * deletes the cookies. Safe to delete this file (and its single call site) once people have had time to open
 * their tournaments, e.g. a couple of months after release.
 */
const deckCookieKey = (tournamentId: string) => `buddy-poffin__local-deck-for-${tournamentId}`;
const statlerCookieKey = (tournamentId: string) => `buddy-poffin__local-statler-code-for-${tournamentId}`;

const clearLegacyCookies = (tournamentId: string) => {
  removeCookie(deckCookieKey(tournamentId));
  removeCookie(statlerCookieKey(tournamentId));
};

export async function flushLegacyDeckCookies(args: {
  tournamentId: string;
  dbDeck: string | null | undefined;
  save: (deck: string, statlerCode: string | null) => Promise<void>;
}): Promise<boolean> {
  const cookieDeck = getCookie(deckCookieKey(args.tournamentId));
  if (!cookieDeck) return false;

  // The database is the source of truth now: never overwrite a deck that is already saved.
  if (args.dbDeck) {
    clearLegacyCookies(args.tournamentId);
    return false;
  }

  try {
    await args.save(cookieDeck, getCookie(statlerCookieKey(args.tournamentId)) ?? null);
  } catch {
    // Keep the cookies so we can try again next time.
    return false;
  }
  clearLegacyCookies(args.tournamentId);
  return true;
}
