import { infiniteQueryOptions, useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData, type QueryClient } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';
import { AppState } from 'react-native';
import { buildWrapped } from '@training-court/core';

import { useAuth } from '@/auth/auth-provider';
import { track } from '@/lib/analytics';
import { readFlag, type FlagKey } from '@/lib/flags';

import { usesPagedLogs } from './paging';
import type { DataSource, Game, ImportLogInput, LogListItem, LogPage, SaveRoundInput, SaveTournamentInput, UserData } from './types';

/** Decided once at startup: hooks below pick their implementation per platform, never per render. */
const PAGED_LOGS = usesPagedLogs();

const useScope = () => {
  const { userId, isDemo, source } = useAuth();
  return { userId, source, scope: [isDemo ? 'demo' : 'live', userId] as const };
};

export function useLogs() {
  const { userId, source, scope } = useScope();
  return useQuery({ queryKey: [...scope, 'logs'], queryFn: () => source.listLogs(userId!), enabled: !!userId });
}

/**
 * Android's paged history. The key sits under [...scope, 'logs'], so every existing
 * invalidateQueries([...scope, 'logs']) also refreshes it.
 */
export const logPagesQuery = (scope: readonly unknown[], source: DataSource, userId: string | null) =>
  infiniteQueryOptions({
    queryKey: [...scope, 'logs', 'pages'],
    queryFn: ({ pageParam }) => source.listLogsPage(userId!, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last: LogPage) => last.next,
    enabled: !!userId,
  });

/** What the battle log list screen reads: the whole history (iOS) or the pages loaded so far (Android). */
export interface LogList {
  data: LogListItem[] | undefined;
  isPending: boolean;
  isError: boolean;
  error: Error | null;
  isRefetching: boolean;
  refetch: () => Promise<unknown>;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => void;
}

function useAllLogs(): LogList {
  const q = useLogs();
  return { data: q.data, isPending: q.isPending, isError: q.isError, error: q.error, isRefetching: q.isRefetching, refetch: q.refetch, hasNextPage: false, isFetchingNextPage: false, fetchNextPage: () => undefined };
}

function usePagedLogs(): LogList {
  const { userId, source, scope } = useScope();
  const q = useInfiniteQuery(logPagesQuery(scope, source, userId));
  const data = useMemo(() => q.data?.pages.flatMap((p) => p.logs), [q.data]);
  return {
    data,
    isPending: q.isPending,
    isError: q.isError,
    error: q.error,
    isRefetching: q.isRefetching && !q.isFetchingNextPage,
    refetch: q.refetch,
    hasNextPage: q.hasNextPage,
    isFetchingNextPage: q.isFetchingNextPage,
    fetchNextPage: () => {
      if (q.hasNextPage && !q.isFetching) void q.fetchNextPage();
    },
  };
}

export const useLogList: () => LogList = PAGED_LOGS ? usePagedLogs : useAllLogs;

/** Apply an edit to every loaded page of the Android history (no-op when it isn't cached). */
function updateLogPages(client: QueryClient, scope: readonly unknown[], edit: (logs: LogListItem[]) => LogListItem[]) {
  client.setQueryData<InfiniteData<LogPage, string | null>>([...scope, 'logs', 'pages'], (old) => (old ? { ...old, pages: old.pages.map((p) => ({ ...p, logs: edit(p.logs) })) } : old));
}

export function useLog(id: string) {
  const { source, scope } = useScope();
  return useQuery({ queryKey: [...scope, 'log', id], queryFn: () => source.getLog(id) });
}

export function useUserData() {
  const { userId, source, scope } = useScope();
  return useQuery({ queryKey: [...scope, 'user-data'], queryFn: () => source.getUserData(userId!), enabled: !!userId });
}

export function useSaveAvatar() {
  const { userId, source, scope } = useScope();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (avatar: string) => source.saveAvatar(userId!, avatar),
    onSuccess: (_r, avatar) => {
      track(scope, 'avatar_changed');
      client.setQueryData<UserData | null>([...scope, 'user-data'], (old) => ({ live_screen_name: null, ...old, id: userId!, avatar }));
      void client.invalidateQueries({ queryKey: [...scope, 'user-data'] });
    },
  });
}

/** The player's own name, private to them. */
export function useName(ask = true) {
  const { userId, source, scope } = useScope();
  return useQuery({ queryKey: [...scope, 'name'], queryFn: () => source.getName(userId!), enabled: ask && !!userId });
}

