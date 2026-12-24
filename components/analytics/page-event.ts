import type { AnalyticsEvent } from '../../packages/core/src/analytics/events';

type PageEvent = { event: AnalyticsEvent; game?: 'pokemon-pocket' };

/** Turns a path into a fixed event name. The path itself (IDs included) is never sent. */
export function getPageEvent(path: string): PageEvent | null {
  const [section, id] = path.replace(/^\/ptcg(?=\/)/, '').split('/').filter(Boolean);
  switch (section) {
    case 'home': return { event: 'home_viewed' };
    case 'logs': return { event: id ? 'battle_log_viewed' : 'battle_logs_viewed' };
    case 'tournaments': return { event: id ? 'tournament_viewed' : 'tournaments_viewed' };
    case 'stats': return { event: 'stats_viewed' };
    case 'deckbuilder':
      return { event: id === 'new' ? 'decklist_started' : id ? 'decklist_viewed' : 'decklists_viewed' };
    case 'preferences': return { event: 'profile_viewed' };
    case 'pocket': {
      if (id !== 'tournaments') return { event: 'pocket_games_viewed', game: 'pokemon-pocket' };
      const isTournament = path.split('/').filter(Boolean).length > 2;
      return { event: isTournament ? 'tournament_viewed' : 'tournaments_viewed', game: 'pokemon-pocket' };
    }
    default: return null;
  }
}
