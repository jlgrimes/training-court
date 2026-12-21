'use client';

import { Card, CardContent, CardHeader, CardTitle, SmallCardHeader } from "@/components/ui/card";
import { DeckMatchup } from "./Matchups.types";
import { MatchupsSortState } from "./sort/sort.types";
import { useState } from "react";
import { Sprite } from "@/components/archetype/sprites/Sprite";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MatchupsTable } from "./MatchupsTable";
import { T } from "gt-react";
import { isNoDeck } from "./CombinedMatchups/CombinedMatchups.utils";
import { useMatchupDeckLabel } from "./useMatchupDeckLabel";

interface DeckMatchupDetailProps {
  deckName: string;
  deckMatchup: DeckMatchup;
  handleExitDetailView: () => void;
}

export const DeckMatchupsDetail = (props: DeckMatchupDetailProps) => {
  const deckLabel = useMatchupDeckLabel();
  return (
    <div>
      <Card>
        <div className="pl-4 pt-2">
          <Button variant='ghost' className="text-muted-foreground" onClick={props.handleExitDetailView}>
            <ChevronLeft className="h-4 w-4 mr-2" /> All decks
          </Button>
        </div>
        <CardHeader className="items-start">
          <CardTitle className="flex items-center gap-4 dark:text-gray-100"><Sprite name={props.deckName} />{deckLabel(props.deckName)}</CardTitle>
          {isNoDeck(props.deckName) && (
            <p className="text-sm text-muted-foreground">
              <T id="matchups.noDeck.hint">Games from tournaments or logs where you didn&apos;t pick a deck. Set the deck on the tournament to move them.</T>
            </p>
          )}
        </CardHeader>
      <CardContent>
      <MatchupsTable
        matchups={Object.entries(props.deckMatchup)}
      />
        </CardContent>
      </Card>
    </div>
  )
}
