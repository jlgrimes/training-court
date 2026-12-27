/**
 * Tournament lists must not make a failed read look like deleted data
 * (feedback 970, 986, 994, 997, 1012).
 *
 * From Sep 8 to Dec 4 2026 the Pocket list selected `hat_type`, a column pocket_tournaments
 * doesn't have; PostgREST answered 400 and the list rendered blank, so Pocket players reported
 * their history as deleted while every row was still in the database. Separately, players who
 * signed into a second (empty) account read the empty list as deleted data.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { SWRConfig } from 'swr';
import { RecoilRoot } from 'recoil';
import { userAtom } from '../../app/recoil/atoms/user';
import { MyPocketTournamentPreviews } from '../../components/pocket/tournaments/Preview/MyPocketTournamentPreviews';
import { MyTournamentPreviews } from '../../components/tournaments/Preview/MyTournamentPreviews';
import { TournamentsHomePreview } from '../../components/tournaments/TournamentsHome/TournamentsHomePreview';

jest.mock('gt-react', () => {
  const fill = (text: string, vars: Record<string, unknown> = {}) => text.replace(/\{(\w+)\}/g, (_, key) => String(vars[key] ?? ''));
  return {
    T: ({ children }: { children: ReactNode }) => <>{children}</>,
    useGT: () => fill,
  };
});
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }) }));

// Rows render as their name; the preview cards themselves are not under test.
jest.mock('../../components/pocket/tournaments/Preview/PocketTournamentPreview', () => ({
  __esModule: true,
  default: ({ tournament }: { tournament: { name: string } }) => <div>{tournament.name}</div>,
}));
jest.mock('../../components/tournaments/Preview/TournamentPreview', () => ({
  __esModule: true,
  default: ({ tournament }: { tournament: { name: string } }) => <div>{tournament.name}</div>,
}));
jest.mock('../../components/tournaments/TournamentCreate', () => ({ __esModule: true, default: () => null }));

// Supabase: each awaited query resolves with the next queued response for its table.
type Response = { data: unknown; error: unknown };
const responses: Record<string, Response[]> = {};
const signOut = jest.fn(async () => ({ error: null }));
const queue = (table: string, ...items: Response[]) => {
  responses[table] = [...(responses[table] ?? []), ...items];
};
jest.mock('../../utils/supabase/client', () => ({
  createClient: () => ({
    auth: { signOut },
    rpc: async () => ({ data: [], error: null }),
    from: (table: string) => {
      const chain: any = new Proxy({}, {
        get: (_target, prop: string) => {
          if (prop === 'then') {
            const response = responses[table]?.shift() ?? { data: [], error: null };
            return (resolve: (value: unknown) => void) => resolve(response);
          }
          return () => chain;
        },
      });
      return chain;
    },
  }),
}));

// The exact error production returned for the Pocket list query between Sep 8 and Dec 4 2026.
const missingColumn = {
  code: '42703',
  details: null,
  hint: null,
  message: 'column pocket_tournaments.hat_type does not exist',
};

const user = { id: 'user-1', email: 'player@example.com' } as any;

function renderWithProviders(ui: ReactNode) {
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0, shouldRetryOnError: false }}>
      <RecoilRoot initializeState={({ set }) => set(userAtom, user)}>{ui}</RecoilRoot>
    </SWRConfig>
  );
}

const pocketTournament = {
  id: 'pt-1',
  created_at: '2026-09-06T17:36:13Z',
  user: 'user-1',
  name: 'Sunday Pocket Cup',
  date_from: '2026-09-06',
  date_to: '2026-09-06',
  category: 'local',
  format: null,
  placement: 't4',
  notes: null,
};

beforeEach(() => {
  for (const key of Object.keys(responses)) delete responses[key];
  signOut.mockClear();
});

describe('tournament lists when the read fails', () => {
  it('Pocket list shows a load error instead of a blank list, and retry recovers the rows', async () => {
    queue('pocket_tournaments', { data: null, error: missingColumn });
    renderWithProviders(<MyPocketTournamentPreviews userId="user-1" />);

    expect((await screen.findByTestId('tournament-list-error')).textContent).toContain('Nothing was deleted');
    expect(screen.queryByText(/You can add tournaments/)).toBeNull();

    queue('pocket_tournaments', { data: [pocketTournament], error: null });
    queue('pocket_tournament_rounds', { data: [], error: null });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    });

    expect(await screen.findByText('Sunday Pocket Cup')).toBeTruthy();
    expect(screen.queryByTestId('tournament-list-error')).toBeNull();
  });

  it('PTCG list keeps the tournaments and flags the failure when only the rounds read fails', async () => {
    const leagueCup = { ...pocketTournament, name: 'League Cup', hat_type: null, decklist_id: null, statler_tournament_id: null };
    // Two reads of `tournaments`: the list page and the filter-menu facets.
    queue('tournaments', { data: [leagueCup], error: null }, { data: [leagueCup], error: null });
    queue('tournament rounds', { data: null, error: { message: 'Failed to fetch' } });
    renderWithProviders(<MyTournamentPreviews user={user} />);

    expect(await screen.findByTestId('tournament-list-error')).toBeTruthy();
    expect(screen.getByText('League Cup')).toBeTruthy();
  });

  it('PTCG home widget no longer tells the player they have no tournaments when the read fails', async () => {
    queue('tournaments', { data: null, error: { message: 'Failed to fetch' } });
    renderWithProviders(<TournamentsHomePreview />);

    expect(await screen.findByTestId('tournament-list-error')).toBeTruthy();
    expect(screen.queryByText(/You can add tournaments/)).toBeNull();
  });
});

describe('empty tournament list', () => {
  it('names the signed-in email and offers to sign in with a different one', async () => {
    queue('tournaments', { data: [], error: null });
    renderWithProviders(<MyTournamentPreviews user={user} />);

    expect(await screen.findByText(/You can add tournaments/)).toBeTruthy();
    expect(screen.getByTestId('account-hint').textContent).toContain('Signed in as player@example.com');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Sign in with a different email' }));
    });
    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
  });

  it('keeps the Pocket home preview free of the account hint', async () => {
    queue('pocket_tournaments', { data: [], error: null });
    renderWithProviders(<MyPocketTournamentPreviews userId="user-1" limit={5} showFilters={false} />);

    expect(await screen.findByText(/You can add tournaments/)).toBeTruthy();
    expect(screen.queryByTestId('account-hint')).toBeNull();
  });
});
