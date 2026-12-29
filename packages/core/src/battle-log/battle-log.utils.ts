import { megaFirst, megaLast } from '../archetype/mega-names';
import { samePtcglUsername } from "../ptcgl-username";
import { BattleLogDetectedStrings, detectBattleLogLanguage, determineWinnerFromLine, getPlayerNameFromSetup, getPlayerNameFromTurnLine, getPrizesTakenFromLine, Language } from "../i18n/battle-log";
import { determineArchetype } from "../archetype/archetype.utils";
import { BattleLog, BattleLogAction, BattleLogPlayer, BattleLogTurn } from "./battle-log.types";
import type { BattleLogListRecord, LogRow } from "./log-row";

/** The verified stored result identifies the owner's side independently of Preferences. */
export function parseStoredBattleLog(row: LogRow, fallbackName: string | null = null) {
  const parsed = parseBattleLog(row.log, row.id, row.created_at, row.archetype, row.opp_archetype, null, row.format, row.decklist_id);
  const playerName = (row.result === 'W' || row.result === 'L'
      ? parsed.players.find((player) => player.result === row.result)?.name
      : null)
    ?? fallbackName;
  return parseBattleLog(row.log, row.id, row.created_at, row.archetype, row.opp_archetype, playerName, row.format, row.decklist_id);
}

export function trimBattleLog(log: string): string[] {
  return log.split('\n').reduce((acc: string[], curr: string) => {
    if (curr.length === 0 || curr === '\n' || curr.includes('shuffled their deck.')) return acc;
    return [...acc, curr];
  }, []);
}

export function getPlayerNames(log: string[], language: Language): string[] {
  const playerNames = log.reduce((acc: string[], curr: string) => {
    const playerName = getPlayerNameFromSetup(curr, language)?.trim();

    if (playerName && !acc.includes(playerName)) {
      return [...acc, playerName];
    }

    return acc;
  }, []);

  if (playerNames.length !== 2) throw Error(`Two players were not found in the battle log. Found: ${playerNames}`);

  return playerNames;
}

export function determineWinner(log: string[], language: Language): string {
  for (const line of log) {
    const winner = determineWinnerFromLine(line, language)
    if (winner) return winner;
  }

  throw 'No winner found';
}

function getTurnActions (turnLines: string[]) {
  const textThatIndicatesSubaction = [
    'A card was added',
    ' was added to ',
    // an action: usually when a Pokemon gets KOd
    ' was discarded from',
    // The text that indicates you can't VSTAR again
    ' can no longer use VSTAR Powers',
    'is now in the Active Spot',
    ' for the opening coin flip',
    ' won the coin toss',
    // The extra cards drawn on mulligan
    ' took at least 1 mulligan',
    // yes we know how to play the game
    ' drew 7 cards for the opening hand',
    // When TM evo is discarded, I guess the Pokemon gets "activated"
    ' was activated.'
  ]

  const actions: BattleLogAction[] = [];

  for (const line of turnLines) {
    if (line.trim()[0] === '-' || line.trim()[0] === '•' || textThatIndicatesSubaction.some((text) => line.includes(text))) {
      if (actions.length > 0) {
        actions[actions.length - 1].details.push(line);
      } else {
        // Will throw warn on mulligans..
        console.warn('Subaction found but no main action to attach it to:', line);
      }
    } else {
      actions.push({
        title: line,
        details: []
      });
    }
  }

  return actions;
}

function getPlayerFromActionLine(line: string, playerNames: string[]) {
  return playerNames.find((player) => line?.includes(player)) || ''
}

function inferPlayerFromTurnBody(turnLines: string[], playerNames: string[]) {
  const counts = playerNames.reduce((acc: Record<string, number>, player) => {
    acc[player] = 0;
    return acc;
  }, {});

  for (const line of turnLines) {
    for (const player of playerNames) {
      if (line.includes(player)) counts[player] += 1;
    }
  }

  let bestPlayer = '';
  let bestCount = 0;
  for (const player of playerNames) {
    if (counts[player] > bestCount) {
      bestPlayer = player;
      bestCount = counts[player];
    }
  }

  return bestCount > 0 ? bestPlayer : '';
}

export function getTurnOrderOfPlayer(battleLog: BattleLog, playerName: string) {
  if (battleLog.turnOrder === '1') return '1st';
  if (battleLog.turnOrder === '2') return '2nd';
  // A list row has no turns to look at, so without a saved turn order there is nothing to show.
  if (battleLog.sections.length === 0) return '';

  const foundTurnIdx = battleLog.sections.findIndex((turn) => turn.player === playerName);

  if (foundTurnIdx === 1) return '1st';
  return '2nd';
}

