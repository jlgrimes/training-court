import type { BattleLogReplay, ReplayPokemon } from './battle-log-replay.types';
import { replayCardIdentifier, replayCardKey } from './card-identity';

/** Request shape of the website's POST /api/ptcg/cards/replay (lib/ptcg/card-printing.ts there). */
export type ReplayMoveEvidence = { name: string; baseDamage?: number };
export type ReplayCardEvidence = { moves?: ReplayMoveEvidence[]; minHp?: number };
export type ReplayPrintingContext = { format?: string | null; playedAt?: string | null };

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const normalizeLine = (line: string) => line.replace(/[\u2018\u2019]/g, "'").replace(/^[-\s\u2022]+/, '').trim();

/**
 * What the log proves about each name-only card's printing, keyed like replayCardKey:
 * the moves its Pokemon used (with the logged base damage) and the most damage it survived
 * into a later turn. Cards logged with an identifier need no evidence.
 */
export function collectReplayCardEvidence(replay: Pick<BattleLogReplay, 'players' | 'frames'>): Record<string, ReplayCardEvidence> {
  const moves = new Map<string, Map<string, ReplayMoveEvidence>>();
  const minHp = new Map<string, number>();
  if (!replay.players.length) return {};
  const players = replay.players.slice().sort((a, b) => b.length - a.length).map(escape).join('|');
  const used = new RegExp(`^(?:${players})'s (.+?) used (.+?)( on (?:${players})'s .+? for \\d+ damage\\b.*)?\\.?$`);

  const addMove = (pokemon: string, name: string, baseDamage?: number) => {
    if (replayCardIdentifier(pokemon)) return;
    const key = replayCardKey({ name: pokemon });
    const known = moves.get(key) ?? new Map<string, ReplayMoveEvidence>();
    const move = known.get(name) ?? { name };
    if (baseDamage !== undefined) move.baseDamage = baseDamage;
    known.set(name, move);
    moves.set(key, known);
  };

  const lastSection = new Map<string, number>();
  const damaged: Array<{ id: string; name: string; damage: number; sectionIndex: number }> = [];
  replay.frames.forEach((frame) => {
    [frame.event.title, ...frame.event.details].forEach((raw, index) => {
      const match = normalizeLine(raw).match(used);
      if (!match) return;
      const base = match[3] && index === 0
        ? frame.event.details.map((detail) => normalizeLine(detail).match(/^Base damage: (\d+) damage/)?.[1]).find(Boolean)
        : undefined;
      addMove(match[1], match[2], base ? Number(base) : undefined);
    });
    Object.values(frame.board.players).forEach((player) => {
      [...(player.active ? [player.active] : []), ...player.bench].forEach((pokemon: ReplayPokemon) => {
        lastSection.set(pokemon.id, frame.sectionIndex);
        // A Tool can raise HP, so only bare Pokemon (Energy attached at most) count as HP evidence.
        if (pokemon.damage > 0 && !pokemon.identifier && pokemon.attachments.every((card) => /\bEnergy$/i.test(card.name))) {
          damaged.push({ id: pokemon.id, name: pokemon.name, damage: pokemon.damage, sectionIndex: frame.sectionIndex });
        }
      });
    });
  });
  // Damage shown just before a Knock Out line is not survival; require the Pokemon to reach a later turn.
  damaged.forEach(({ id, name, damage, sectionIndex }) => {
    if ((lastSection.get(id) ?? -1) <= sectionIndex) return;
    const key = replayCardKey({ name });
    minHp.set(key, Math.max(minHp.get(key) ?? 0, damage + 10));
  });

  const evidence: Record<string, ReplayCardEvidence> = {};
  moves.forEach((known, key) => { evidence[key] = { moves: Array.from(known.values()) }; });
  minHp.forEach((hp, key) => { evidence[key] = { ...evidence[key], minHp: hp }; });
  return evidence;
}
