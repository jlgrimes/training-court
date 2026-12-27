import { Database } from "@/database.types";
import { createClient } from "@/utils/supabase/client"
import { attachTournamentDecks, TOURNAMENT_COLUMNS } from "@/lib/tournament-decks";

/** Category/format filter of the My Tournaments list. No categories and 'All' mean no filter. */
export interface TournamentListFilter {
  categories?: string[];
  format?: string | null;
}

const isFormatFilter = (format: string | null | undefined): format is string => !!format && format !== 'All';

/** Stable SWR key part for a filter ('' when nothing is filtered). */
export function tournamentFilterKey(filter?: TournamentListFilter) {
  const categories = [...(filter?.categories ?? [])].sort();
  const format = isFormatFilter(filter?.format) ? filter.format : '';
  return categories.length === 0 && !format ? '' : JSON.stringify([categories, format]);
}

export async function fetchTournaments(userId: string | undefined, limit?: number, filter?: TournamentListFilter) {
  if (!userId) return null;

  const supabase = createClient();
  let query = supabase
    .from('tournaments')
    .select(TOURNAMENT_COLUMNS)
    .eq('user', userId);

  // Filter in the database, not on the loaded page: the list loads 25 at a time, so a client-side
  // filter only ever saw the newest 25 tournaments (feedback 988, 1024).
  if (filter?.categories?.length) query = query.in('category', filter.categories);
  if (isFormatFilter(filter?.format)) query = query.eq('format', filter.format);

  query = query.order('date_from', { ascending: false });
  if (limit) query = query.limit(limit);

  const { data, error } = await query.returns<Omit<Database['public']['Tables']['tournaments']['Row'], 'deck' | 'statler_code'>[]>()
  if (error) throw error;

  return attachTournamentDecks(supabase, data ?? []) as Promise<Database['public']['Tables']['tournaments']['Row'][]>;
}

export type TournamentFacet = Pick<Database['public']['Tables']['tournaments']['Row'], 'category' | 'format'>;

/**
 * Category and format of every tournament the player has (two short columns; the largest account has
 * a few hundred tournaments), so the filter menus count all of them, not just the loaded page.
 */
export async function fetchTournamentFacets(userId: string | undefined): Promise<TournamentFacet[] | null> {
  if (!userId) return null;

  const supabase = createClient();
  const { data, error } = await supabase
    .from('tournaments')
    .select('category,format')
    .eq('user', userId)
    .order('date_from', { ascending: false })
    .returns<TournamentFacet[]>();
  if (error) throw error;

  return data ?? [];
}

/**
 * Counts for the filter menus: categories within the selected format, and every format (newest
 * tournament's format first) with how many tournaments it has.
 */
export function summarizeTournamentFacets(facets: TournamentFacet[], selectedFormat?: string | null) {
  const categoryCounts: Record<string, number> = {};
  const formatCounts: Record<string, number> = {};
  const formats: string[] = [];

  for (const facet of facets) {
    if (facet.format) {
      if (!(facet.format in formatCounts)) {
        formatCounts[facet.format] = 0;
        formats.push(facet.format);
      }
      formatCounts[facet.format] += 1;
    }
    if (facet.category && (!isFormatFilter(selectedFormat) || facet.format === selectedFormat)) {
      categoryCounts[facet.category] = (categoryCounts[facet.category] ?? 0) + 1;
    }
  }

  return { total: facets.length, categoryCounts, formatCounts, formats };
}
