'use client';

import { trackEvent } from '@/lib/analytics';
import * as React from 'react';
import { useEffect, useState } from 'react';
import useSWR from 'swr';
import { CalendarDays, Loader2, MapPin, Plus } from 'lucide-react';
import { useGT } from 'gt-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { useToast } from '@/components/ui/use-toast';
import { createClient } from '@/utils/supabase/client';
import {
  buildStatlerTournamentInsert,
  fetchStatlerTournaments,
  filterNewStatlerTournaments,
  getStatlerSuggestionWindow,
  StatlerTournament,
  StatlerTournamentStatus,
  toLocalIsoDate,
} from '@/lib/statler';
import { TournamentGameConfig } from './utils/tournament-game-config';

/** Events in the suggestion window that the user hasn't added yet. Never throws. */
export const loadStatlerSuggestions = async (
  userId: string,
  now: Date = new Date(),
): Promise<StatlerTournament[]> => {
  try {
    const { from, to } = getStatlerSuggestionWindow(now);
    const events = await fetchStatlerTournaments(from, to);
    if (events.length === 0) return [];

    const { data, error } = await createClient()
      .from('tournaments')
      .select('statler_tournament_id')
      .eq('user', userId)
      .in('statler_tournament_id', events.map((event) => event.id));
    if (error) return [];

    return filterNewStatlerTournaments(
      events,
      (data ?? []).map((row: { statler_tournament_id: number | string | null }) => row.statler_tournament_id),
    );
  } catch {
    return [];
  }
};

const formatEventDate = (isoDate: string) =>
  new Date(`${isoDate}T12:00:00Z`).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });

const formatDateRange = (event: StatlerTournament) =>
  event.dateFrom === event.dateTo
    ? formatEventDate(event.dateFrom)
    : `${formatEventDate(event.dateFrom)} – ${formatEventDate(event.dateTo)}`;

interface StatlerEventSuggestionsProps {
  userId: string;
  config: TournamentGameConfig;
}

export function StatlerEventSuggestions({ userId, config }: StatlerEventSuggestionsProps) {
  const gt = useGT();
  const { toast } = useToast();
  const [addingId, setAddingId] = useState<number | null>(null);
  const [added, setAdded] = useState<number[]>([]);

  const today = toLocalIsoDate(new Date());
  const { data: suggestions } = useSWR(
    config.gameId === 'pokemon-tcg' ? ['statler-suggestions', userId, today] : null,
    () => loadStatlerSuggestions(userId),
    { revalidateOnFocus: false, revalidateOnReconnect: false, shouldRetryOnError: false },
  );

  const visible = (suggestions ?? []).filter((event) => !added.includes(event.id));
  const hasSuggestions = visible.length > 0;
  useEffect(() => {
    if (hasSuggestions) trackEvent('event_suggestions_viewed');
  }, [hasSuggestions]);
  if (!hasSuggestions) return null;

  const statusLabel = (status: StatlerTournamentStatus) => {
    switch (status) {
      case 'upcoming':
        return gt('Upcoming', { $id: 'tournaments.statler.status.upcoming' });
      case 'ongoing':
        return gt('Happening now', { $id: 'tournaments.statler.status.ongoing' });
      case 'completed':
        return gt('Finished', { $id: 'tournaments.statler.status.completed' });
    }
  };

  const handleAdd = async (event: StatlerTournament) => {
    if (addingId !== null) return;
    setAddingId(event.id);

    const { data, error } = await createClient()
      .from(config.tournamentsTable)
      .insert(buildStatlerTournamentInsert(event, userId))
      .select('id');

    if (error) {
      setAddingId(null);
      // 23505: already added (another tab or a double click), so just stop suggesting it.
      if (error.code === '23505') {
        setAdded((current) => [...current, event.id]);
        return;
      }
      toast({
        variant: 'destructive',
        title: gt('Uh oh! Something went wrong.', { $id: 'common.errorTitle' }),
        description: error.message,
      });
      return;
    }

    trackEvent('event_suggestion_added');
    trackEvent('tournament_created', { game: config.gameId });
    window.location.href = `${config.basePath}/${data![0].id}`;
  };

  return (
    <div className="flex flex-col gap-2" data-testid="statler-event-suggestions">
      {visible.map((event) => {
        const location = [event.city, event.country].filter(Boolean).join(', ');
        return (
          <Card key={event.id} className="border-2 border-primary/30">
            <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
              <div className="flex min-w-0 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{event.name}</span>
                  <Badge variant={event.status === 'ongoing' ? 'default' : 'secondary'}>
                    {statusLabel(event.status)}
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <CalendarDays className="h-4 w-4" />
                    {formatDateRange(event)}
                  </span>
                  {location && (
                    <span className="flex items-center gap-1">
                      <MapPin className="h-4 w-4" />
                      {location}
                    </span>
                  )}
                </div>
              </div>
              <Button
                size="sm"
                disabled={addingId !== null}
                aria-label={`${gt('Add', { $id: 'tournaments.statler.add' })} ${event.name}`}
                onClick={() => handleAdd(event)}
              >
                {addingId === event.id ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="mr-2 h-4 w-4" />
                )}
                {gt('Add', { $id: 'tournaments.statler.add' })}
              </Button>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
