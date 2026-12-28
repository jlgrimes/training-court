'use client';

import { useGT } from 'gt-react';
import { useTournamentAwards } from './tournamentAwards';

export function TournamentPoints({ tournamentId }: { tournamentId: string }) {
  const gt = useGT();
  const { data } = useTournamentAwards('pokemon-tcg', tournamentId, true);
  const points = data?.championship_points;
  if (points == null) return null;

  return (
    <span title={gt('Championship Points', { $id: 'profileCard.cp' })}
      className="inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium tabular-nums">
      {points} CP
    </span>
  );
}
