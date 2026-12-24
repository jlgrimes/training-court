// What both replay viewers derive from a reconstructed game. The boards and wording belong to each app.
import type { BattleLogReplay, ReplayCard, ReplayDecision, ReplayFrame } from './battle-log-replay.types';
import { replayCardKey } from './card-identity';

/** Shortest time each action stays on screen during playback, in milliseconds. */
export const REPLAY_ACTION_MS = 1400;

/** "Setup" (or its translation), "T3 Bassoonboy135". */
export function replayTurnLabel(frame: Pick<ReplayFrame, 'turnTitle'>, setup = 'Setup'): string {
  if (frame.turnTitle.toLowerCase() === 'setup') return setup;
  const match = frame.turnTitle.match(/Turn #\s*(\d+)\s*-\s*(.+?)(?:'s)? Turn/i);
  return match ? `T${match[1]} ${match[2]}` : frame.turnTitle.replace(/'s Turn$/i, '');
}

export type ReplayTurnMarker = { sectionIndex: number; frameIndex: number; label: string; player: string; turnTitle: string };

/** First frame of every turn. */
export function replayTurnMarkers(frames: readonly ReplayFrame[], setup?: string): ReplayTurnMarker[] {
  const seen = new Set<number>();
  const markers: ReplayTurnMarker[] = [];
  for (const frame of frames) {
    if (seen.has(frame.sectionIndex)) continue;
    seen.add(frame.sectionIndex);
    markers.push({ sectionIndex: frame.sectionIndex, frameIndex: frame.index, label: replayTurnLabel(frame, setup), player: frame.currentPlayer, turnTitle: frame.turnTitle });
  }
  return markers;
}

/** Every distinct card that appears on a board, for the image lookup. */
export function knownReplayCards(replay: Pick<BattleLogReplay, 'frames'>): Pick<ReplayCard, 'name' | 'identifier'>[] {
  const cards = new Map<string, Pick<ReplayCard, 'name' | 'identifier'>>();
  const add = ({ name, identifier }: Pick<ReplayCard, 'name' | 'identifier'>) => cards.set(replayCardKey({ name, identifier }), { name, identifier });
  for (const { board } of replay.frames) {
    for (const player of Object.values(board.players)) {
      player.hand.knownCards.forEach(add);
      player.discard.forEach(add);
      for (const pokemon of [...(player.active ? [player.active] : []), ...player.bench]) {
        add(pokemon);
        pokemon.attachments.forEach(add);
      }
    }
    if (board.stadium) add(board.stadium);
  }
  return Array.from(cards.values()).filter((card) => card.name !== 'Unknown card');
}

/** The visible hand grouped by card ("3x Basic Psychic Energy"). */
export function groupReplayHand(cards: readonly ReplayCard[]): { card: ReplayCard; count: number }[] {
  const groups = new Map<string, { card: ReplayCard; count: number }>();
  for (const card of cards) {
    const key = replayCardKey(card);
    const group = groups.get(key);
    if (group) group.count += 1;
    else groups.set(key, { card, count: 1 });
  }
  return Array.from(groups.values());
}

/** The choices to explain when a frame has several possible boards: one per operation and reason. */
export function replayAmbiguities(frame: Pick<ReplayFrame, 'assessment'>): ReplayDecision[] {
  const assessment = frame.assessment;
  if (!assessment || assessment.possibleBoardCount < 2) return [];
  return Array.from(new Map(assessment.decisions
    .filter((decision) => decision.candidates.length > 1)
    .map((decision) => [decision.operationId + ':' + decision.reason, decision])).values());
}

/** Which explanation a choice gets. Named after the translation ids under battleLogs.replay.evidence.reason. */
export type ReplayAmbiguityKind = 'attachmentSource' | 'shuffleOrigin' | 'ability' | 'promotion' | 'removal' | 'attachment' | 'evolution' | 'damage' | 'pokemon';

const DAMAGE_OPERATIONS = ['placedCounters', 'movedCounters', 'damageCounterMatch', 'attackMatch', 'healedMatch'];

export function replayAmbiguityKind({ reason, operationKind }: Pick<ReplayDecision, 'reason' | 'operationKind'>): ReplayAmbiguityKind {
  if (reason === 'attachment-source') return 'attachmentSource';
  if (reason === 'shuffle-origin') return 'shuffleOrigin';
  if (reason === 'ability-user') return 'ability';
  if (reason === 'promotion') return 'promotion';
  if (reason === 'remove' || reason === 'shuffle-pokemon') return 'removal';
  if (operationKind === 'attachedMatch' || operationKind === 'discardedFromMatch') return 'attachment';
  if (operationKind === 'evolvedMatch') return 'evolution';
  if (reason === 'stadium-target' || reason === 'spread-target' || DAMAGE_OPERATIONS.includes(operationKind)) return 'damage';
  return 'pokemon';
}

/** Which explanation a problem gets. Named after the translation ids under battleLogs.replay.evidence. */
export type ReplayDiagnosticKind = 'searchLimit' | 'conflict' | 'language' | 'unparsed' | 'unknownSource' | 'ruleCoverage' | 'movementConflict';

export function replayDiagnosticKind(code: string): ReplayDiagnosticKind {
  if (code === 'search-limit') return 'searchLimit';
  if (code === 'inconsistent-log') return 'conflict';
  if (code === 'unsupported-language') return 'language';
  if (code === 'unsupported-event') return 'unparsed';
  if (code === 'unobserved-card-source') return 'unknownSource';
  if (code.startsWith('unsupported')) return 'ruleCoverage';
  return 'movementConflict';
}
