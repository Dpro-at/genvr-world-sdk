import { z } from 'zod';

/**
 * Hair, brows and beard as cards (board A22, Hair tab): each style is made by our own generator on the head of any
 * body with a modelled head, so it fits that head and follows it in every move. "own" keeps what the body came with;
 * "none" takes it away (a painted beard or brow on a body's own picture stays). Colour is the recipe's hair colour,
 * lighter towards the tips by `tips`.
 */

export const HAIR_CARD_STYLES = ['short', 'crew', 'fade', 'side-part', 'quiff', 'bob', 'long', 'wavy', 'curly', 'coily', 'braids'] as const;
export type HairCardStyle = (typeof HAIR_CARD_STYLES)[number];
export const BROW_CARD_STYLES = ['soft', 'straight', 'arched', 'thick'] as const;
export type BrowCardStyle = (typeof BROW_CARD_STYLES)[number];
export const BEARD_CARD_STYLES = ['stubble', 'short', 'full', 'moustache', 'goatee'] as const;
export type BeardCardStyle = (typeof BEARD_CARD_STYLES)[number];

/**
 * "from_own" (board A52, HAIR-FROM-MESH-01): our cards grown in the shape of the body's own hair. The program reads
 * where the body's hair reaches round the head (how far down, how thick, which way it falls), hides that solid
 * piece, closes the scalp under it and grows cards along the same shape; length, volume, curl and tips still work.
 */
export const HAIR_STYLE_LABEL: Record<HairCardStyle | 'own' | 'none' | 'from_own', string> = {
  own: 'Its own', none: 'No hair', from_own: 'Made ours', short: 'Short', crew: 'Crew', fade: 'Fade', 'side-part': 'Side part', quiff: 'Quiff',
  bob: 'Bob', long: 'Long', wavy: 'Wavy', curly: 'Curly', coily: 'Coily', braids: 'Braids',
};
export const BROW_STYLE_LABEL: Record<BrowCardStyle | 'own' | 'none', string> = {
  own: 'As made', none: 'None', soft: 'Soft', straight: 'Straight', arched: 'Arched', thick: 'Thick',
};
export const BEARD_STYLE_LABEL: Record<BeardCardStyle | 'own' | 'none', string> = {
  own: 'As made', none: 'None', stubble: 'Stubble', short: 'Short', full: 'Full', moustache: 'Moustache', goatee: 'Goatee',
};

/**
 * How each hair style grows: card length in head heights, how far it lifts off the scalp, its own curl, how much
 * it falls (0 lies on the head, 1 hangs), how much of the scalp it covers (sides cut short for a fade), and where
 * it parts (u in half eye widths; null: no part, combed back).
 */
export interface HairStyleShape {
  length: number;
  lift: number;
  curl: number;
  fall: number;
  sides: number;
  part: number | null;
  /** Front hair rises (quiff) 0..1. */
  rise: number;
  /** Cards drawn as twisted cords (braids). */
  cords: boolean;
  /** Cards per head (density). */
  cards: number;
}

export const HAIR_STYLE_SHAPES: Record<HairCardStyle, HairStyleShape> = {
  short: { length: 0.16, lift: 0.012, curl: 0, fall: 0.15, sides: 0.8, part: null, rise: 0, cords: false, cards: 900 },
  crew: { length: 0.09, lift: 0.008, curl: 0, fall: 0.1, sides: 0.6, part: null, rise: 0.2, cords: false, cards: 1100 },
  fade: { length: 0.12, lift: 0.01, curl: 0, fall: 0.1, sides: 0.15, part: null, rise: 0.15, cords: false, cards: 900 },
  'side-part': { length: 0.22, lift: 0.014, curl: 0, fall: 0.2, sides: 0.75, part: 0.7, rise: 0, cords: false, cards: 950 },
  quiff: { length: 0.24, lift: 0.02, curl: 0, fall: 0.1, sides: 0.5, part: null, rise: 1, cords: false, cards: 950 },
  bob: { length: 0.55, lift: 0.016, curl: 0.05, fall: 0.85, sides: 1, part: 0, rise: 0, cords: false, cards: 1000 },
  long: { length: 1.05, lift: 0.016, curl: 0, fall: 1, sides: 1, part: 0, rise: 0, cords: false, cards: 1000 },
  wavy: { length: 0.8, lift: 0.022, curl: 0.35, fall: 0.95, sides: 1, part: 0.4, rise: 0, cords: false, cards: 1000 },
  curly: { length: 0.42, lift: 0.04, curl: 0.75, fall: 0.45, sides: 1, part: null, rise: 0, cords: false, cards: 1100 },
  coily: { length: 0.26, lift: 0.07, curl: 1, fall: 0.15, sides: 1, part: null, rise: 0.3, cords: false, cards: 1300 },
  braids: { length: 0.95, lift: 0.012, curl: 0, fall: 1, sides: 1, part: 0, rise: 0, cords: true, cards: 90 },
};

export const HairDo = z
  .object({
    style: z.union([z.enum(HAIR_CARD_STYLES), z.literal('own'), z.literal('none'), z.literal('from_own')]).default('own'),
    /** Length as a share of the style's own, 0.3..1.6. */
    length: z.number().min(0.3).max(1.6).default(1),
    /** More body off the scalp, 0..1. */
    volume: z.number().min(0).max(1).default(0),
    /** Extra curl, 0..1. */
    curl: z.number().min(0).max(1).default(0),
    /** Lighter tips, 0..1. */
    tips: z.number().min(0).max(1).default(0),
    brows: z.union([z.enum(BROW_CARD_STYLES), z.literal('own'), z.literal('none')]).default('own'),
    beard: z.union([z.enum(BEARD_CARD_STYLES), z.literal('own'), z.literal('none')]).default('own'),
  })
  .strict();
export type HairDo = z.infer<typeof HairDo>;

export const DEFAULT_HAIR_DO: HairDo = HairDo.parse({});

/** True when the body's own hair, brows and beard are shown unchanged. */
export const hairDoIsPlain = (hair: HairDo) => hair.style === 'own' && hair.brows === 'own' && hair.beard === 'own';

/** The tip colour: the hair colour lightened towards a warm blond by `tips`. */
export function hairTipColor(color: string, tips: number): string {
  const n = parseInt(color.slice(1), 16);
  const target = [0xd8, 0xb8, 0x8a];
  const mix = (c: number, t: number) => Math.round(c + (t - c) * Math.min(1, Math.max(0, tips)) * 0.75);
  return `#${[mix((n >> 16) & 255, target[0]!), mix((n >> 8) & 255, target[1]!), mix(n & 255, target[2]!)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** Natural hair colours (Hair tab); any other colour can be picked too. */
export const HAIR_COLOURS: ReadonlyArray<{ id: string; label: string; color: string }> = [
  { id: 'black', label: 'Black', color: '#1c1714' },
  { id: 'dark-brown', label: 'Dark brown', color: '#3b2a20' },
  { id: 'brown', label: 'Brown', color: '#6a4a32' },
  { id: 'light-brown', label: 'Light brown', color: '#8f6a48' },
  { id: 'auburn', label: 'Auburn', color: '#7a3a22' },
  { id: 'red', label: 'Red', color: '#a5482a' },
  { id: 'dark-blonde', label: 'Dark blonde', color: '#a7834f' },
  { id: 'blonde', label: 'Blonde', color: '#d2b07a' },
  { id: 'platinum', label: 'Platinum', color: '#e6dcc8' },
  { id: 'grey', label: 'Grey', color: '#9a948c' },
];
