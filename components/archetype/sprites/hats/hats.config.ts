export type HatType = 'santa' | 'top' | 'beanie';

interface HatPlacement {
  /** Pixel offsets from the top-left of the sprite. */
  offsetX: number;
  offsetY: number;
  scale: number;
}

export interface HatOverlay extends HatPlacement {
  src: string;
  disabled?: boolean;
  perPokemon: Record<string, Partial<HatPlacement>>;
}

// All hats use the same square canvas, brim position, and lean as Santa.
const sharedPlacement = {
  offsetX: 5,
  offsetY: -12,
  scale: 0.85,
  perPokemon: {
    // These offsets and scales apply to every hat for this sprite.
    slowking: { offsetX: 9, offsetY: -4, scale: 0.65 },
    dragapult: { offsetX: 6, offsetY: -7, scale: 0.73 },
    lucario: { offsetX: 7, offsetY: -8, scale: 0.76 },
    'excadrill-mega': { offsetX: 17, offsetY: -4, scale: 0.55 },
    blaziken: { offsetX: 5, offsetY: -9, scale: 0.64 },
    'kangaskhan-mega': { offsetX: 8, offsetY: -8, scale: 0.67 },
    hydrapple: { offsetX: 1, offsetY: -4, scale: 0.5 },
    meganium: { offsetX: 6, offsetY: -7, scale: 0.57 },
    'rayquaza-mega': { offsetX: 1, offsetY: 1, scale: 0.52 },
    honchkrow: { offsetX: 1, offsetY: -9, scale: 0.85 },
    'sharpedo-mega': { offsetX: 7, offsetY: -1, scale: 0.83 },
    toxtricity: { offsetX: 6, offsetY: -7, scale: 0.75 },
    garchomp: { offsetX: -1, offsetY: -10, scale: 0.76 },
    mewtwo: { offsetX: 6, offsetY: -8, scale: 0.62 },
    gardevoir: { offsetX: 5, offsetY: -12, scale: 0.9 },
    charizard: { offsetX: -4, offsetY: -7, scale: 0.85 },
    pidgeot: { offsetX: -2, offsetY: -8, scale: 0.75 },
    ceruledge: { offsetX: 8, offsetY: -6, scale: 0.75 },
    cramorant: { offsetX: 9, offsetY: -16, scale: 0.75 },
    'zacian-crowned': { offsetX: 3, offsetY: 2, scale: 0.7 },
    jellicent: { offsetX: 11, offsetY: -8, scale: 0.7 },
    'absol-mega': { offsetX: 1, offsetY: 1, scale: 0.6 },
    dusknoir: { offsetX: 13, offsetY: -1, scale: 0.5 },
    'lopunny-mega': { offsetX: 7, offsetY: -12, scale: 0.7 },
    noctowl: { offsetX: 7, offsetY: -6, scale: 0.7 },
    alakazam: { offsetX: 9, offsetY: -5, scale: 0.7 },
    dudunsparce: { offsetX: 5, offsetY: 4, scale: 0.7 },
    zoroark: { offsetX: 4, offsetY: -1, scale: 0.6 },
    joltik: { offsetX: 10, offsetY: 3, scale: 0.5 },
    flareon: { offsetX: 1, offsetY: 2, scale: 0.7 },
    'venusaur-mega': { offsetX: 1, offsetY: 8, scale: 0.7 },
    talonflame: { offsetX: 1, offsetY: -1, scale: 0.58 },
    arboliva: { offsetX: 12, offsetY: -4, scale: 0.6 },
    yanmega: { offsetX: 24, offsetY: -5, scale: 0.4 },
    'lucario-mega': { offsetX: 14, offsetY: -6, scale: 0.55 },
    crustle: { offsetX: 17, offsetY: -9, scale: 0.64 },
  },
} satisfies Omit<HatOverlay, 'src'>;

export const hatOverlays: Record<HatType, HatOverlay> = {
  santa: { ...sharedPlacement, src: '/hats/santa.png' },
  top: { ...sharedPlacement, src: '/hats/top-hat.png', disabled: true },
  beanie: { ...sharedPlacement, src: '/hats/beanie-hat.png', disabled: true },
};
