// Shared, platform-agnostic Training Court logic used by the web app (Next.js) and the Expo app.
// Keep this package free of React, Next, DOM, and React Native imports.
export * from './i18n/battle-log';
export * from './i18n/pokemon';
export * from './i18n/pokemon-names';
export * from './ptcgl-username';
export * from './archetype/archetype.utils';
export * from './archetype/mega-names';
export * from './archetype/sprites';
export * from './battle-log/battle-log.types';
export * from './battle-log/battle-log.utils';
export * from './battle-log/battle-log-metadata';
export * from './battle-log/log-row';
export * from './tournaments/formats';
export * from './tournaments/options';
export * from './tournaments/tournament-decks';
export * from './tournaments/record';
export * from './tournaments/round-duplicates';
export * from './stats/matchups';
export * from './stats/wrapped';
export * from './replay/battle-log-replay.types';
export { buildBattleLogReplay, normalizeReplayCardName } from './replay/battle-log-replay.utils';
export { replayCardKey, replayCardIdentifier, matchesReplayCard } from './replay/card-identity';
export { collectReplayCardEvidence, type ReplayCardEvidence, type ReplayMoveEvidence, type ReplayPrintingContext } from './replay/card-evidence';
export { getCardMovements, getHandCountTimelines, getDiscardTimelines, CARD_MOTION_DURATION, type CardMovement } from './replay/card-motion';
export { normalizeCardNameForLookup } from './replay/card-name';
export * from './replay/replay-view';
export * as designTokens from './design/tokens';
