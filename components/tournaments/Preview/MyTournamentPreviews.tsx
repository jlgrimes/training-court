'use client';

import { User } from "@supabase/supabase-js";
import TournamentPreview from "./TournamentPreview";
import { Card, CardDescription, CardHeader } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TournamentCategory, TournamentCategoryTab, allTournamentCategoryTabs, displayTournamentCategoryTab } from "../Category/tournament-category.types";
import { TournamentCategoryIcon } from "../Category/TournamentCategoryIcon";
import { getTournamentRoundsFromUserRounds } from "../utils/tournaments.utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMemo, useState } from "react";
import { useTournaments } from "@/hooks/tournaments/useTournaments";
import { useTournamentRounds } from "@/hooks/tournaments/useTournamentRounds";
import { TournamentFormatsTab } from "../Format/tournament-format.types";
import MultiSelect from "@/components/ui/multi-select";
import { Button } from "@/components/ui/button";
import { T } from "gt-react";

const TOURNAMENT_PAGE_SIZE = 25;

interface MyTournamentPreviewsProps {
  user: User | null;
  basePath?: string;
}

export function MyTournamentPreviews (props: MyTournamentPreviewsProps) {
  const [visibleLimit, setVisibleLimit] = useState(TOURNAMENT_PAGE_SIZE);
  const { data: tournamentPage } = useTournaments(props.user?.id, visibleLimit + 1);
  const hasMore = (tournamentPage?.length ?? 0) > visibleLimit;
  const tournaments = tournamentPage?.slice(0, visibleLimit);
  const tournamentIds = (tournaments ?? []).map((tournament) => tournament.id);
  const { data: rounds } = useTournamentRounds(props.user?.id, tournamentIds);
  const basePath = props.basePath ?? '/tournaments';

  const [isInteractionBlocked, ] = useState(false);
  const [selectedCats, setSelectedCats] = useState<TournamentCategoryTab[]>([]);
  const [selectedFormat, setSelectedFormat] = useState<TournamentFormatsTab>('All');

  const availableTournamentCategories = useMemo(() =>
    allTournamentCategoryTabs.filter((cat) => cat !== 'all')
      .map((cat) => ({
        value: cat,
        label: `${displayTournamentCategoryTab(cat)} (${
          tournaments?.filter((t) => t.category === cat && (t.format === selectedFormat || selectedFormat === 'All')).length ?? 0
        })`,
        icon: <TournamentCategoryIcon category={cat as TournamentCategory} />
      })),
    [allTournamentCategoryTabs, tournaments, selectedFormat]
  );

  const availableFormats: TournamentFormatsTab[] = ['All'];
  tournaments?.forEach((tournament) => {
    if (tournament.format && !availableFormats.includes(tournament.format as TournamentFormatsTab)) {
      availableFormats.push(tournament.format as TournamentFormatsTab);
    }
  });

  const filteredTournaments = tournaments?.filter((tournament) =>
    (selectedCats.length === 0 || selectedCats.includes(tournament.category as TournamentCategoryTab))
    && (selectedFormat === 'All' || tournament.format === selectedFormat)
  );

  if (tournaments && tournaments?.length === 0) {
    return (
      <Card className="border-none">
        <CardHeader className="px-2">
          <CardDescription>You can add tournaments from the past, present, or future.</CardDescription>
          <CardDescription>Click New Tournament to get started!</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">

        <MultiSelect
          options={availableTournamentCategories}
          value={selectedCats}
          onChange={(vals) => setSelectedCats(vals as TournamentCategoryTab[])}
          placeholder="All Categories"
        />

      <Select value={selectedFormat} onValueChange={(val) => setSelectedFormat(val as TournamentFormatsTab)}>
        <SelectTrigger>
          <SelectValue>{selectedFormat === 'All' ? 'All Formats' : selectedFormat}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {availableFormats.map((format) => (
            <SelectItem key={format} value={format}>
              <div className="flex justify-between w-full items-center">
                <p>
                  {format === 'All' ? 'All Formats' : format} (
                  {tournaments?.filter((tournament) => format === 'All' ? true : tournament.format === format).length}
                  )
                </p>
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      </div>

      <div className={isInteractionBlocked ? 'pointer-events-none' : ''}>
        {filteredTournaments?.length === 0 && (
          <Card className="border-none">
            <CardHeader className="px-2">
              <CardDescription>No tournaments found for the selected category and format.</CardDescription>
            </CardHeader>
          </Card>
        )}

        {selectedCats.length === 0 ? (
          <div className="flex flex-col gap-2">
            {filteredTournaments?.map((tournament) =>
              rounds ? (
                <TournamentPreview
                  isOwner
                  key={tournament.id}
                  tournament={tournament}
                  rounds={getTournamentRoundsFromUserRounds(rounds, tournament)}
                  basePath={basePath}
                  hatType={tournament.hat_type}
                />
              ) : null
            )}
          </div>
        ) : (
          <ScrollArea className="h-[36rem]">
            <div className="flex flex-col gap-2">
              {filteredTournaments?.map((tournament) =>
                rounds ? (
                  <TournamentPreview
                  isOwner
                  key={tournament.id}
                  tournament={tournament}
                  rounds={getTournamentRoundsFromUserRounds(rounds, tournament)}
                  shouldHideCategoryBadge
                  basePath={basePath}
                  hatType={tournament.hat_type}
                  />
                ) : null
              )}
            </div>
          </ScrollArea>
        )}
      </div>
      {hasMore && (
        <div className="flex justify-center pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setVisibleLimit((current) => current + TOURNAMENT_PAGE_SIZE)}
          >
            <T id="common.loadMore">Load more</T>
          </Button>
        </div>
      )}
    </div>
  );
}
