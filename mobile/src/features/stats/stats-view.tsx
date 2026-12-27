import {
  aggregatesToMatchups,
  combineMatchupResults,
  deckSummaries,
  filterMatchupRows,
  gamesPlayed,
  MATCHUP_SOURCES,
  matchupRecord,
  matchupWinRate,
  sortMatchupResults,
  tournamentFormats,
  winRateFavorability,
  type MatchupAggregateRow,
  type MatchupResult,
  type MatchupsSortBy,
  type ResultTriple,
} from '@training-court/core';
import { router } from 'expo-router';
import { useMemo, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useMatchups } from '@/data/queries';
import { t } from '@/i18n';
import { dayLabel } from '@/lib/dates';
import {
  archetypeLabel,
  archetypeParts,
  Card,
  DeckSprites,
  EmptyState,
  ErrorState,
  haptics,
  hairline,
  Icon,
  LoadingState,
  NativeSegmented,
  opacity,
  radius,
  ROW_SPRITE,
  SectionHeader,
  size,
  space,
  Text,
  useTheme,
  type Palette,
} from '@/ui';

/* ---------- Filters: shared by the Stats tab and its deck detail screen (website recoil atoms). ---------- */

export type StatsFilter = { sources: string[]; format: string | null; sort: MatchupsSortBy };

const DEFAULT_FILTER: StatsFilter = { sources: [...MATCHUP_SOURCES], format: null, sort: 'amount-played' };
let filter = DEFAULT_FILTER;
const listeners = new Set<() => void>();

export const statsFilter = {
  get: () => filter,
  set(next: Partial<StatsFilter>) {
    filter = { ...filter, ...next };
    listeners.forEach((l) => l());
  },
  reset() {
    filter = DEFAULT_FILTER;
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
};

export const useStatsFilter = () => useSyncExternalStore(statsFilter.subscribe, statsFilter.get, statsFilter.get);

/** Website labels for the source toggles (MatchupsOverview). */
const sourceLabel = (s: string) => (s === 'Battle Logs' ? t('breadcrumbs.logs', 'Logs') : t('sidebar.tournaments', 'Tournaments'));

export const sortOptions = (): { value: MatchupsSortBy; label: string }[] => [
  { value: 'amount-played', label: t('mobile.stats.sort.played', 'Most played') },
  { value: 'win-rate', label: t('mobile.stats.sort.winRate', 'Win rate') },
  { value: 'last-played', label: t('mobile.stats.sort.recent', 'Recent') },
];

/** Rows → matchups for the current filters (the website's transformedMatchupsSelector). */
export function useFilteredMatchups() {
  const q = useMatchups();
  const f = useStatsFilter();
  const matchups = useMemo(() => (q.data ? aggregatesToMatchups(filterMatchupRows(q.data, { sources: f.sources, format: f.format })) : null), [q.data, f.sources, f.format]);
  return { q, f, matchups };
}

/** Formats that appear in the user's history, in the website's format order. */
export const formatsIn = (rows: MatchupAggregateRow[]) => {
  const present = new Set(rows.map((r) => r.format));
  const known: string[] = tournamentFormats.filter((x) => present.has(x));
  const other = [...present].filter((x) => x && !known.includes(x)).sort();
  return [...known, ...other];
};

/** One pick from the filter menu. */
export type FilterChoice = { label: string; selected: boolean; onPress: () => void };

/** The header's filter menu, in sections: where games come from, then the format (when there is more than one). */
export function filterMenu(rows: MatchupAggregateRow[], f: StatsFilter): FilterChoice[][] {
  const every = f.sources.length === MATCHUP_SOURCES.length;
  const formats = formatsIn(rows);
  const sections: FilterChoice[][] = [
    [
      { label: t('battleLogs.sort.all', 'All'), selected: every, onPress: () => statsFilter.set({ sources: [...MATCHUP_SOURCES] }) },
      ...MATCHUP_SOURCES.map((s) => ({ label: sourceLabel(s), selected: !every && f.sources.includes(s), onPress: () => statsFilter.set({ sources: [s] }) })),
    ],
  ];
  if (formats.length > 1 || f.format)
    sections.push([
      { label: t('mobile.stats.allFormats', 'All formats'), selected: !f.format, onPress: () => statsFilter.set({ format: null }) },
      ...formats.map((x) => ({ label: x, selected: f.format === x, onPress: () => statsFilter.set({ format: x }) })),
    ]);
  return sections;
}

/** "Tournaments · SVI-MEG", or '' when nothing is filtered out. */
export const filterLabel = (f: StatsFilter) => [...(f.sources.length === MATCHUP_SOURCES.length ? [] : f.sources.map(sourceLabel)), f.format].filter(Boolean).join(' · ');

/* ---------- Pieces ---------- */

/** Whole percents: a few games can't support decimals. */
const wholeRate = (r: ResultTriple) => Math.round(matchupWinRate(r) * 100);
const pct = (r: ResultTriple) => (gamesPlayed(r) ? wholeRate(r) + '%' : '–');
/** Rated on the percent shown, so two "55%" never get different colors. */
const favorability = (r: ResultTriple) => winRateFavorability(wholeRate(r) / 100);

/** Green when favorable, red when unfavorable, plain when even (website thresholds). */
function rateColor(r: ResultTriple, c: Palette) {
  if (!gamesPlayed(r)) return c.textTertiary;
  const fav = favorability(r);
  if (fav === 'even') return c.text;
  return fav === 'favorable' || fav === 'highly-favorable' ? c.rowWinTextStrong : c.rowLossTextStrong;
}

/** "Highly favorable" etc., for screen readers (the color is visual only). */
export function favorabilityLabel(result: ResultTriple) {
  if (!gamesPlayed(result)) return '';
  switch (favorability(result)) {
    case 'highly-favorable':
      return t('mobile.stats.fav.highlyFavorable', 'Highly favorable');
    case 'favorable':
      return t('mobile.stats.fav.favorable', 'Favorable');
    case 'unfavorable':
      return t('mobile.stats.fav.unfavorable', 'Unfavorable');
    case 'highly-unfavorable':
      return t('mobile.stats.fav.highlyUnfavorable', 'Highly unfavorable');
    default:
      return t('mobile.stats.fav.even', 'Even');
  }
}

/** One deck's line in the matchups table: sprites, name, 1st/2nd split (or last played when sorted by it), win rate, record. */
export function MatchupRow({ deck, result, onPress, last }: { deck: string; result: MatchupResult; onPress?: () => void; last?: boolean }) {
  const { colors } = useTheme();
  const { sort } = useStatsFilter();
  const name = statsDeckLabel(deck);
  const firstSecond = t('mobile.stats.firstSecond', '1st {first} · 2nd {second}', { first: pct(result.goingFirst), second: pct(result.goingSecond) });
  const played = result.lastPlayed.getTime() > 0 ? dayLabel(result.lastPlayed.toISOString()) : '';
  const label = [name, t('mobile.stats.recordA11y', 'record {record}', { record: matchupRecord(result.total) }), pct(result.total), favorabilityLabel(result.total), firstSecond].filter(Boolean).join(', ');
  const body = (
    <View style={[styles.row, !last && { borderBottomColor: colors.border, borderBottomWidth: hairline }]}>
      <DeckSprites archetype={deck} size={ROW_SPRITE} fixed />
      <View style={styles.rowText}>
        <Text variant="headline" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {name}
        </Text>
        <Text variant="footnote" tone="secondary" numberOfLines={1}>
          {sort === 'last-played' ? played : firstSecond}
        </Text>
      </View>
      <View style={styles.rowNumbers}>
        <Text variant="statSmall" numberOfLines={1} style={{ color: rateColor(result.total, colors) }}>
          {pct(result.total)}
        </Text>
        <Text variant="footnote" tone="secondary" numberOfLines={1} style={styles.tabular}>
          {matchupRecord(result.total)}
        </Text>
      </View>
      {onPress ? <Icon name="chevron-right" size={size.icon.xs} color={colors.textTertiary} /> : null}
    </View>
  );
  if (!onPress) return <View accessible accessibilityLabel={label}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={({ pressed }) => ({ opacity: pressed ? opacity.pressed : 1 })}>
      {body}
    </Pressable>
  );
}

