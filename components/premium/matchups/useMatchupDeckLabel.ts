'use client';

import { useCallback } from "react";
import { useGT } from "gt-react";
import { capitalizeName } from "@/components/battle-logs/utils/battle-log.utils";
import { isNoDeck } from "./CombinedMatchups/CombinedMatchups.utils";

/**
 * Display name for a Stats deck key. Games with no deck set are grouped under UNKNOWN_DECK; they
 * read "No deck set" (on either side of a matchup) so the bucket never looks like a real archetype.
 */
export const useMatchupDeckLabel = () => {
  const gt = useGT();
  return useCallback(
    (deck: string) => (isNoDeck(deck) ? gt("No deck set", { $id: "matchups.noDeck.label" }) : capitalizeName(deck)),
    [gt]
  );
};
