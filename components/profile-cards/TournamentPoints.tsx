'use client';

import { useGT } from 'gt-react';
import { useProfileCardSettings } from './useProfileCardSettings';

export function TournamentPoints({ userId, tournamentId }: { userId: string; tournamentId: string }) {
  const gt = useGT();
  const { settings } = useProfileCardSettings(userId, 'pokemon-tcg');
  const points = settings.awards?.[tournamentId]?.points;
  if (points == null) return null;

  return (
    <span title={gt('Championship Points', { $id: 'profileCard.cp' })}
      className="inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium tabular-nums">
      {points} CP
    </span>
  );
}
