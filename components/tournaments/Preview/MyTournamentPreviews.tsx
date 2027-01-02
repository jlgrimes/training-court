'use client';

import { User } from "@supabase/supabase-js";
import TournamentPreview from "./TournamentPreview";
import { Card, CardDescription, CardHeader } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TournamentCategory, TournamentCategoryTab, allTournamentCategoryTabs, displayTournamentCategoryTab } from "../Category/tournament-category.types";
import { TournamentCategoryIcon } from "../Category/TournamentCategoryIcon";
import { groupPreviewRounds } from "./groupPreviewRounds";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMemo, useState } from "react";
import { useTournamentFacets, useTournaments } from "@/hooks/tournaments/useTournaments";
import { summarizeTournamentFacets } from "@/hooks/tournaments/useTournaments.utils";
import { useTournamentRounds } from "@/hooks/tournaments/useTournamentRounds";
import { TournamentFormatsTab } from "../Format/tournament-format.types";
import MultiSelect from "@/components/ui/multi-select";
import { Button } from "@/components/ui/button";
import { T } from "gt-react";
import { AccountHint, TournamentListLoadError } from "./TournamentListStatus";

const TOURNAMENT_PAGE_SIZE = 25;

interface MyTournamentPreviewsProps {
  user: User | null;
  basePath?: string;
}

export function MyTournamentPreviews (props: MyTournamentPreviewsProps) {
  const [visibleLimit, setVisibleLimit] = useState(TOURNAMENT_PAGE_SIZE);
  const [selectedCats, setSelectedCats] = useState<TournamentCategoryTab[]>([]);
  const [selectedFormat, setSelectedFormat] = useState<TournamentFormatsTab>('All');
  const isFiltered = selectedCats.length > 0 || selectedFormat !== 'All';

  // The filter runs in the query, so it covers every tournament, not just the 25 loaded so far.
  const { data: tournamentPage, error: tournamentsError, mutate: retryTournaments } = useTournaments(props.user?.id, visibleLimit + 1, {
    categories: selectedCats,
    format: selectedFormat,
  });
  const { data: facets, error: facetsError, mutate: retryFacets } = useTournamentFacets(props.user?.id);
  const hasMore = (tournamentPage?.length ?? 0) > visibleLimit;
  const filteredTournaments = useMemo(
    () => tournamentPage?.slice(0, visibleLimit),
    [tournamentPage, visibleLimit]
  );
  const tournamentIds = (filteredTournaments ?? []).map((tournament) => tournament.id);
  const { data: rounds, error: roundsError, mutate: retryRounds } = useTournamentRounds(props.user?.id, tournamentIds);
  const roundsByTournament = useMemo(() => groupPreviewRounds(rounds), [rounds]);
  const basePath = props.basePath ?? '/tournaments';

  const [isInteractionBlocked, ] = useState(false);

  // Menu counts come from all of the player's tournaments (falling back to the loaded page).
  const summary = useMemo(
    () => summarizeTournamentFacets(facets ?? filteredTournaments ?? [], selectedFormat),
    [facets, filteredTournaments, selectedFormat]
  );

  const availableTournamentCategories = useMemo(() =>
    allTournamentCategoryTabs.filter((cat) => cat !== 'all')
      .map((cat) => ({
        value: cat,
        label: `${displayTournamentCategoryTab(cat)} (${summary.categoryCounts[cat] ?? 0})`,
        icon: <TournamentCategoryIcon category={cat as TournamentCategory} />
      })),
    [summary]
  );

  const availableFormats: TournamentFormatsTab[] = ['All', ...(summary.formats as TournamentFormatsTab[])];
  if (!availableFormats.includes(selectedFormat)) availableFormats.push(selectedFormat);

  const changeFilter = (update: () => void) => {
    setVisibleLimit(TOURNAMENT_PAGE_SIZE);
    update();
  };

  const hasNoTournaments = facets ? facets.length === 0 : !isFiltered && filteredTournaments?.length === 0;

  // A failed read must not look like an empty (deleted) history.
  const retry = () => {
    void retryTournaments();
    void retryFacets();
    void retryRounds();
  };

  if (tournamentsError || facetsError) {
    return (
      <TournamentListLoadError onRetry={retry} />
    );
  }

  if (hasNoTournaments) {
    return (
      <div className="flex flex-col gap-2">
        <Card className="border-none">
          <CardHeader className="px-2">
            <CardDescription>You can add tournaments from the past, present, or future.</CardDescription>
            <CardDescription>Click New Tournament to get started!</CardDescription>
          </CardHeader>
        </Card>
        <AccountHint />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {roundsError && <TournamentListLoadError onRetry={retry} />}
      <div className="flex gap-2">

        <MultiSelect
          options={availableTournamentCategories}
          value={selectedCats}
          onChange={(vals) => changeFilter(() => setSelectedCats(vals as TournamentCategoryTab[]))}
          placeholder="All Categories"
        />

      <Select value={selectedFormat} onValueChange={(val) => changeFilter(() => setSelectedFormat(val as TournamentFormatsTab))}>
        <SelectTrigger>
          <SelectValue>{selectedFormat === 'All' ? 'All Formats' : selectedFormat}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {availableFormats.map((format) => (
            <SelectItem key={format} value={format}>
              <div className="flex justify-between w-full items-center">
                <p>
                  {format === 'All' ? 'All Formats' : format} (
                  {format === 'All' ? summary.total : summary.formatCounts[format] ?? 0}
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
                  rounds={roundsByTournament.get(tournament.id) ?? []}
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
                  rounds={roundsByTournament.get(tournament.id) ?? []}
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