export function useSaveName() {
  const { userId, source, scope } = useScope();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => source.saveName(userId!, name),
    onSuccess: (_r, name) => client.setQueryData([...scope, 'name'], name || null),
  });
}

export function useTournaments(game: Game) {
  const { userId, source, scope } = useScope();
  return useQuery({ queryKey: [...scope, 'tournaments', game], queryFn: () => source.listTournaments(userId!, game), enabled: !!userId });
}

export function useTournament(id: string, game: Game) {
  const { source, scope } = useScope();
  return useQuery({ queryKey: [...scope, 'tournament', game, id], queryFn: () => source.getTournament(id, game) });
}


/** Stats tab: matchup aggregates (website /ptcg/stats). Any edit to logs, tournaments or rounds marks it stale. */
export function useMatchups() {
  const { userId, source, scope } = useScope();
  return useQuery({ queryKey: [...scope, 'matchups'], queryFn: () => source.getMatchups(userId!), enabled: !!userId });
}

/** Whether a feature is on for this player. The saved answer shows right away, and PostHog is asked again on every launch and return to the app. `ask` skips the request when nothing would show anyway. */
export function useFlag(key: FlagKey, ask = true) {
  const { userId, scope } = useScope();
  const enabled = ask && !!userId;
  const q = useQuery({ queryKey: [...scope, 'flag', key], queryFn: () => readFlag(scope, key), enabled, staleTime: 0 });
  const { refetch } = q;
  useEffect(() => {
    if (!enabled) return;
    // Several screens can use the same flag: they share one request.
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refetch({ cancelRefetch: false });
    });
    return () => sub.remove();
  }, [enabled, refetch]);
  return { on: ask && q.data === true, isPending: q.isPending };
}

/** TC Wrapped. Only the finished summary is cached: a full year of rows is too big to keep on the phone. */
export function useWrapped(year: number, on: boolean) {
  const { userId, source, scope } = useScope();
  return useQuery({
    queryKey: [...scope, 'wrapped', year],
    queryFn: async () => {
      const { logs, tournaments, rounds } = await source.getYear(userId!, year);
      return buildWrapped(year, logs, tournaments, rounds);
    },
    enabled: on && !!userId,
    staleTime: 300_000,
    // Never swap the numbers while the story is playing.
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  });
}

const staleStats = (client: QueryClient, scope: readonly unknown[]) => void client.invalidateQueries({ queryKey: [...scope, 'matchups'] });

/** Website Notes dialog: save logs.notes, then show it everywhere at once. */
export function useUpdateLogNotes() {
  const { source, scope } = useScope();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; notes: string }) => source.updateLogNotes(input.id, input.notes),
    onSuccess: (_r, input) => {
      const edit = (l: LogListItem) => (l.id === input.id ? { ...l, notes: input.notes } : l);
      client.setQueryData([...scope, 'logs'], (old: LogListItem[] | undefined) => old?.map(edit));
      updateLogPages(client, scope, (logs) => logs.map(edit));
      client.setQueryData([...scope, 'log', input.id], (old: object | null | undefined) => (old ? { ...old, notes: input.notes } : old));
      void client.invalidateQueries({ queryKey: [...scope, 'log', input.id] });
    },
  });
}

/** Website TournamentNotesDialog: save tournaments.notes. */
export function useUpdateTournamentNotes(game: Game, tournamentId: string) {
  const { source, scope } = useScope();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (notes: string) => source.updateTournamentNotes(tournamentId, game, notes),
    onSuccess: (_r, notes) => {
      client.setQueryData([...scope, 'tournament', game, tournamentId], (old: { tournament: object } | null | undefined) => (old ? { ...old, tournament: { ...old.tournament, notes } } : old));
      void client.invalidateQueries({ queryKey: [...scope, 'tournament', game, tournamentId] });
      void client.invalidateQueries({ queryKey: [...scope, 'tournaments', game] });
    },
  });
}

export function useImportLog() {
  const { userId, source, scope } = useScope();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: ImportLogInput) => source.importLog(userId!, input),
    onError: () => track(scope, 'battle_log_save_failed'),
    onSuccess: (_, input) => {
      if (input.locked) track(scope, 'battle_log_imported', { locked: true });
      else track(scope, 'battle_log_imported');
      staleStats(client, scope);
      void client.invalidateQueries({ queryKey: [...scope, 'logs'] });
      void client.invalidateQueries({ queryKey: [...scope, 'user-data'] });
    },
  });
}

