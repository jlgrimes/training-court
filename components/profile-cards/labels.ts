import { useGT } from 'gt-react';
import type { GameId } from '@/lib/game-preferences';

export function useProfileCardLabels() {
  const gt = useGT();
  const games: Record<GameId, string> = {
    'pokemon-tcg': gt('Pokémon profile card', { $id: 'profileCard.tcg' }),
    'pokemon-pocket': gt('Pokémon Pocket profile card', { $id: 'profileCard.pocket' }),
  };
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
