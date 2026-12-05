import { createClient } from "@/utils/supabase/client";
import { attachPocketTournamentDecks, POCKET_TOURNAMENT_COLUMNS } from "@/lib/tournament-decks";

export type PocketTournamentRow = {
  id: string;
  created_at: string;
  user: string;
  name: string;
  date_from: string;
  date_to: string;
  category: string | null;
  format: string | null;
  deck: string | null;
  placement: string | null;
  notes: string | null;
  // pocket_tournaments has no hat_type column; kept optional for the shared preview props.
  hat_type?: string | null;
};

export async function fetchPocketTournaments(userId: string | undefined, limit?: number) {
  if (!userId) return null;

  const supabase = createClient();
  let query = supabase
    .from('pocket_tournaments')
    .select(POCKET_TOURNAMENT_COLUMNS)
    .eq('user', userId)
    .order('date_from', { ascending: false });

  if (limit) query = query.limit(limit);

  const { data, error } = await query.returns<Omit<PocketTournamentRow, 'deck'>[]>();

  if (error) throw error;

  return attachPocketTournamentDecks(supabase, data ?? []);
}
