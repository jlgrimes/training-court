/**
 * Saving a deck or a round left the tournament lists as they were: a question mark and 0-0
 * (feedback 913, 952, 985). The list and the page share one SWR cache here, as they do in the app.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SWRConfig } from 'swr';
import { RecoilRoot } from 'recoil';
import { TournamentPageClient } from '../../components/tournaments/TournamentContainer/TournamentPageClient';
import { useTournaments } from '../../hooks/tournaments/useTournaments';
import { useTournamentRounds } from '../../hooks/tournaments/useTournamentRounds';
import { isTournamentCacheKeyForUser } from '../../lib/swr-options';
import { userAtom } from '../../app/recoil/atoms/user';

jest.mock('gt-react', () => ({
  T: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useGT: () => (text: string) => text,
}));
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('typescript-cookie', () => ({ getCookie: () => undefined, removeCookie: jest.fn() }), { virtual: true });

// The "database": the page writes to it and the lists read from it.
const mockDb = { deck: null as string | null, rounds: [] as { id: string }[] };
jest.mock('../../hooks/tournaments/useTournaments.utils', () => ({
  tournamentFilterKey: () => '',
  fetchTournaments: async () => [{ id: 't1', deck: mockDb.deck }],
}));
jest.mock('../../hooks/tournaments/useTournamentRounds.utils', () => ({
  fetchTournamentRounds: async () => [...mockDb.rounds],
}));
jest.mock('../../utils/supabase/client', () => ({
  createClient: () => ({
    from: () => ({
      update: ({ deck }: { deck: string }) => ({ eq: async () => { mockDb.deck = deck; return { error: null }; } }),
    }),
  }),
}));

jest.mock('../../components/archetype/sprites/sprites.utils', () => ({ fetchLimitlessSprites: async () => [] }));
jest.mock('../../components/archetype/sprites/Sprite', () => ({ Sprite: ({ name }: { name: string | null }) => <span>{name}</span> }));
jest.mock('../../components/archetype/AddArchetype/AddArchetype', () => ({
  AddArchetype: ({ setArchetype }: { setArchetype: (deck: string) => void }) => (
    <button type="button" onClick={() => setArchetype('lugia')}>pick lugia</button>
  ),
}));
jest.mock('../../components/profile-cards/TournamentPoints', () => ({ TournamentPoints: () => null }));
jest.mock('../../components/tournaments/TournamentContainer/TournamentEditDialog', () => ({ TournamentEditDialog: () => null }));
jest.mock('../../components/tournaments/TournamentContainer/TournamentNotesDialog', () => ({ TournamentNotesDialog: () => null }));
jest.mock('../../components/tournaments/TournamentContainer/TournamentDeleteDialog', () => ({ TournamentDeleteDialog: () => null }));
jest.mock('../../components/hats/HatEditDialog', () => ({ HatEditDialog: () => null }));
jest.mock('../../components/tournaments/TournamentRoundList', () => ({ __esModule: true, default: () => null }));
jest.mock('../../components/tournaments/AddTournamentRound/AddTournamentRound', () => ({
  __esModule: true,
  default: ({ updateClientRounds }: { updateClientRounds: (round: unknown) => void }) => (
    <button onClick={() => {
      const round = { id: 'r1', round_num: 1, result: ['W'], tournament: 't1' };
      mockDb.rounds.push(round);
      updateClientRounds(round);
    }}>save round</button>
  ),
}));

const OWNER = { id: 'user-1' } as any;
const tournament = {
  id: 't1', user: OWNER.id, name: 'League Cup', deck: null, decklist_id: null, hat_type: null, category: null, format: null,
  placement: null, notes: null, created_at: '2026-08-22T12:00:00Z', date_from: '2026-08-22', date_to: '2026-08-22',
} as any;

function List() {
  const { data: tournaments } = useTournaments(OWNER.id, 26);
  const { data: rounds } = useTournamentRounds(OWNER.id, ['t1']);
  if (!tournaments || !rounds) return null;
  return <p>list: {tournaments[0].deck ?? 'question mark'}, {rounds.length} rounds</p>;
}

// One SWRConfig for the whole visit: a second one would forget when the list was last loaded.
const visit = (screenToShow: React.ReactNode) => (
  <SWRConfig value={{ provider: () => new Map() }}>
    <RecoilRoot initializeState={({ set }) => set(userAtom, OWNER)}>{screenToShow}</RecoilRoot>
  </SWRConfig>
);

describe('tournament lists after saving on the tournament page', () => {
  beforeEach(() => { window.scrollTo = jest.fn(); });

  it('show the new deck and round when the player goes straight back', async () => {
    const { rerender } = render(visit(<List />));
    await screen.findByText('list: question mark, 0 rounds');

    rerender(visit(<TournamentPageClient tournamentId="t1" initialTournament={tournament} initialRounds={[]} />));
    fireEvent.click(await screen.findByRole('button', { name: 'Add deck' }));
    fireEvent.click(screen.getByText('pick lugia'));
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save' })); });
    await waitFor(() => expect(mockDb.deck).toBe('lugia'));
    await act(async () => { fireEvent.click(screen.getByText('save round')); });

    rerender(visit(<List />));
    expect(await screen.findByText('list: lugia, 1 rounds')).toBeTruthy();
  });
});

describe('isTournamentCacheKeyForUser', () => {
  it('matches only this player\'s tournament data', () => {
    expect(isTournamentCacheKeyForUser(['tournaments', 'user-1', 26], 'user-1')).toBe(true);
    expect(isTournamentCacheKeyForUser(['pocket-tournament-rounds', 'user-1', 'a,b'], 'user-1')).toBe(true);
    expect(isTournamentCacheKeyForUser(['matchups', 'user-1'], 'user-1')).toBe(true);
    expect(isTournamentCacheKeyForUser(['tournaments', 'user-2', 26], 'user-1')).toBe(false);
    expect(isTournamentCacheKeyForUser(['live-logs', 'user-1'], 'user-1')).toBe(false);
    expect(isTournamentCacheKeyForUser(['tournaments', undefined], undefined)).toBe(false);
    expect(isTournamentCacheKeyForUser('limitless-sprites', 'user-1')).toBe(false);
  });
});