/** Wins, ties and losses as one bar. The numbers beside it say the same, so screen readers skip it. */
function RecordBar({ result: [wins, losses, ties] }: { result: ResultTriple }) {
  const { colors } = useTheme();
  return (
    <View style={styles.bar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[
        [wins, colors.rowWinTextStrong],
        [ties, colors.rowTieTextStrong],
        [losses, colors.rowLossTextStrong],
      ].map(([n, color], i) => (n ? <View key={i} style={{ flex: n as number, backgroundColor: color as string }} /> : null))}
    </View>
  );
}

/** Overall win rate, record and first/second split for a set of results. */
export function StatsSummary({ result }: { result: MatchupResult }) {
  const { colors } = useTheme();
  const filter = useStatsFilter();
  const splits = [
    { label: t('mobile.stats.goingFirst', 'Going first'), result: result.goingFirst },
    { label: t('mobile.stats.goingSecond', 'Going second'), result: result.goingSecond },
  ];
  return (
    <Card style={styles.summary}>
      <View>
        <View style={styles.headline}>
          <Text variant="overline" tone="secondary">
            {t('mobile.stats.winRate', 'Win rate')}
          </Text>
          <Text variant="caption" tone="secondary" numberOfLines={1}>
            {filterLabel(filter)}
          </Text>
        </View>
        <View style={styles.headline}>
          <Text variant="stat" style={styles.bigRate}>
            {pct(result.total)}
          </Text>
          <Text variant="statSmall" tone="secondary">
            {matchupRecord(result.total)}
          </Text>
        </View>
      </View>
      <RecordBar result={result.total} />
      <View style={styles.splits}>
        {splits.map((s) => (
          <View key={s.label} style={[styles.split, { backgroundColor: colors.surfaceMuted }]}>
            <Text variant="footnote" tone="secondary" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.splitLabel}>
              {s.label}
            </Text>
            <Text variant="subhead" weight="bold" style={[styles.tabular, { color: rateColor(s.result, colors) }]}>
              {pct(s.result)}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

function SortControl() {
  const { sort } = useStatsFilter();
  return <NativeSegmented<MatchupsSortBy> options={sortOptions()} value={sort} onChange={(next) => statsFilter.set({ sort: next })} />;
}

const sorted = (entries: [string, MatchupResult][], by: MatchupsSortBy) => entries.slice().sort(sortMatchupResults(by, 'desc'));

/**
 * Route param for the games with no deck set (deck ''): a route can't take an empty segment. Any
 * other value is a normalized archetype, which never contains '~'.
 */
export const NO_DECK_PARAM = '~';

/** True for the games-with-no-deck bucket (deck '', or its route param). */
export const isNoDeck = (deck: string | null | undefined) => deck === NO_DECK_PARAM || archetypeParts(deck).length === 0;

/**
 * Name of a Stats deck (or deck route param). The no-deck bucket reads "No deck set" on both sides of
 * a matchup, so it never looks like a real archetype; the '?' sprite stays.
 */
export const statsDeckLabel = (deck: string | null | undefined) => (isNoDeck(deck) ? t('mobile.stats.noDeck', 'No deck set') : archetypeLabel(deck));

export const openDeckStats = (deck: string) => router.push({ pathname: '/stats/[deck]', params: { deck: deck || NO_DECK_PARAM } });

/** The Stats tab (website /ptcg/stats "Matchups"): filters, overall numbers, one row per deck. */
export function StatsContent() {
  const { q, f, matchups } = useFilteredMatchups();
  if (q.isPending) return <LoadingState />;
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => q.refetch()} />;
  if (q.data.length === 0)
    return <EmptyState name="chart-bar-decreasing" title={t('mobile.stats.empty.title', 'No stats yet')} message={t('mobile.stats.empty.message', 'Import battle logs or add tournament rounds with decks to see your matchups.')} />;
  const decks = sorted(deckSummaries(matchups ?? {}), f.sort);
  return (
    <>
      {decks.length === 0 ? (
        <Text variant="subhead" tone="secondary" style={styles.none}>
          {t('mobile.stats.noData', 'No matchup data for this filter.')}
        </Text>
      ) : (
        <>
          <StatsSummary result={combineMatchupResults(decks.map(([, r]) => r))} />
          <SectionHeader title={t('mobile.stats.yourDecks', 'Your decks')} trailing={String(decks.length)} />
          <SortControl />
          <Card padded={false}>
            {decks.map(([deck, r], i) => (
              <MatchupRow key={deck} deck={deck} result={r} last={i === decks.length - 1} onPress={() => openDeckStats(deck)} />
            ))}
          </Card>
        </>
      )}
    </>
  );
}

/** One deck's matchups (website DeckMatchupsDetail): the same table over opponent decks. */
export function DeckStatsContent({ deck: param }: { deck: string }) {
  const deck = param === NO_DECK_PARAM ? '' : param;
  const { q, f, matchups } = useFilteredMatchups();
  if (q.isPending) return <LoadingState />;
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => q.refetch()} />;
  const opps = sorted(Object.entries(matchups?.[deck] ?? {}), f.sort);
  return (
    <>
      <View style={styles.hero}>
        <DeckSprites archetype={deck} size={size.sprite.lg} />
        <Text variant="title2" style={styles.heroName}>
          {statsDeckLabel(deck)}
        </Text>
      </View>
      {isNoDeck(deck) ? (
        <Text variant="footnote" tone="secondary">
          {t('mobile.stats.noDeckHint', "Games from tournaments or logs where you didn't pick a deck. Set the deck on the tournament to move them.")}
        </Text>
      ) : null}
      {opps.length === 0 ? (
        <Text variant="subhead" tone="secondary" style={styles.none}>
          {t('mobile.stats.noData', 'No matchup data for this filter.')}
        </Text>
      ) : (
        <>
          <StatsSummary result={combineMatchupResults(opps.map(([, r]) => r))} />
          <SectionHeader title={t('mobile.stats.opponents', 'Opponent decks')} trailing={String(opps.length)} />
          <SortControl />
          <Card padded={false}>
            {opps.map(([opp, r], i) => (
              <MatchupRow key={opp} deck={opp} result={r} last={i === opps.length - 1} />
            ))}
          </Card>
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  summary: { gap: space.md },
  headline: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  bigRate: { fontSize: 44, lineHeight: 50 },
  bar: { flexDirection: 'row', height: space.sm, borderRadius: radius.pill, overflow: 'hidden', gap: space.xxs },
  splits: { flexDirection: 'row', gap: space.sm },
  split: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.sm },
  splitLabel: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, marginHorizontal: space.lg },
  rowText: { flex: 1, gap: space.xxs },
  rowNumbers: { alignItems: 'flex-end' },
  tabular: { fontVariant: ['tabular-nums'] },
  none: { paddingVertical: space.lg, paddingHorizontal: space.xs },
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  heroName: { flex: 1 },
});