export function useSaveTournament(game: Game) {
  const { userId, source, scope } = useScope();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveTournamentInput) => source.saveTournament(userId!, game, input),
    onSuccess: ({ id }, input) => {
      track(scope, input.id ? 'tournament_edited' : 'tournament_created');
      staleStats(client, scope);
      void client.invalidateQueries({ queryKey: [...scope, 'tournaments', game] });
      void client.invalidateQueries({ queryKey: [...scope, 'tournament', game, id] });
    },
  });
}

export function useSaveRound(game: Game, tournamentId: string) {
  const { userId, source, scope } = useScope();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveRoundInput) => source.saveRound(userId!, game, tournamentId, input),
    onSuccess: (_, input) => track(scope, input.id ? 'tournament_round_edited' : 'tournament_round_added'),
    onSettled: () => {
      staleStats(client, scope);
      void client.invalidateQueries({ queryKey: [...scope, 'tournaments', game] });
      void client.invalidateQueries({ queryKey: [...scope, 'tournament', game, tournamentId] });
    },
  });
}

export function useUpdateLogDecks() {
  const { source, scope } = useScope();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; archetype: string | null; oppArchetype: string | null }) => source.updateLogDecks(input.id, input.archetype, input.oppArchetype),
    onSuccess: (_r, input) => {
      staleStats(client, scope);
      // Update caches in place so the list and detail show the new decks immediately, then resync.
      client.setQueryData([...scope, 'logs'], (old: { id: string }[] | undefined) => old?.map((l) => (l.id === input.id ? { ...l, archetype: input.archetype, opp_archetype: input.oppArchetype } : l)));
      updateLogPages(client, scope, (logs) => logs.map((l) => (l.id === input.id ? { ...l, archetype: input.archetype, opp_archetype: input.oppArchetype } : l)));
      client.setQueryData([...scope, 'log', input.id], (old: object | null | undefined) => (old ? { ...old, archetype: input.archetype, opp_archetype: input.oppArchetype } : old));
      void client.invalidateQueries({ queryKey: [...scope, 'logs'] });
      void client.invalidateQueries({ queryKey: [...scope, 'log', input.id] });
    },
  });
}

export function useDeleteLog() {
  const { source, scope } = useScope();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => source.deleteLog(id),
    onSuccess: (_r, id) => {
      staleStats(client, scope);
      client.setQueryData([...scope, 'logs'], (old: { id: string }[] | undefined) => old?.filter((l) => l.id !== id));
      updateLogPages(client, scope, (logs) => logs.filter((l) => l.id !== id));
      client.removeQueries({ queryKey: [...scope, 'log', id] });
      void client.invalidateQueries({ queryKey: [...scope, 'logs'] });
    },
  });
}

export function useDeleteTournament(game: Game) {
  const { source, scope } = useScope();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => source.deleteTournament(id, game),
    onSuccess: (_r, id) => {
      staleStats(client, scope);
      client.setQueryData([...scope, 'tournaments', game], (old: { id: string }[] | undefined) => old?.filter((t) => t.id !== id));
      client.removeQueries({ queryKey: [...scope, 'tournament', game, id] });
      void client.invalidateQueries({ queryKey: [...scope, 'tournaments', game] });
    },
  });
}

export function useDeleteRound(game: Game, tournamentId: string) {
  const { source, scope } = useScope();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (roundId: string) => source.deleteRound(tournamentId, roundId, game),
    onSettled: () => {
      staleStats(client, scope);
      void client.invalidateQueries({ queryKey: [...scope, 'tournaments', game] });
      void client.invalidateQueries({ queryKey: [...scope, 'tournament', game, tournamentId] });
    },
  });
}

/** Warm a detail query (row press-in, list load) so the pushed screen renders content on its first frame. */
export function usePrefetch() {
  const { source, scope } = useScope();
  const client = useQueryClient();
  return {
    log: (id: string) => client.prefetchQuery({ queryKey: [...scope, 'log', id], queryFn: () => source.getLog(id) }),
    tournament: (id: string, game: Game) => client.prefetchQuery({ queryKey: [...scope, 'tournament', game, id], queryFn: () => source.getTournament(id, game) }),
  };
}
