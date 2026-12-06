'use client';

import { Database } from "@/database.types";
import { TournamentRound } from "./TournamentRound";
import { useCallback, useState } from "react";
import { T } from "gt-react";

interface TournamentRoundListProps {
  tournament: Database['public']['Tables']['tournaments']['Row'];
  userId: string | undefined;
  rounds: Database['public']['Tables']['tournament rounds']['Row'][];
  updateClientRoundsOnEdit: (
    newRound: Database['public']['Tables']['tournament rounds']['Row']
  ) => void;
  roundsTableName?: string;
  hatType?: string | null;
}

export default function TournamentRoundList(props: TournamentRoundListProps) {
  const [editingRoundId, setEditingRoundId] = useState<string | null>(null);
  const handleEditingRoundToggle = useCallback((roundId: string) => {
    setEditingRoundId(prev => (roundId === prev ? null : roundId));
  }, []);

  const rounds = props.rounds ?? [];

  return (
    <div>
      <div className="grid grid-cols-8">
        <div className="col-span-8 grid grid-cols-8 text-sm font-medium text-muted-foreground px-3 py-1">
          <span className="col-span-2"><T id="tournaments.rounds.round">Round</T></span>
          <span className="col-span-5"><T id="tournaments.rounds.deck">Deck</T></span>
          <span className="col-span-1 text-right"><T id="tournaments.rounds.result">Result</T></span>
        </div>

        {rounds.map(round => (
          <TournamentRound
            key={round.id}
            tournament={props.tournament}
            userId={props.userId}
            round={round}
            updateClientRoundsOnEdit={props.updateClientRoundsOnEdit}
            isEditing={editingRoundId === round.id}
            handleEditingRoundToggle={() => handleEditingRoundToggle(round.id)}
            roundsTableName={props.roundsTableName}
            hatType={props.hatType}
          />
        ))}
      </div>
    </div>
  );
}
