import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import { useImportLog, useSaveRound, useSaveTournament } from '@/data/queries';
import { track } from '@/lib/analytics';

const mockSource = {
  saveTournament: jest.fn().mockResolvedValue({ id: 't' }),
  saveRound: jest.fn().mockResolvedValue(undefined),
  importLog: jest.fn().mockResolvedValue({ id: 'l' }),
};
jest.mock('@/auth/auth-provider', () => ({ useAuth: () => ({ userId: 'player', source: mockSource, isDemo: false }) }));
jest.mock('@/lib/analytics', () => ({ track: jest.fn() }));

test('only successful new records count as activation; edits and errors are separate', async () => {
  const client = new QueryClient();
  const { result } = await renderHook(() => ({
    tournament: useSaveTournament('ptcg'), round: useSaveRound('ptcg', 't'), log: useImportLog(),
  }), { wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider> });
  const tournament = { name: 'private', dateFrom: new Date(), dateTo: new Date(), category: null, format: null, placement: null };
  const round = { roundNum: 1, newId: 'r', result: ['W'], deck: null, turnOrders: [], matchEndReason: null };
  await act(async () => {
    await result.current.tournament.mutateAsync(tournament);
    await result.current.tournament.mutateAsync({ ...tournament, id: 't' });
    await result.current.round.mutateAsync(round);
    await result.current.round.mutateAsync({ ...round, id: 'r' });
    const log = { log: 'private', playerName: 'private', archetype: null, oppArchetype: null, turnOrder: '1', result: 'W', format: null } as const;
    await result.current.log.mutateAsync(log);
    await result.current.log.mutateAsync({ ...log, locked: true });
    mockSource.importLog.mockRejectedValueOnce(new Error('private'));
    await expect(result.current.log.mutateAsync(log)).rejects.toThrow('private');
  });
  expect(jest.mocked(track).mock.calls).toEqual([
    ...[
      'tournament_created', 'tournament_edited', 'tournament_round_added', 'tournament_round_edited',
      'battle_log_imported',
    ].map(event => [['live', 'player'], event]),
    [['live', 'player'], 'battle_log_imported', { locked: true }],
    [['live', 'player'], 'battle_log_save_failed'],
  ]);
});
