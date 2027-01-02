import { groupPreviewRounds } from '@/components/tournaments/Preview/groupPreviewRounds';
import { getRecord } from '@/components/tournaments/utils/tournaments.utils';

describe('tournament preview rounds', () => {
  it('matches per-card filtering for interleaved games, ties and empty tournaments', () => {
    const rounds = [
      { tournament: 'a', result: ['W', 'L', 'W'] },
      { tournament: 'b', result: ['L'] },
      { tournament: 'a', result: ['W', 'L'] },
      { tournament: 'b', result: ['W'] },
    ];
    const grouped = groupPreviewRounds(rounds);

    for (const id of ['a', 'b', 'c']) {
      expect(grouped.get(id) ?? []).toEqual(rounds.filter(round => round.tournament === id));
    }
    expect(getRecord(grouped.get('a') ?? [])).toBe('1-0-1');
    expect(getRecord(grouped.get('b') ?? [])).toBe('1-1');
    expect(getRecord(grouped.get('c') ?? [])).toBe('0-0');
  });

  it('starts empty for a pending or empty response', () => {
    expect(groupPreviewRounds(undefined).size).toBe(0);
    expect(groupPreviewRounds(null).size).toBe(0);
    expect(groupPreviewRounds([]).size).toBe(0);
  });
});
