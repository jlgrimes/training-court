/**
 * Changing a round saved as an ID, no show or bye into a played round (feedback 943).
 * Uses the real result and outcome toggles; only the deck picker is a stand-in.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import TournamentRoundEdit from '../../components/tournaments/AddTournamentRound/TournamentRoundEdit';
import { Database } from '../../database.types';

type Round = Database['public']['Tables']['tournament rounds']['Row'];

jest.mock('gt-react', () => ({ useGT: () => (text: string) => text }));
jest.mock('../../components/ui/use-toast', () => ({ useToast: () => ({ toast: jest.fn() }) }));
jest.mock('../../components/archetype/AddArchetype/AddArchetype', () => ({
  AddArchetype: ({ archetype, setArchetype, isDisabled }: { archetype?: string; setArchetype: (deck: string) => void; isDisabled?: boolean }) => (
    <>
      <span data-testid="deck">{archetype}</span>
      <button type="button" disabled={isDisabled} onClick={() => setArchetype('gardevoir')}>pick deck</button>
      <button type="button" disabled={isDisabled} onClick={() => setArchetype('')}>clear deck</button>
    </>
  ),
}));

const saved: unknown[] = [];
jest.mock('../../utils/supabase/client', () => ({
  createClient: () => ({
    from: () => {
      const chain: any = {
        update: (details: unknown) => { saved.push(details); return chain; },
        eq: () => chain,
        select: () => chain,
        returns: () => chain,
        single: async () => ({ data: {}, error: null }),
      };
      return chain;
    },
  }),
}));

const round = (extra: Partial<Round>): Round => ({
  id: 'round-2', created_at: '2026-08-14T12:00:00.000Z', deck: null, match_end_reason: null, result: ['W'],
  round_num: 2, tournament: 'tournament-1', turn_orders: [], user: 'user-1', ...extra,
});

const renderEditor = (existingRound?: Round) => render(
  <TournamentRoundEdit editing setEditing={jest.fn()} tournamentId="tournament-1" userId="user-1" editedRoundNumber={2} existingRound={existingRound} updateClientRounds={jest.fn()} />
);
const outcome = (name: string) => screen.getByRole('radio', { name });

beforeEach(() => { saved.length = 0; });

describe('changing how a round ended', () => {
  it.each(['Bye', 'No show', 'ID'])('picking an opponent on a saved %s turns it into a played round', async (reason) => {
    renderEditor(round({ match_end_reason: reason }));
    expect(outcome(reason).getAttribute('aria-checked')).toBe('true');

    fireEvent.click(screen.getByText('pick deck'));
    expect(outcome(reason).getAttribute('aria-checked')).toBe('false');
    // The automatic result goes too, so the player has to enter the real one.
    expect((screen.getByRole('button', { name: 'Update round' }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getAllByRole('radio', { name: 'L' })[0]);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Update round' })); });
    await waitFor(() => expect(saved).toEqual([{ deck: 'gardevoir', match_end_reason: null, result: ['L'], turn_orders: [] }]));
  });

  it('clearing a leftover deck keeps the bye', () => {
    renderEditor(round({ match_end_reason: 'Bye', deck: 'dragapult' }));
    fireEvent.click(screen.getByText('clear deck'));
    expect(outcome('Bye').getAttribute('aria-checked')).toBe('true');
  });

  it('a deck picked before the outcome is kept', () => {
    renderEditor();
    fireEvent.click(screen.getByText('pick deck'));
    fireEvent.click(outcome('ID'));
    expect(outcome('ID').getAttribute('aria-checked')).toBe('true');
    expect(screen.getByTestId('deck').textContent).toBe('gardevoir');
  });

  it('an outcome tapped by mistake no longer looks selected once undone', () => {
    renderEditor();
    fireEvent.click(outcome('Bye'));
    expect(outcome('Bye').getAttribute('aria-checked')).toBe('true');
    fireEvent.click(outcome('Bye'));
    expect(outcome('Bye').getAttribute('aria-checked')).toBe('false');
  });
});
