export const HISTORICAL_SWR_OPTIONS = {
  revalidateOnFocus: false,
  revalidateOnReconnect: true,
  dedupingInterval: 60_000,
  keepPreviousData: true,
} as const;

const BATTLE_LOG_CACHE_PREFIXES = new Set([
  'season-logs',
  'live-logs',
  'logs-by-day',
  'paginated-logs',
  'matchups',
]);

export function isBattleLogCacheKeyForUser(key: unknown, userId: string | undefined) {
  return Boolean(
    userId
      && Array.isArray(key)
      && BATTLE_LOG_CACHE_PREFIXES.has(key[0])
      && key[1] === userId
  );
}

export function isPrimaryBattleLogCacheKeyForUser(key: unknown, userId: string | undefined) {
  if (!userId || !Array.isArray(key) || key[1] !== userId) return false;
  return key[0] === 'season-logs' || key[0] === 'matchups' || (key[0] === 'paginated-logs' && key[2] === 0);
}

// Everything that shows a player's tournaments outside the tournament page itself: the lists on Home
// and Tournaments (with their records and filter counts), the Home profile card and Stats.
const TOURNAMENT_CACHE_PREFIXES = new Set([
  'tournaments',
  'tournament-rounds',
  'tournament-facets',
  'pocket-tournaments',
  'pocket-tournament-rounds',
  'season-summary',
  'season-logs',
  'matchups',
]);

export function isTournamentCacheKeyForUser(key: unknown, userId: string | undefined) {
  return Boolean(
    userId
      && Array.isArray(key)
      && TOURNAMENT_CACHE_PREFIXES.has(key[0])
      && key[1] === userId
  );
}
