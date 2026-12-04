import { Database } from "@/database.types";
import { createClient } from "@/utils/supabase/client"
import { attachTournamentDecks, TOURNAMENT_COLUMNS } from "@/lib/tournament-decks";

export async function fetchTournaments(userId: string | undefined, limit?: number) {
  if (!userId) return null;

  const supabase = createClient();
  let query = supabase
    .from('tournaments')
    .select(TOURNAMENT_COLUMNS)
    .eq('user', userId)
    .order('date_from', { ascending: false });

  if (limit) query = query.limit(limit);

  const { data, error } = await query.returns<Omit<Database['public']['Tables']['tournaments']['Row'], 'deck' | 'statler_code'>[]>()
  if (error) throw error;

  return attachTournamentDecks(supabase, data ?? []) as Promise<Database['public']['Tables']['tournaments']['Row'][]>;
}
