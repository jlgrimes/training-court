import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Tournament decks are not directly selectable (see supabase/migrations/20261204140000_lock_tournament_deck_columns.sql).
 * Select these columns instead of `*`, then attach the deck with attachTournamentDecks / attachPocketTournamentDecks,
 * which return it only to the owner or once the tournament is over (null otherwise).
 */
export const TOURNAMENT_COLUMNS =
  'id,created_at,user,name,date_from,date_to,category,placement,format,notes,hat_type,decklist_id,statler_tournament_id';

export const POCKET_TOURNAMENT_COLUMNS = 'id,created_at,user,name,date_from,date_to,category,format,placement,notes';

type AnyClient = Pick<SupabaseClient, 'rpc'>;
type WithId = { id: string };

async function fetchDecks<T extends Record<string, unknown>>(
  supabase: AnyClient,
  fn: string,
  ids: string[]
): Promise<Map<string, T>> {
  const byId = new Map<string, T>();
  if (ids.length === 0) return byId;

  const { data, error } = await (supabase.rpc as any)(fn, { ids });
  if (error) {
    // Don't break the page over decks: they just render as unknown.
    console.error(`Error fetching tournament decks (${fn}):`, error);
    return byId;
  }
  for (const row of (data ?? []) as (T & WithId)[]) byId.set(row.id, row);
  return byId;
}

export async function attachTournamentDecks<T extends WithId>(
  supabase: AnyClient,
  rows: T[]
): Promise<(T & { deck: string | null; statler_code: string | null })[]> {
  const decks = await fetchDecks<{ deck: string | null; statler_code: string | null }>(
    supabase,
    'get_tournament_decks',
    rows.map((row) => row.id)
  );
  return rows.map((row) => ({
    ...row,
    deck: decks.get(row.id)?.deck ?? null,
    statler_code: decks.get(row.id)?.statler_code ?? null,
  }));
}

export async function attachTournamentPageDeck<T extends WithId>(supabase: AnyClient, row: T) {
  const { data, error } = await supabase.rpc('get_tournament_page_deck', { tournament_id: row.id });
  if (!error) {
    const details = data?.[0];
    return {
      ...row,
      deck: details?.deck ?? null,
      statler_code: details?.statler_code ?? null,
      sprites_public: details?.sprites_public ?? false,
    };
  }

  // Older databases can still load tournament decks while the reveal migration rolls out.
  if (error.code !== 'PGRST202') console.error('Error fetching tournament page deck:', error);
  const [withDeck] = await attachTournamentDecks(supabase, [row]);
  return withDeck;
}

export async function attachPocketTournamentDecks<T extends WithId>(
  supabase: AnyClient,
  rows: T[]
): Promise<(T & { deck: string | null })[]> {
  const decks = await fetchDecks<{ deck: string | null }>(supabase, 'get_pocket_tournament_decks', rows.map((row) => row.id));
  return rows.map((row) => ({ ...row, deck: decks.get(row.id)?.deck ?? null }));
}
