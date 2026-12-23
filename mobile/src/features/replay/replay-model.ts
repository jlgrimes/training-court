import { replayCardKey, type BattleLogReplay, type ReplayCard, type ReplayDecision, type ReplayFrame } from '@training-court/core';

import { t } from '@/i18n';

/** "Setup", "T3 Bassoonboy135" (website getTurnLabel). */
export function turnLabel(frame: Pick<ReplayFrame, 'turnTitle'>) {
  if (frame.turnTitle.toLowerCase() === 'setup') return t('mobile.replay.setup', 'Setup');
  const m = frame.turnTitle.match(/Turn #\s*(\d+)\s*-\s*(.+?)(?:'s)? Turn/i);
  if (m) return 'T' + m[1] + ' ' + m[2];
  return frame.turnTitle.replace(/'s Turn$/i, '');
}

/**
 * The mini player's turn line: "Turn 1" as the title and whose turn it is under it ("comp0cker's turn"),
 * read from the log's own heading ("Turn # 1 - comp0cker's Turn"). Setup has no player line.
 */
export function turnHeading(turnTitle: string, turnNumber?: number): { title: string; player: string | null } {
  if (turnTitle.toLowerCase() === 'setup') return { title: t('mobile.replay.setup', 'Setup'), player: null };
  // "Turn # 3 - Name's Turn" (numbered logs) or "Name's Turn" (the number then comes from counting turns).
  const m = turnTitle.match(/^(?:Turn #\s*(\d+)\s*-\s*)?(.+?)(?:'s)? Turn$/i);
  const n = m?.[1] ?? (turnNumber ? String(turnNumber) : null);
  const name = m?.[2] ?? null;
  if (n && name) return { title: t('mobile.replay.turnN', 'Turn {n}', { n }), player: t('mobile.replay.playersTurn', "{name}'s turn", { name }) };
  if (name) return { title: t('mobile.replay.playersTurn', "{name}'s turn", { name }), player: null };
  return { title: turnTitle, player: null };
}

export type TurnMarker = { sectionIndex: number; frameIndex: number; label: string; player: string; turnTitle: string };

/** First frame of every turn (website getTurnMarkers). */
export function turnMarkers(frames: ReplayFrame[]): TurnMarker[] {
  const seen = new Set<number>();
  const out: TurnMarker[] = [];
  for (const f of frames) {
    if (seen.has(f.sectionIndex)) continue;
    seen.add(f.sectionIndex);
    out.push({ sectionIndex: f.sectionIndex, frameIndex: f.index, label: turnLabel(f), player: f.currentPlayer, turnTitle: f.turnTitle });
  }
  return out;
}

/** Fast forward: the first frame of the next turn, or the last frame when no turn follows. */
export function nextTurnFrame(markers: Pick<TurnMarker, 'frameIndex'>[], index: number, count: number) {
  const next = markers.find((m) => m.frameIndex > index);
  return next ? next.frameIndex : Math.max(0, count - 1);
}

/** Rewind: the start of the current turn, or of the previous turn when already at a turn's start (0 at the very start). */
export function prevTurnFrame(markers: Pick<TurnMarker, 'frameIndex'>[], index: number) {
  const before = [...markers].reverse().find((m) => m.frameIndex < index);
  return before ? before.frameIndex : 0;
}

/** Every distinct card that appears on a board, for the image lookup (website getKnownCards). */
export function knownCards(replay: BattleLogReplay): Pick<ReplayCard, 'name' | 'identifier'>[] {
  const names = new Map<string, Pick<ReplayCard, 'name' | 'identifier'>>();
  const add = (c: Pick<ReplayCard, 'name' | 'identifier'>) => names.set(replayCardKey(c), { name: c.name, identifier: c.identifier });
  for (const frame of replay.frames) {
    for (const p of Object.values(frame.board.players)) {
      p.hand.knownCards.forEach(add);
      p.discard.forEach(add);
      for (const mon of [...(p.active ? [p.active] : []), ...p.bench]) {
        add(mon);
        mon.attachments.forEach(add);
      }
    }
    if (frame.board.stadium) add(frame.board.stadium);
  }
  return [...names.values()].filter((c) => c.name !== 'Unknown card');
}

/** The visible hand grouped by card ("3x Basic Psychic Energy"). */
export function groupHand(cards: ReplayCard[]) {
  const groups = new Map<string, { card: ReplayCard; count: number }>();
  for (const card of cards) {
    const key = replayCardKey(card);
    const g = groups.get(key);
    if (g) g.count += 1;
    else groups.set(key, { card, count: 1 });
  }
  return [...groups.values()];
}

/** The action line under the board, with the website's translated mulligan sentence. */
export function actionTitle(frame: ReplayFrame) {
  const b = frame.event.mulliganBonus;
  return b
    ? t('battleLogs.replay.mulliganBonus', '{player} drew {cards} bonus cards because {opponent} took {opponentMulligans} mulligans and {player} took {playerMulligans}.', b)
    : frame.event.title;
}

export function certaintyLabel(c: NonNullable<ReplayFrame['assessment']>['certainty']) {
  switch (c) {
    case 'observed':
      return t('battleLogs.replay.evidence.observed', 'Observed');
    case 'inferred':
      return t('battleLogs.replay.evidence.inferred', 'Inferred from the log');
    case 'ambiguous':
      return t('battleLogs.replay.evidence.ambiguous', 'Ambiguous');
    default:
      return t('battleLogs.replay.evidence.unsupported', 'Partial reconstruction');
  }
}

/** Website DiagnosticLabel. */
export function diagnosticLabel(code: string) {
  if (code === 'search-limit') return t('battleLogs.replay.evidence.searchLimit', 'Not all possible reconstructions were examined.');
  if (code === 'inconsistent-log') return t('battleLogs.replay.evidence.conflict', 'No reconstruction satisfies all supported checks.');
  if (code === 'unsupported-language') return t('battleLogs.replay.evidence.language', 'Replay reconstruction is not available for this log language.');
  if (code === 'unsupported-event') return t('battleLogs.replay.evidence.unparsed', 'This line could not be reconstructed.');
  if (code === 'unobserved-card-source') return t('battleLogs.replay.evidence.unknownSource', 'The card is shown in the log, but its previous location was not recorded.');
  if (code.startsWith('unsupported')) return t('battleLogs.replay.evidence.ruleCoverage', 'This effect is outside the supported rule coverage.');
  return t('battleLogs.replay.evidence.movementConflict', 'The logged action conflicts with the tracked board or refers to an untracked card.');
}

/** Website AmbiguityReason. */
export function ambiguityReason(d: ReplayDecision) {
  if (d.reason === 'attachment-source') return t('battleLogs.replay.evidence.reason.attachmentSource', 'The attachment source (hand, deck, or discard) cannot be determined from the log and supported rules.');
  if (d.reason === 'shuffle-origin') return t('battleLogs.replay.evidence.reason.shuffleOrigin', 'The log does not distinguish whether the shuffled card came from the hand or the board.');
  if (d.reason === 'ability-user') return t('battleLogs.replay.evidence.reason.ability', 'The log does not distinguish which Pokémon copy used the Ability.');
  if (d.reason === 'promotion') return t('battleLogs.replay.evidence.reason.promotion', 'The log does not distinguish which Pokémon copy moved to the Active Spot.');
  if (d.reason === 'remove' || d.reason === 'shuffle-pokemon') return t('battleLogs.replay.evidence.reason.removal', 'The log does not distinguish which Pokémon copy left the board.');
  if (d.operationKind === 'attachedMatch' || d.operationKind === 'discardedFromMatch') return t('battleLogs.replay.evidence.reason.attachment', 'The log does not distinguish which Pokémon copy gained or lost the attached card.');
  if (d.operationKind === 'evolvedMatch') return t('battleLogs.replay.evidence.reason.evolution', 'The log does not distinguish which Pokémon copy evolved.');
  if (d.reason === 'stadium-target' || d.reason === 'spread-target' || ['placedCounters', 'movedCounters', 'damageCounterMatch', 'attackMatch', 'healedMatch'].includes(d.operationKind))
    return t('battleLogs.replay.evidence.reason.damage', 'The log does not distinguish which Pokémon copy gained or lost damage.');
  return t('battleLogs.replay.evidence.reason.pokemon', 'The log does not distinguish which Pokémon copy was involved in this action.');
}

/** Distinct ambiguous choices for a frame (one per operation + reason, like the website notice). */
export function frameAmbiguities(frame: ReplayFrame) {
  const a = frame.assessment;
  if (!a || a.possibleBoardCount < 2) return [];
  return [...new Map(a.decisions.filter((d) => d.candidates.length > 1).map((d) => [d.operationId + ':' + d.reason, d])).values()];
}

/** Next frame for playback; null at the end. */
export const nextFrame = (index: number, count: number) => (index + 1 < count ? index + 1 : null);

/** Frame for a touch at x along a scrubber of the given width. */
export const frameAt = (x: number, width: number, count: number) => (width <= 0 || count <= 1 ? 0 : Math.max(0, Math.min(count - 1, Math.round((x / width) * (count - 1)))));

/** Playback pace: the website waits at least 1.4 s per action. */
export const PLAY_INTERVAL = 1400;
