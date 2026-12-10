import * as core from '../../packages/core/src';
import * as webParser from '../../components/battle-logs/utils/battle-log.utils';
import * as webDetector from '../../components/archetype/utils/archetype.utils';
import * as webTournamentDecks from '../../lib/tournament-decks';
import * as webTournaments from '../../components/tournaments/utils/tournaments.utils';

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
