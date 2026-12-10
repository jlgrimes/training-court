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

export function usePocketGames() {
  const { userId, source, scope } = useScope();
  return useQuery({ queryKey: [...scope, 'pocket-games'], queryFn: () => source.listPocketGames(userId!), enabled: !!userId });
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
