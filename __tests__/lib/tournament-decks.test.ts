import { attachPocketTournamentDecks, attachTournamentDecks, attachTournamentPageDeck, POCKET_TOURNAMENT_COLUMNS, TOURNAMENT_COLUMNS } from '@/lib/tournament-decks';

const client = (result: { data?: unknown; error?: unknown }) => ({ rpc: jest.fn().mockResolvedValue({ data: result.data ?? null, error: result.error ?? null }) });

describe('tournament deck columns', () => {
  it('never selects the locked deck columns directly', () => {
    for (const columns of [TOURNAMENT_COLUMNS, POCKET_TOURNAMENT_COLUMNS]) {
      const list = columns.split(',');
      expect(list).not.toContain('deck');
      expect(list).not.toContain('statler_code');
      expect(list).not.toContain('*');
    }
  });

  it('does not select hat_type on pocket_tournaments (no such column)', () => {
    expect(POCKET_TOURNAMENT_COLUMNS.split(',')).not.toContain('hat_type');
  });
});

describe('attachTournamentDecks', () => {
  it('merges visible decks by id and nulls hidden or missing ones', async () => {
    const supabase = client({ data: [
      { id: 'a', deck: 'gardevoir', statler_code: 'pult-5vq' },
      { id: 'b', deck: null, statler_code: null },
    ] });
    const rows = await attachTournamentDecks(supabase as any, [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }]);

    expect(supabase.rpc).toHaveBeenCalledWith('get_tournament_decks', { ids: ['a', 'b', 'c'] });
    expect(rows).toEqual([
      { id: 'a', name: 'A', deck: 'gardevoir', statler_code: 'pult-5vq' },
      { id: 'b', name: 'B', deck: null, statler_code: null },
      { id: 'c', name: 'C', deck: null, statler_code: null },
    ]);
  });

  it('skips the RPC for an empty list', async () => {
    const supabase = client({ data: [] });
    expect(await attachTournamentDecks(supabase as any, [])).toEqual([]);
    expect(supabase.rpc).not.toHaveBeenCalled();
  });

  it('keeps the rows (deck unknown) if the RPC fails', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const supabase = client({ error: { message: 'boom' } });
    expect(await attachTournamentDecks(supabase as any, [{ id: 'a' }])).toEqual([{ id: 'a', deck: null, statler_code: null }]);
    spy.mockRestore();
  });
});

describe('attachPocketTournamentDecks', () => {
  it('uses the pocket RPC', async () => {
    const supabase = client({ data: [{ id: 'p', deck: 'pikachu' }] });
    expect(await attachPocketTournamentDecks(supabase as any, [{ id: 'p' }])).toEqual([{ id: 'p', deck: 'pikachu' }]);
    expect(supabase.rpc).toHaveBeenCalledWith('get_pocket_tournament_decks', { ids: ['p'] });
  });
});

describe('attachTournamentPageDeck', () => {
  it('uses the page RPC and accepts early-revealed sprites with a hidden Statler code', async () => {
    const supabase = client({ data: [{ deck: 'gardevoir', statler_code: null, sprites_public: true }] });

    expect(await attachTournamentPageDeck(supabase as any, { id: 'a' })).toEqual({
      id: 'a', deck: 'gardevoir', statler_code: null, sprites_public: true,
    });
    expect(supabase.rpc).toHaveBeenCalledWith('get_tournament_page_deck', { tournament_id: 'a' });
  });

  it('falls back to the old visibility function before the migration', async () => {
    const supabase = client({ data: [{ id: 'a', deck: 'gardevoir', statler_code: null }] });
    supabase.rpc.mockResolvedValueOnce({ data: null, error: { code: 'PGRST202' } });

    expect(await attachTournamentPageDeck(supabase as any, { id: 'a' })).toEqual({
      id: 'a', deck: 'gardevoir', statler_code: null,
    });
    expect(supabase.rpc).toHaveBeenLastCalledWith('get_tournament_decks', { ids: ['a'] });
  });
});
