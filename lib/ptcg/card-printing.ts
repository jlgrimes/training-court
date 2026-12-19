// Battle logs name cards, not printings. When several printings share a name, the replay
// picks the printing the log supports: moves used (with logged base damage), then damage the
// Pokemon survived, then legality in the log's format on the day it was played, then the newest.
// Shared by the catalog parser, the replay card API, and the replay evidence collectors.

export type CardMove = { name: string; damage?: number };
export type ReplayMoveEvidence = { name: string; baseDamage?: number };
export type ReplayCardEvidence = { moves?: ReplayMoveEvidence[]; minHp?: number };
export type ReplayPrintingContext = { format?: string | null; playedAt?: string | null };

type PrintingMetadata = {
  hp?: string; moves?: CardMove[]; regulationMark?: string; setCode?: string; setReleaseDate?: string;
};
type Printing = { localId: string; metadata: PrintingMetadata };
export type PrintingSetIndex = Map<string, { releaseDate?: string; regulationMark?: string }>;

export const normalizeMoveName = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();

const ABILITY = /^(?:Ability|Pok[eé]-Power|Pok[eé]-Body|Pok[eé]mon Power|Ancient Trait)\s*:\s*(.+?)(?:\s+-\s+|\n|$)/i;

/**
 * Moves (abilities and attacks) from catalog card text. Handles the bracketed
 * "[ [R] Scorching Earth: 40 ... ]" / "[ Ability: Run Errand - ... ]" blocks and the older
 * "[C] Jab: 10 damage." / "Ability: Name\n..." paragraphs.
 */
