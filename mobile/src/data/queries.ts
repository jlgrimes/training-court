import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/auth/auth-provider';

import type { Game, ImportLogInput, SaveRoundInput, SaveTournamentInput } from './types';

const useScope = () => {
  const { userId, isDemo, source } = useAuth();
  return { userId, source, scope: [isDemo ? 'demo' : 'live', userId] as const };
};

export function useLogs() {
  const { userId, source, scope } = useScope();
  return useQuery({ queryKey: [...scope, 'logs'], queryFn: () => source.listLogs(userId!), enabled: !!userId });
}

export function useLog(id: string) {
  const { source, scope } = useScope();
  return useQuery({ queryKey: [...scope, 'log', id], queryFn: () => source.getLog(id) });
}

export function useUserData() {
  const { userId, source, scope } = useScope();
  return useQuery({ queryKey: [...scope, 'user-data'], queryFn: () => source.getUserData(userId!), enabled: !!userId });
}

export function useTournaments(game: Game) {
  const { userId, source, scope } = useScope();
  return useQuery({ queryKey: [...scope, 'tournaments', game], queryFn: () => source.listTournaments(userId!, game), enabled: !!userId });
}

export function useTournament(id: string, game: Game) {
  const { source, scope } = useScope();
  return useQuery({ queryKey: [...scope, 'tournament', game, id], queryFn: () => source.getTournament(id, game) });
}


export function useImportLog() {
  const { userId, source, scope } = useScope();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: ImportLogInput) => source.importLog(userId!, input),
    onSuccess: () => {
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
    onSuccess: ({ id }) => {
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
    onSettled: () => {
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
      // Update caches in place so the list and detail show the new decks immediately, then resync.
      client.setQueryData([...scope, 'logs'], (old: { id: string }[] | undefined) => old?.map((l) => (l.id === input.id ? { ...l, archetype: input.archetype, opp_archetype: input.oppArchetype } : l)));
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
      client.setQueryData([...scope, 'logs'], (old: { id: string }[] | undefined) => old?.filter((l) => l.id !== id));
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
