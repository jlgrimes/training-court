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

  it('Stats page math points at packages/core', () => {
    expect(webCombined.aggregateMatchupRows).toBe(core.aggregateMatchupRows);
    expect(webMatchups.flattenMatchupsToDeckSummary).toBe(core.deckSummaries);
    expect(webMatchups.getMatchupWinRate).toBe(core.matchupWinRate);
    expect(webMatchups.getMatchupRecord).toBe(core.matchupRecord);
  });

  it('games with no deck go under a key each app can open: "unknown" on the website, "" in the app', () => {
    const rows = core.aggregateMatchupRows([
      { source: 'Tournament Rounds', deck: '', opp_deck: 'gardevoir', result: 'W', match_end_reason: '', turn_order: '1', date: '2026-03-01T10:00:00Z', format: 'SVI-MEG' },
    ]);
    expect(Object.keys(webCombined.convertAggregatesToMatchups(rows))).toEqual([webCombined.UNKNOWN_DECK]);
    expect(Object.keys(core.aggregatesToMatchups(rows))).toEqual(['']);
  });
});

describe('shared code has one copy', () => {
  const root = path.resolve(__dirname, '../..');
  const sources = (dir: string): string[] => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return sources(file);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [file] : [];
  });
  const names = (file: string, pattern: RegExp) => Array.from(fs.readFileSync(path.join(root, file), 'utf8').matchAll(pattern), (match) => match[1]);
  const shared = new Set(sources('packages/core/src').flatMap((file) => names(file, /^export (?:async )?(?:function|const) (\w+)/gm)));

  // Private helpers count too: several rules were once copied as unexported functions.
  it.each([
    ['website', ['app', 'components', 'hooks', 'lib', 'utils']],
    ['app', ['mobile/src']],
  ])('the %s does not redefine anything packages/core exports', (_, folders) => {
    expect(shared.has('parseBattleLog')).toBe(true);
    const copies = folders.flatMap(sources)
      .flatMap((file) => names(file, /^(?:export )?(?:async )?(?:function|const) (\w+)/gm).filter((name) => shared.has(name)).map((name) => `${file}: ${name}`));
    expect(copies).toEqual([]);
  });
});