export function parseCardMoves(text: string | undefined | null): CardMove[] {
  if (!text) return [];
  return text.split(/\n\s*\n|\n(?=\s*\[[A-Z-]\])/).flatMap((block): CardMove[] => {
    const trimmed = block.trim();
    const bracketed = /^\[\s/.test(trimmed) && trimmed.endsWith(']');
    const body = bracketed ? trimmed.slice(1, -1).trim() : trimmed;
    const ability = body.match(ABILITY);
    if (ability) return [{ name: ability[1].trim() }];
    // "[-]" marks a free attack in older text.
    const cost = body.match(/^(?:\[[A-Z-]\]\s*)+/)?.[0] ?? '';
    const rest = body.slice(cost.length);
    // Without an Energy cost, only a short "Name: ..." counts; rule text must not become a move.
    const attack = cost ? rest.match(/^([^:\n[\]]+?)(?::[ \t]*|[ \t]+(?=\d))(\d+)?/) : rest.match(/^([A-Z][^:\n[\].]*?):[ \t]*(\d+)?/);
    const name = attack?.[1].trim();
    if (!attack || !name || name.length > 40) return [];
    return [attack[2] ? { name, damage: Number(attack[2]) } : { name }];
  });
}

// Standard keeps these regulation marks and newer from each rotation date.
// Update with each annual rotation (like the format list in tournament-format.types.ts).
const STANDARD_ROTATIONS: Array<[string, string]> = [
  ['2022-07-15', 'D'], ['2023-04-14', 'E'], ['2024-04-05', 'F'], ['2025-04-11', 'G'], ['2026-04-10', 'H'],
];
const FIRST_MARKED_SET = '2020-02-07';
const EXPANDED_START = '2011-03-01';
// Live can release a set a few days before its catalog date.
const RELEASE_GRACE_DAYS = 7;

const day = (value: string) => value.slice(0, 10);
const addDays = (value: string, days: number) => new Date(Date.parse(day(value)) + days * 86_400_000).toISOString().slice(0, 10);

/** Release date and dominant regulation mark per printed set code (e.g. TEF -> H). */
export function indexPrintingSets(cards: Printing[]): PrintingSetIndex {
  const counts = new Map<string, { releaseDate?: string; marks: Map<string, number> }>();
  cards.forEach(({ metadata }) => {
    const code = metadata.setCode?.toUpperCase();
    if (!code) return;
    const entry = counts.get(code) ?? { releaseDate: metadata.setReleaseDate, marks: new Map() };
    entry.releaseDate ??= metadata.setReleaseDate;
    if (metadata.regulationMark) entry.marks.set(metadata.regulationMark, (entry.marks.get(metadata.regulationMark) ?? 0) + 1);
    counts.set(code, entry);
  });
  return new Map(Array.from(counts, ([code, { releaseDate, marks }]) => [code, {
    releaseDate, regulationMark: Array.from(marks).sort((a, b) => b[1] - a[1])[0]?.[0],
  }]));
}

/**
 * Whether a printing was legal for the log: "Standard" by regulation mark on the play date,
 * "Expanded" from Black & White on, and set ranges such as "TEF-DLR" or "SVI-WHT/BLK".
 * Unknown formats only exclude printings released after the game.
 */
export function printingLegality(context: ReplayPrintingContext, sets: PrintingSetIndex) {
  const playedAt = context.playedAt && !Number.isNaN(Date.parse(context.playedAt))
    ? day(new Date(context.playedAt).toISOString()) : day(new Date().toISOString());
  const format = context.format?.trim() || 'Standard';
  let to = addDays(playedAt, RELEASE_GRACE_DAYS);
  let from: string | undefined;
  let fromMark: string | undefined;
  const range = format.match(/^([A-Z0-9]+)-([A-Z0-9]+(?:\/[A-Z0-9]+)*)$/i);
  if (/^standard$/i.test(format)) {
    fromMark = STANDARD_ROTATIONS.filter(([date]) => date <= playedAt).at(-1)?.[1];
    from = fromMark ? FIRST_MARKED_SET : undefined;
  } else if (/^expanded$/i.test(format)) {
    from = EXPANDED_START;
  } else if (range) {
    const start = sets.get(range[1].toUpperCase());
    const ends = range[2].split('/').map((code) => sets.get(code.toUpperCase())?.releaseDate).filter((date): date is string => !!date);
    if (start?.releaseDate && ends.length) {
      from = day(start.releaseDate);
      fromMark = start.regulationMark;
      to = ends.map(day).sort().at(-1)!;
    }
  }
  return (card: Printing) => {
    const release = card.metadata.setReleaseDate ? day(card.metadata.setReleaseDate) : undefined;
    if (!release || release > to) return false;
    const mark = card.metadata.regulationMark;
    if (fromMark && mark) return mark >= fromMark;
    return !from || release >= from;
  };
}

/**
 * Orders same-name printings, best first. Evidence outranks legality, which outranks recency,
 * so a log that names an attack only one printing has always resolves to that printing.
 */
export function rankPrintings<T extends Printing>(cards: T[], evidence?: ReplayCardEvidence, isLegal?: (card: T) => boolean): T[] {
  const used = evidence?.moves ?? [];
  const tiers = (card: T) => {
    let missing = 0;
    let damage = 0;
    used.forEach((move) => {
      const known = card.metadata.moves;
      // Unknown text is weaker evidence than a printing known to have the move.
      if (!known?.length) { missing += 0.5; return; }
      const name = normalizeMoveName(move.name);
      // Some legacy text runs an Ability name into its description ("Ability: Name This Pokemon ...").
      const printed = known.find((candidate) => {
        const printedName = normalizeMoveName(candidate.name);
        return printedName === name || printedName.startsWith(`${name} `);
      });
      if (!printed) missing += 1;
      else if (move.baseDamage !== undefined && printed.damage !== undefined && printed.damage !== move.baseDamage) damage += 1;
    });
    const hp = Number(card.metadata.hp);
    const hpConflict = evidence?.minHp && hp > 0 && hp < evidence.minHp ? 1 : 0;
    return [missing, damage, hpConflict, isLegal && !isLegal(card) ? 1 : 0];
  };
  return cards.map((card) => ({ card, tiers: tiers(card) })).sort((a, b) =>
    a.tiers.map((value, index) => value - b.tiers[index]).find((value) => value !== 0)
    || (b.card.metadata.setReleaseDate ?? '').localeCompare(a.card.metadata.setReleaseDate ?? '')
    || a.card.localId.localeCompare(b.card.localId, undefined, { numeric: true }))
    .map(({ card }) => card);
}