/**
 * Builds the data required by history cards from normalized columns, avoiding
 * retrieval and parsing of the raw replay body for list screens.
 */
export function battleLogListRecordToPreview(
  row: BattleLogListRecord,
  currentUserScreenName: string | null | undefined
): BattleLog {
  const currentPlayerName = currentUserScreenName || 'You';
  const opponentName = 'Opponent';
  const currentResult = row.result === 'W' || row.result === 'L' || row.result === 'T' ? row.result : null;
  const opponentResult = currentResult === 'W' ? 'L' : currentResult === 'L' ? 'W' : currentResult;

  return {
    id: row.id,
    decklist_id: row.decklist_id,
    format: row.format,
    language: 'en',
    players: [
      {
        name: currentPlayerName,
        deck: row.archetype ?? undefined,
        oppDeck: row.opp_archetype ?? undefined,
        result: currentResult,
      },
      {
        name: opponentName,
        deck: row.opp_archetype ?? undefined,
        oppDeck: row.archetype ?? undefined,
        result: opponentResult,
      },
    ],
    date: row.created_at,
    winner: currentResult === 'W' ? currentPlayerName : currentResult === 'L' ? opponentName : '',
    turnOrder: row.turn_order,
    sections: [],
  };
}

const STARTING_PRIZE_COUNT = 6;
/** Live played one-Prize Sudden Death games until the Feb 2026 rulebook change reached it in Dec 2026. */
export const LEGACY_SUDDEN_DEATH_PRIZE_COUNT = 1;
/** First day of six-Prize tiebreaker games on Live (last one-Prize game seen Dec 13, first six-Prize game Dec 15). */
export const SIX_PRIZE_TIEBREAKER_SINCE = '2026-12-14';

// Ask the language's own prize parser: Spanish logs say "tomó" (Latin America) or "ha cogido" (Spain).
const isPrizeLine = (line: string, language: Language) =>
  line.includes(BattleLogDetectedStrings[language].prize_card) && getPrizesTakenFromLine(line, language) > 0;

/**
 * Prize cards each player starts a Sudden Death game with. Live still announces "Entering Sudden Death."
 * but now plays a six-Prize tiebreaker. Taking more than one Prize in the game proves six Prizes;
 * otherwise the date the game was played decides.
 */
export function getSuddenDeathPrizeCount(gameLines: string[], playerNames: string[], language: Language, playedAt?: string | null): number {
  const taken: Record<string, number> = {};
  for (const line of gameLines) {
    if (!isPrizeLine(line, language)) continue;
    const player = getPlayerFromActionLine(line, playerNames);
    taken[player] = (taken[player] ?? 0) + getPrizesTakenFromLine(line, language);
    if (taken[player] > LEGACY_SUDDEN_DEATH_PRIZE_COUNT) return STARTING_PRIZE_COUNT;
  }

  // Logs being imported right now have no date yet: they follow the current rules.
  const playedOn = /^\d{4}-\d{2}-\d{2}/.exec(playedAt ?? '')?.[0];
  return playedOn && playedOn < SIX_PRIZE_TIEBREAKER_SINCE ? LEGACY_SUDDEN_DEATH_PRIZE_COUNT : STARTING_PRIZE_COUNT;
}

/** Lines where another game starts: Live appends each Sudden Death game as a new Setup after the main game's turns. */
function getLaterGameStarts(cleanedLog: string[], language: Language): number[] {
  const starts: number[] = [];
  let turnFound = false;
  cleanedLog.forEach((line, index) => {
    if (getPlayerNameFromTurnLine(line, language)) {
      turnFound = true;
    } else if (turnFound && line.trim() === BattleLogDetectedStrings[language].setup) {
      starts.push(index);
      turnFound = false;
    }
  });
  return starts;
}

