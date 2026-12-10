'use client';

import { Button } from "../../ui/button";
import { Plus } from "lucide-react";
import { Database } from "@/database.types";
import TournamentRoundEdit from "./TournamentRoundEdit";

export interface AddTournamentRoundProps {
  tournamentId: string;
  userId: string;
  editedRoundNumber: number;
  updateClientRounds: (newRound: Database['public']['Tables']['tournament rounds']['Row']) => void
  replaceClientRounds: (rounds: Database['public']['Tables']['tournament rounds']['Row'][]) => void;
  roundsTableName?: string;
}

export default function AddTournamentRound(props: AddTournamentRoundProps) {
  return (
    <TournamentRoundEdit
      {...props}
      trigger={
        <Button size="sm" variant="secondary" type="button">
          <Plus className="mr-2 h-4 w-4" />Add round
        </Button>
      }
    />
  );
}
