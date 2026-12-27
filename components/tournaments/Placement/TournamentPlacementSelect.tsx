"use client"

import * as React from "react"
import { TournamentPlacement, renderTournamentPlacement } from "./tournament-placement.types"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { TOURNAMENT_PLACEMENTS } from "../../../packages/core/src/tournaments/options"

/** Worst finish first. */
const placements = [...TOURNAMENT_PLACEMENTS].reverse();

interface TournamentPlacementSelectProps {
  value: TournamentPlacement | null;
  onChange: (newValue: TournamentPlacement) => void;
}

export function TournamentPlacementSelect(props: TournamentPlacementSelectProps) {
  return (
    <Select value={props.value ?? undefined} onValueChange={props.onChange}>
      <SelectTrigger>
        <SelectValue placeholder="Add tournament placement" />
      </SelectTrigger>
      <SelectContent>
        {placements.map((placement) => (
          <SelectItem key={placement} value={placement}>{renderTournamentPlacement(placement)}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
