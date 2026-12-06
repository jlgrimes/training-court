import { render, screen } from '@testing-library/react';
import TournamentRoundList from '../../components/tournaments/TournamentRoundList';
import { Database } from '../../database.types';

jest.mock('gt-react', () => ({
  T: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

jest.mock('../../components/tournaments/TournamentRound', () => ({
  TournamentRound: ({ round }: { round: Database['public']['Tables']['tournament rounds']['Row'] }) => (
    <div data-testid="round-row">{round.round_num}</div>
  ),
}));

type Tournament = Database['public']['Tables']['tournaments']['Row'];
type Round = Database['public']['Tables']['tournament rounds']['Row'];

function createTournament(): Tournament {
  return {
    id: 't-1',
    category: null,
    created_at: '2026-01-01T00:00:00.000Z',
    date_from: '2026-01-01',
    date_to: '2026-01-01',
    deck: null,
    decklist_id: null,
    format: null,
    hat_type: null,
    name: 'Test Tournament',
    notes: null,
    placement: null,
    user: 'user-1',
  };
}

function createRounds(count: number): Round[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `round-${idx + 1}`,
    created_at: '2026-01-01T00:00:00.000Z',
    deck: null,
    match_end_reason: null,
    result: ['W'],
    round_num: idx + 1,
    tournament: 't-1',
    turn_orders: null,
    user: 'user-1',
  }));
}

describe('TournamentRoundList', () => {
  it('renders all rows at full size without scaling to the viewport', () => {
    const { container } = render(
      <TournamentRoundList
        tournament={createTournament()}
        userId="user-1"
        rounds={createRounds(25)}
        updateClientRoundsOnEdit={jest.fn()}
      />
    );

    expect(screen.getAllByTestId('round-row')).toHaveLength(25);
    expect(screen.getByText('Round')).toBeTruthy();
    expect(screen.getByText('Deck')).toBeTruthy();
    expect(screen.getByText('Result')).toBeTruthy();

    const root = container.firstElementChild as HTMLElement;
    expect(root.style.transform).toBe('');
    expect(root.style.height).toBe('');
    expect(root.className).not.toContain('origin-top-left');
  });
});
