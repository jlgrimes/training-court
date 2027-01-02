import type { Database } from "@/database.types";

type PreviewRound = Pick<Database['public']['Tables']['tournament rounds']['Row'], 'tournament' | 'result'>;

// Preserve the query's order within each tournament in one pass over the page.
export function groupPreviewRounds(rounds: readonly PreviewRound[] | null | undefined) {
  const grouped = new Map<string, PreviewRound[]>();
  for (const round of rounds ?? []) {
    const existing = grouped.get(round.tournament);
    if (existing) existing.push(round);
    else grouped.set(round.tournament, [round]);
  }
  return grouped;
}
