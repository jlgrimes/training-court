import { convertGameResultsToRoundResult } from '@training-court/core';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWindowDimensions } from 'react-native';

import { useDeleteRound, useTournament } from '@/data/queries';
import type { Game, Round } from '@/data/types';
import { NativeList } from '@/features/native-list';
import { useIsSplit } from '@/features/split';
import { Screen } from '@/features/screen';
import { matchEndLabel, nextRoundNumber } from '@/features/tournaments/labels';
import { TournamentHero, TournamentRoundRow } from '@/features/tournaments/tournament-parts';
import { TournamentShareHost } from '@/features/tournaments/share-tournament';
import { archetypeLabel, Button, EmptyState, ErrorState, LoadingState } from '@/ui';
import { t } from '@/i18n';

/** Inset-grouped list side margin on iOS (pt). */
const LIST_MARGIN = 16;

/** Tournament detail as a native list: hero card on top, one row per round (swipe Edit / Delete), Add round below. */
export function TournamentDetail({ id, game, edges }: { id: string; game: Game; edges?: ('left' | 'right')[] }) {
  const { width: windowWidth } = useWindowDimensions();
  const split = useIsSplit();
  const ins = useSafeAreaInsets();
  // The SwiftUI list lays this hosted header out at its content width, so a long name stays on one
  // line and pushes the record and sprite off screen. Size the header to the visible width instead:
  // window (or the 58% split detail pane) minus the list margins on both sides.
  const pane = split ? windowWidth - Math.round(windowWidth * 0.42) : windowWidth;
  // iPhone Duo portrait puts the tab bar in a rail on the right edge, reported as a right safe-area
  // inset (84pt); subtract the side insets or the header runs under the rail and gets clipped.
  const heroWidth = pane - (split ? 0 : ins.left) - ins.right - 2 * LIST_MARGIN;
  const query = useTournament(id, game);
  const delRound = useDeleteRound(game, id);
  if (query.isPending || query.isError || !query.data) {
    return (
      <Screen edges={edges}>
        {query.isPending ? <LoadingState /> : query.isError ? <ErrorState message={String(query.error.message)} onRetry={() => query.refetch()} /> : <EmptyState sf="trophy" md="emoji_events" title={t('mobile.tournaments.notFound', 'Tournament not found')} />}
      </Screen>
    );
  }
  const { tournament, rounds } = query.data;
  const editRound = (r: Round) => router.push({ pathname: '/round-edit', params: { game, tournamentId: id, roundId: r.id } });
  const addRound = () => router.push({ pathname: '/round-edit', params: { game, tournamentId: id, roundNum: String(nextRoundNumber(rounds)) } });

  return (
    <>
    <NativeList
      edges={edges}
      header={<TournamentHero tournament={tournament} rounds={rounds} width={heroWidth} />}
      sections={[{ key: 'rounds', title: t('mobile.tournaments.rounds', 'Rounds'), trailing: rounds.length ? String(rounds.length) : undefined, data: rounds }]}
      keyOf={(r) => r.id}
      labelOf={(r) => `${t('tournaments.rounds.round', 'Round')} ${r.round_num}, ${archetypeLabel(r.deck, matchEndLabel(r.match_end_reason) ?? t('mobile.deck.unknownLower', 'unknown deck'))}, ${(r.result ?? []).join(' ')}`}
      resultOf={(r) => convertGameResultsToRoundResult(r.result ?? [])}
      renderRow={(r) => <TournamentRoundRow round={r} first={rounds.indexOf(r) === 0} last={rounds.indexOf(r) === rounds.length - 1} />}
      selfStyledRows
      onPress={editRound}
      onEdit={editRound}
      separators
      onDelete={(r) => delRound.mutate(r.id)}
      deleteTitle={(r) => t('mobile.round.deleteTitle', 'Delete round {n}?', { n: r.round_num })}
      deleteMessage={() => t('mobile.round.deleteMessage', "This round's result and deck will be removed.")}
      refreshing={query.isRefetching}
      onRefresh={() => query.refetch()}
      footer={
        <>
          {!rounds.length ? <EmptyState sf="list.number" md="format_list_numbered" title={t('mobile.tournaments.noRounds', 'No rounds yet')} message={t('mobile.tournaments.noRoundsMessage', 'Log each round as you play.')} /> : null}
          <Button title={t('mobile.round.addN', 'Add round {n}', { n: nextRoundNumber(rounds) })} variant="glass" onPress={addRound} />
        </>
      }
    />
      <TournamentShareHost id={id} tournament={tournament} rounds={rounds} />
    </>
  );

}

