'use client';

import { T } from 'gt-react';
import { Trophy } from 'lucide-react';
import { Header } from '@/components/ui/header';
import { useGameGuard } from '@/hooks/useGameGuard';

export function RiftboundTournaments() {
  const { user, loading, enabled } = useGameGuard('riftbound');
  if (loading || !user || !enabled) return null;

  return (
    <>
      <Header><T id="riftbound.tournaments">Riftbound Tournaments</T></Header>
      <div className="flex flex-col items-center gap-3 rounded-lg border px-6 py-12 text-center">
        <Trophy className="h-8 w-8 text-muted-foreground" aria-hidden />
        <h2 className="font-semibold"><T id="riftbound.active">Your beta access is active</T></h2>
        <p className="text-sm text-muted-foreground">
          <T id="riftbound.upcoming">Tournament tracking is coming soon.</T>
        </p>
      </div>
    </>
  );
}
