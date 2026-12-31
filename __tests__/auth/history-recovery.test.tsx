import { act, fireEvent, render, screen } from '@testing-library/react';
import { SWRConfig } from 'swr';
import { usePaginatedLiveLogs } from '@/hooks/logs/usePaginatedLiveLogs';
import { usePocketGames } from '@/hooks/pocket/usePocketGames';
import { useTournaments } from '@/hooks/tournaments/useTournaments';
import { HistoryLoadError } from '@/components/HistoryLoadError';

const mockLogs = jest.fn();
const mockGames = jest.fn();
const mockDecks = jest.fn();
const mockEvents = jest.fn();

jest.mock('gt-react', () => ({ T: ({ children }: { children: string }) => children }));
jest.mock('../../utils/supabase/client', () => ({
  createClient: () => ({
    rpc: mockDecks,
    from: (table: string) => ({
      select() { return this; },
      eq() { return this; },
      order() { return this; },
      range: mockLogs,
      returns: table === 'tournaments' ? mockEvents : mockGames,
    }),
  }),
}));

function Panels() {
  const logs = usePaginatedLiveLogs('A', 0);
  const games = usePocketGames('A');
  const events = useTournaments('A');
  return <>
    <section aria-label="logs">{logs.error ? <HistoryLoadError retry={logs.mutate} /> : logs.data?.length}</section>
    <section aria-label="games">{games.error ? <HistoryLoadError retry={games.mutate} /> : games.data?.length}</section>
    <section aria-label="events">{events.error ? <HistoryLoadError retry={events.mutate} /> : events.data?.length}</section>
  </>;
}

it('retries each denied read independently and bounds the wait for deck enrichment', async () => {
  jest.useFakeTimers();
  try {
    const denied = { error: { code: '42501' }, data: null };
    mockLogs.mockResolvedValueOnce(denied).mockResolvedValueOnce({ data: [] });
    mockGames.mockResolvedValueOnce(denied).mockResolvedValueOnce({ data: [{ id: 'game' }] });
    mockEvents.mockResolvedValue({ data: [{ id: 'event' }] });
    mockDecks.mockImplementationOnce(() => new Promise(() => {})).mockResolvedValue({ data: [] });
    await act(async () => {
      render(<SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}><Panels /></SWRConfig>);
    });
    expect(screen.getAllByRole('alert')).toHaveLength(2);
    expect(mockDecks).toHaveBeenCalledWith('get_tournament_decks', { ids: ['event'] });
    const retry = async () => {
      await act(async () => { fireEvent.click(screen.getAllByRole('button')[0]); });
    };
    await retry();
    expect(screen.getByLabelText('logs').textContent).toBe('0');
    expect(mockGames).toHaveBeenCalledTimes(1);
    await retry();
    expect(screen.getByLabelText('games').textContent).toBe('1');
    await act(() => jest.advanceTimersByTimeAsync(20001));
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    await retry();
    expect(screen.getByLabelText('events').textContent).toBe('1');
    expect(mockLogs).toHaveBeenCalledTimes(2);
    expect(mockGames).toHaveBeenCalledTimes(2);
  } finally {
    jest.useRealTimers();
  }
});
