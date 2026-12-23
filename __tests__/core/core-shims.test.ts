import fs from 'fs';
import path from 'path';
import * as core from '../../packages/core/src';
import * as webParser from '../../components/battle-logs/utils/battle-log.utils';
import * as webDetector from '../../components/archetype/utils/archetype.utils';
import * as webTournamentDecks from '../../lib/tournament-decks';
import * as webTournaments from '../../components/tournaments/utils/tournaments.utils';
import * as webReplay from '../../components/battle-logs/Replay/battle-log-replay.utils';
import * as webCardIdentity from '../../components/battle-logs/Replay/card-identity';
import * as webCardMotion from '../../components/battle-logs/Replay/card-motion';
import * as webCardName from '../../lib/ptcg/card-name';
import * as webCombined from '../../components/premium/matchups/CombinedMatchups/CombinedMatchups.utils';
import * as webMatchups from '../../components/premium/matchups/Matchups.utils';
import type { MatchupRow } from '../../components/premium/matchups/Matchups.types';

// The web keeps its old import paths as re-exports of packages/core, so both apps run the same code.
describe('packages/core shims', () => {
  it('web parser and deck detector paths point at the shared implementation', () => {
    expect(webParser.parseBattleLog).toBe(core.parseBattleLog);
    expect(webParser.parseStoredBattleLog).toBe(core.parseStoredBattleLog);
    expect(webDetector.determineArchetype).toBe(core.determineArchetype);
  });

  it('tournament deck reads and records come from packages/core', () => {
    expect(webTournamentDecks.attachTournamentDecks).toBe(core.attachTournamentDecks);
    expect(webTournamentDecks.TOURNAMENT_COLUMNS).toBe(core.TOURNAMENT_COLUMNS);
    expect(webTournaments.getRecord).toBe(core.getRecord);
    expect(webTournaments.convertGameResultsToRoundResult).toBe(core.convertGameResultsToRoundResult);
  });
});

describe('replay engine and matchup stats are shared with the app', () => {
  it('web replay paths point at packages/core', () => {
    expect(webReplay.buildBattleLogReplay).toBe(core.buildBattleLogReplay);
    expect(webCardIdentity.replayCardKey).toBe(core.replayCardKey);
    expect(webCardMotion.getCardMovements).toBe(core.getCardMovements);
    expect(webCardName.normalizeCardNameForLookup).toBe(core.normalizeCardNameForLookup);
  });

  it('core matchup math gives the same numbers as the Stats page utilities', () => {
    const rows: MatchupRow[] = [
      { source: 'Battle Logs', deck: 'dragapult', opp_deck: 'gardevoir', result: 'W', match_end_reason: '', turn_order: '1', date: '2026-03-01T10:00:00Z', format: 'SVI-MEG' },
      { source: 'Battle Logs', deck: 'dragapult', opp_deck: 'gardevoir', result: 'L', match_end_reason: '', turn_order: '2', date: '2026-03-02T10:00:00Z', format: 'SVI-MEG' },
      { source: 'Tournament Rounds', deck: 'dragapult', opp_deck: 'charizard,pidgeot', result: 'T', match_end_reason: '', turn_order: '1', date: '2026-03-03T12:00:00Z', format: 'TEF-DLR' },
      { source: 'Tournament Rounds', deck: 'dragapult', opp_deck: '', result: 'W', match_end_reason: 'Bye', turn_order: '', date: '2026-03-03T12:00:00Z', format: 'TEF-DLR' },
      { source: 'Battle Logs', deck: 'gardevoir', opp_deck: 'dragapult', result: 'W', match_end_reason: '', turn_order: '2', date: '2026-03-04T10:00:00Z', format: 'SVI-MEG' },
    ];
    const webAgg = webCombined.aggregateMatchupRows(rows);
    expect(core.aggregateMatchupRows(rows)).toEqual(webAgg);
    const web = webCombined.convertAggregatesToMatchups(webAgg);
    const app = core.aggregatesToMatchups(webAgg);
    expect(app).toEqual(web);
    expect(core.deckSummaries(app)).toEqual(webMatchups.flattenMatchupsToDeckSummary(web));
    for (const r of [[3, 1, 0], [1, 1, 1], [0, 2, 0]] as [number, number, number][]) {
      expect(core.matchupWinRate(r)).toBe(webMatchups.getMatchupWinRate(r));
      expect(core.matchupRecord(r)).toBe(webMatchups.getMatchupRecord(r));
    }
  });
});

describe('shared code has one copy', () => {
  const root = path.resolve(__dirname, '../..');
  const sources = (dir: string): string[] => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return sources(file);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [file] : [];
  });
  const exportedNames = (file: string) =>
    Array.from(fs.readFileSync(path.join(root, file), 'utf8').matchAll(/^export (?:async )?(?:function|const) (\w+)/gm), (match) => match[1]);

  it('the website does not redefine anything packages/core exports', () => {
    const shared = new Set(sources('packages/core/src').flatMap(exportedNames));
    expect(shared.has('parseBattleLog')).toBe(true);
    const copies = ['app', 'components', 'hooks', 'lib', 'utils']
      .flatMap(sources)
      .flatMap((file) => exportedNames(file).filter((name) => shared.has(name)).map((name) => `${file}: ${name}`));
    expect(copies).toEqual([]);
  });
});
