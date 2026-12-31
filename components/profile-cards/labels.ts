import { useGT } from 'gt-react';
import { GAME_OPTIONS, type GameId } from '@/lib/game-preferences';

const games = Object.fromEntries(
  GAME_OPTIONS.map(({ id, label }) => [id, label]),
) as Record<GameId, string>;

export function useProfileCardLabels() {
  const gt = useGT();
  const metrics = {
    cp: gt('Championship Points', { $id: 'profileCard.cp' }),
    record: gt('Record', { $id: 'profileCard.record' }),
    tournaments: gt('Tournaments', { $id: 'sidebar.tournaments' }),
    prizes: gt('Money Earned', { $id: 'profileCard.prizes' }),
    winRate: gt('Win rate', { $id: 'profileCard.winRate' }),
  };
  const gamesPlayed = gt('Individual games', { $id: 'profileCard.individual' });
  const matches = gt('Matches', { $id: 'profileCard.matches' });
  return { games, metrics, gamesPlayed, matches };
}
