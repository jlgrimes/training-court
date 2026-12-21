import { useGT } from 'gt-react';
import type { GameId } from '@/lib/game-preferences';

export function useWalletLabels() {
  const gt = useGT();
  const games: Record<GameId, string> = {
    'pokemon-tcg': gt('Pokémon TCG', { $id: 'wallet.tcg' }),
    'pokemon-pocket': gt('Pokémon Pocket', { $id: 'wallet.pocket' }),
  };
  const metrics = {
    cp: gt('Championship Points', { $id: 'wallet.cp' }),
    finish: gt('Best finish', { $id: 'wallet.finish' }),
    record: gt('Record', { $id: 'wallet.record' }),
    tournaments: gt('Tournaments', { $id: 'sidebar.tournaments' }),
    prizes: gt('Prize money', { $id: 'wallet.prizes' }),
    winRate: gt('Win rate', { $id: 'wallet.winRate' }),
  };
  const gamesPlayed = gt('Individual games', { $id: 'wallet.individual' });
  const matches = gt('Matches', { $id: 'wallet.matches' });
  return { games, metrics, gamesPlayed, matches };
}
