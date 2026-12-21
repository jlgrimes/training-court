import React from 'react';
import { render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MatchupsTable } from '@/components/premium/matchups/MatchupsTable';
import { DeckMatchupsDetail } from '@/components/premium/matchups/DeckMatchupsDetail';
import { UNKNOWN_DECK, convertAggregatesToMatchups, isNoDeck } from '@/components/premium/matchups/CombinedMatchups/CombinedMatchups.utils';
import { flattenMatchupsToDeckSummary } from '@/components/premium/matchups/Matchups.utils';
import type { MatchupAggregateRow } from '@/components/premium/matchups/Matchups.types';

jest.mock('gt-react', () => ({
  T: ({ id, children }: { id: string; children: React.ReactNode }) => <span data-gt-id={id}>{children}</span>,
  useGT: () => (text: string) => text,
}));

const row = (deck: string | null, oppDeck: string | null, wins: number, losses: number): MatchupAggregateRow => ({
  source: 'Tournament Rounds',
  deck: deck as string,
  decklist_id: null,
  opp_deck: oppDeck as string,
  format: 'Standard',
  wins,
  losses,
  ties: 0,
  going_first_wins: 0,
  going_first_losses: 0,
  going_first_ties: 0,
  going_second_wins: 0,
  going_second_losses: 0,
  going_second_ties: 0,
  last_played: '2026-10-17T00:00:00Z',
});

// A tournament whose deck was never picked (rounds vs Dragapult and vs an unset opponent deck),
// plus a normal Gardevoir game.
const matchups = convertAggregatesToMatchups([
  row(null, 'dragapult', 2, 1),
  row('', null, 1, 0),
  row('gardevoir', 'dragapult', 1, 0),
]);

describe('Stats: games with no deck set are labeled, not shown as an "Unknown" archetype', () => {
  it('only the no-deck key counts as no deck', () => {
    expect(isNoDeck(UNKNOWN_DECK)).toBe(true);
    expect(isNoDeck('')).toBe(true);
    expect(isNoDeck('gardevoir')).toBe(false);
  });

  it('deck list labels the no-deck row "No deck set" at every width', () => {
    render(<MatchupsTable matchups={flattenMatchupsToDeckSummary(matchups)} />);
    const label = screen.getByText('No deck set');
    expect(label).not.toHaveClass('hidden');
    expect(within(label.closest('tr') as HTMLElement).getByText('3-1')).toBeInTheDocument();
    expect(screen.queryByText('Unknown')).toBeNull();
    // Real decks keep their archetype name (still hidden below md, as before).
    expect(screen.getByText('Gardevoir')).toHaveClass('hidden', 'md:block');
  });

  it('deck detail names the bucket, explains it, and labels an unset opponent deck', () => {
    render(<DeckMatchupsDetail deckName={UNKNOWN_DECK} deckMatchup={matchups[UNKNOWN_DECK]} handleExitDetailView={jest.fn()} />);
    expect(screen.getAllByText('No deck set')).toHaveLength(2); // header + opponent row
    const hint = screen.getByText(/where you didn.t pick a deck/);
    expect(hint).toHaveAttribute('data-gt-id', 'matchups.noDeck.hint');
    expect(hint).toHaveTextContent('Set the deck on the tournament to move them.');
    expect(screen.getByText('Dragapult')).toBeInTheDocument();
    expect(screen.queryByText('Unknown')).toBeNull();
  });

  it('a real deck gets no hint', () => {
    render(<DeckMatchupsDetail deckName="gardevoir" deckMatchup={matchups.gardevoir} handleExitDetailView={jest.fn()} />);
    expect(screen.getByText('Gardevoir')).toBeInTheDocument();
    expect(screen.queryByText(/where you didn.t pick a deck/)).toBeNull();
  });
});
