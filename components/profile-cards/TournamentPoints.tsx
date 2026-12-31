'use client';

import { Badge } from '@/components/ui/badge';
import { useGT } from 'gt-react';
import { useTournamentAwards } from './tournamentAwards';

export function TournamentPoints({ tournamentId }: { tournamentId: string }) {
  const gt = useGT();
  const { data } = useTournamentAwards('pokemon-tcg', tournamentId, true);
  const points = data?.championship_points;
  if (points == null) return null;

  return (
    <Badge variant="outline" title={gt('Championship Points', { $id: 'profileCard.cp' })}
      className="rounded-full px-2 font-medium tabular-nums">
      {points} CP
    </Badge>
  );
}
