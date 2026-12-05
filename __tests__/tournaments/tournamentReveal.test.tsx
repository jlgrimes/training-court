import { render, screen } from '@testing-library/react';
import { getRevealedTournamentDeck, isTournamentOver } from '@/components/tournaments/utils/tournaments.utils';
import TournamentPreview from '@/components/tournaments/Preview/TournamentPreview';
import PocketTournamentPreview from '@/components/pocket/tournaments/Preview/PocketTournamentPreview';

jest.mock('../../components/HoverPrefetchLink', () => ({
  HoverPrefetchLink: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
jest.mock('../../components/archetype/sprites/Sprite', () => ({
  Sprite: ({ name }: { name: string | null }) => <div data-testid="sprite">{name ?? 'question-mark'}</div>,
}));

describe('isTournamentOver', () => {
  // Local-time constructors, so the test is timezone independent.
  const at = (y: number, m: number, d: number, h = 0, min = 0, s = 0) => new Date(y, m - 1, d, h, min, s);

  it('is not over during the last day, including its last second', () => {
    expect(isTournamentOver('2026-12-06', at(2026, 12, 6, 0, 0, 0))).toBe(false);
    expect(isTournamentOver('2026-12-06', at(2026, 12, 6, 23, 59, 59))).toBe(false);
  });

  it('is over at the next local midnight', () => {
    expect(isTournamentOver('2026-12-06', at(2026, 12, 7, 0, 0, 0))).toBe(true);
    expect(isTournamentOver('2026-12-06', at(2026, 12, 20))).toBe(true);
  });

  it('uses only the date part of the stored noon-UTC format', () => {
    const stored = '2026-12-06T12:00:00.000Z';
    // The old check (date_to as an instant) flipped mid-event; this one waits for the end of the day.
    expect(isTournamentOver(stored, at(2026, 12, 6, 4, 0, 0))).toBe(false);
    expect(isTournamentOver(stored, at(2026, 12, 6, 23, 59, 59))).toBe(false);
    expect(isTournamentOver(stored, at(2026, 12, 7, 0, 0, 0))).toBe(true);
  });

  it('is not over before the tournament starts', () => {
    expect(isTournamentOver('2026-12-06', at(2026, 12, 1))).toBe(false);
  });

  it('treats a missing or unparseable end date as over', () => {
    expect(isTournamentOver(null)).toBe(true);
    expect(isTournamentOver('garbage')).toBe(true);
  });

  it('accepts a timestamp number as now', () => {
    expect(isTournamentOver('2026-12-06', at(2026, 12, 7).getTime())).toBe(true);
  });
});

describe('getRevealedTournamentDeck', () => {
  it('hides the deck from non-owners until the tournament is over', () => {
    expect(getRevealedTournamentDeck({ deck: 'gardevoir', date_to: '2099-01-01T12:00:00.000Z' })).toBeNull();
    expect(getRevealedTournamentDeck({ deck: 'gardevoir', date_to: '2020-01-01T12:00:00.000Z' })).toBe('gardevoir');
  });

  it('shows the deck to the owner while the tournament is still running', () => {
    expect(getRevealedTournamentDeck({ deck: 'gardevoir', date_to: '2099-01-01T12:00:00.000Z' }, Date.now(), true)).toBe('gardevoir');
  });
});

describe('tournament preview cards', () => {
  const base = { id: 't1', name: 'League Cup', date_from: '2099-01-01', placement: null, hat_type: null, category: null, format: null };

  it('shows a question mark on the PTCG preview while the tournament is running, the deck after', () => {
    const rounds: any[] = [];
    const { unmount } = render(<TournamentPreview tournament={{ ...base, deck: 'gardevoir', date_to: '2099-01-01T12:00:00.000Z' } as any} rounds={rounds} />);
    expect(screen.getByTestId('sprite').textContent).toBe('question-mark');
    unmount();

    render(<TournamentPreview tournament={{ ...base, deck: 'gardevoir', date_to: '2020-01-01T12:00:00.000Z' } as any} rounds={rounds} />);
    expect(screen.getByTestId('sprite').textContent).toBe('gardevoir');
  });

  it('shows the owner their deck on the PTCG preview while the tournament is running', () => {
    render(<TournamentPreview tournament={{ ...base, deck: 'gardevoir', date_to: '2099-01-01T12:00:00.000Z' } as any} rounds={[]} isOwner />);
    expect(screen.getByTestId('sprite').textContent).toBe('gardevoir');
  });

  it('does the same on the Pocket preview', () => {
    const rounds: any[] = [];
    const { unmount } = render(<PocketTournamentPreview tournament={{ ...base, deck: 'gardevoir', date_to: '2099-01-01T12:00:00.000Z' } as any} rounds={rounds} />);
    expect(screen.getByTestId('sprite').textContent).toBe('question-mark');
    unmount();

    render(<PocketTournamentPreview tournament={{ ...base, deck: 'gardevoir', date_to: '2020-01-01T12:00:00.000Z' } as any} rounds={rounds} />);
    expect(screen.getByTestId('sprite').textContent).toBe('gardevoir');
  });

  it('shows the owner their deck on the Pocket preview while the tournament is running', () => {
    render(<PocketTournamentPreview tournament={{ ...base, deck: 'gardevoir', date_to: '2099-01-01T12:00:00.000Z' } as any} rounds={[]} isOwner />);
    expect(screen.getByTestId('sprite').textContent).toBe('gardevoir');
  });
});