export function divideBattleLogIntoSections(cleanedLog: string[], language: Language, playedAt?: string | null): BattleLogTurn[] {
  const playerNames = getPlayerNames(cleanedLog, language);
  const setupTitle = BattleLogDetectedStrings[language].setup;
  const laterGameStarts = getLaterGameStarts(cleanedLog, language);

  const sections: BattleLogTurn[] = [];
  let currentTitle: string | null = setupTitle; // Default to "Setup" for the initial section
  let currentBody: string[] = [];
  let prizes = {
    [playerNames[0]]: STARTING_PRIZE_COUNT,
    [playerNames[1]]: STARTING_PRIZE_COUNT
  };
  // 0 during the main game, then 1, 2, ... for each Sudden Death game after it.
  let game = 0;

  const pushSection = () => {
    if (!currentTitle || currentBody.length === 0) return;
    const playerFromTitle = getPlayerFromActionLine(currentTitle, playerNames);
    const inferredPlayer = currentTitle === setupTitle
      ? ''
      : inferPlayerFromTurnBody(currentBody, playerNames);

    sections.push({
      turnTitle: currentTitle,
      body: currentBody.join('\n'),
      player: playerFromTitle || inferredPlayer,
      prizesAfterTurn: prizes,
      actions: getTurnActions(currentBody),
      ...(game > 0 ? { game } : {}),
    });
    currentBody = [];
  };

  cleanedLog.forEach((line, index) => {
    if (getPlayerNameFromTurnLine(line, language)) {
      pushSection();
      // Do NOT reset the prize map within a game... That should persist
      currentTitle = line;
    } else if (laterGameStarts.includes(index)) {
      // A Sudden Death game is a new game: its own Setup section and a fresh set of Prize cards.
      pushSection();
      game += 1;
      const prizeCount = getSuddenDeathPrizeCount(
        cleanedLog.slice(index, laterGameStarts[game] ?? cleanedLog.length), playerNames, language, playedAt);
      prizes = {
        [playerNames[0]]: prizeCount,
        [playerNames[1]]: prizeCount
      };
      currentTitle = setupTitle;
      currentBody = [line];
    } else {
      if (isPrizeLine(line, language)) {
        const prizesTaken = getPrizesTakenFromLine(line, language);
        const currentPlayer = getPlayerFromActionLine(line, playerNames);
        prizes = {
          ...prizes,
          [currentPlayer]: prizes[currentPlayer] - prizesTaken
        }
      }
      currentBody.push(line);
    }
  });

  pushSection();

  return sections;
}

const shouldReversePlayers = (currentScreenName: string | null, playerNames: string[]) => {
  // because it doesn't matter
  if (!currentScreenName) return false;

  if (samePtcglUsername(playerNames[1], currentScreenName)) return true;

  return false;
};

export function parseBattleLog(log: string, id: string, created_at: string, user_entered_archetype: string | null, opp_archetype: string | null, currentUserScreenName: string | null, format?: string | null, decklistId?: string | null) {
  const language = detectBattleLogLanguage(log);

  if (!language) throw 'Language not supported. Please DM @training_court on X with your battle log so we can add your language!';

  const cleanedLog = trimBattleLog(log);
  let playerNames = getPlayerNames(cleanedLog, language);

  if (shouldReversePlayers(currentUserScreenName, playerNames)) {
    playerNames = [playerNames[1], playerNames[0]]
  }

  const winner = determineWinner(cleanedLog, language);

  const playerDecks: { [key: string]: string } = {
    [playerNames[0]]: (currentUserScreenName && samePtcglUsername(playerNames[0], currentUserScreenName))
      ? (user_entered_archetype || determineArchetype(cleanedLog, playerNames[0], language) || "")
      : (determineArchetype(cleanedLog, playerNames[0], language) || ""),

    [playerNames[1]]: (currentUserScreenName && samePtcglUsername(playerNames[1], currentUserScreenName))
      ? (opp_archetype || determineArchetype(cleanedLog, playerNames[1], language) || "")
      : (determineArchetype(cleanedLog, playerNames[1], language) || ""),
  };

  const players: BattleLogPlayer[] = playerNames.map((player, index) => {
    const isCurrentUser = currentUserScreenName && samePtcglUsername(player, currentUserScreenName);
    const opponentIndex = index === 0 ? 1 : 0;

    return {
      name: player,
      deck: isCurrentUser && user_entered_archetype
        ? user_entered_archetype
        : determineArchetype(cleanedLog, player, language),
      oppDeck: isCurrentUser
        ? (opp_archetype || determineArchetype(cleanedLog, playerNames[opponentIndex], language))
        : (user_entered_archetype || determineArchetype(cleanedLog, playerNames[opponentIndex], language)),
      result: winner.toLowerCase() === player.toLowerCase() ? 'W' : 'L',
    };
  });

  const battleLog: BattleLog = {
    sourceText: log,
    id,
    decklist_id: decklistId ?? null,
    format,
    language,
    players,
    date: created_at,
    winner,
    sections: divideBattleLogIntoSections(cleanedLog, language, created_at)
  };

  return battleLog;
}

export const capitalizeName = (name: string) => {
  try {
    return name.split(',').map((word) => megaFirst(word.trim()).split('-').map((part) => `${part[0].toUpperCase()}${part.slice(1)}`).join(' ')).join(' / ');
  } catch {
    return name;
  }
};

export const uncapitalizeName = (name: string) => {
  return name.split(' / ').map((word) => word.split(' ').map((part) => part.toLowerCase()).join('-')).join(',').split(',').map((part) => megaLast(part.trim())).join(',');
};
