import { z } from 'zod';

/**
 * Skin, eyes, lips and simple makeup of a character (board A21, Face › Skin). The skin tone is one of ten steps from
 * very light to very deep in three undertones (or any colour); eye colour is one of a few natural colours (or any
 * colour); lips, blush and eye shadow each take a colour and an amount. "As made" keeps the body's own texture.
 */

const Hex = z.string().regex(/^#[0-9a-f]{6}$/i);

export const SKIN_UNDERTONES = ['warm', 'neutral', 'cool'] as const;
export type SkinUndertone = (typeof SKIN_UNDERTONES)[number];
export const SKIN_TONE_STEPS = 10;

/** Neutral tones from very light (step 1) to very deep (step 10). */
const NEUTRAL_TONES = [
  '#f7e3d5', '#eecbb3', '#e2b595', '#d39f7a', '#c08962', '#a9724e', '#8f5c3e', '#744832', '#583626', '#3d251a',
];

const toHsl = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
};

const fromHsl = (h: number, s: number, l: number): string => {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return `#${[f(0), f(8), f(4)].map((x) => Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16).padStart(2, '0')).join('')}`;
};

/** The skin tone of a step (1..10) and undertone: warm leans golden, cool leans rosy. */
export function skinToneColor(step: number, undertone: SkinUndertone = 'neutral'): string {
  const base = NEUTRAL_TONES[Math.max(0, Math.min(SKIN_TONE_STEPS - 1, Math.round(step) - 1))]!;
  if (undertone === 'neutral') return base;
  const [h, s, l] = toHsl(base);
  return undertone === 'warm' ? fromHsl(h + 7, Math.min(1, s * 1.12), l) : fromHsl(h - 9, s * 0.9, l);
}

/** Every tone of the grid, as {step, undertone, color}. */
export const SKIN_TONES = SKIN_UNDERTONES.flatMap((undertone) =>
  Array.from({ length: SKIN_TONE_STEPS }, (_, i) => ({ step: i + 1, undertone, color: skinToneColor(i + 1, undertone) })),
);

/** The grid tone of a colour, or null when it is another colour. */
export function skinToneOf(color: string): { step: number; undertone: SkinUndertone } | null {
  const found = SKIN_TONES.find((tone) => tone.color === color.toLowerCase());
  return found ? { step: found.step, undertone: found.undertone } : null;
}

/** Natural eye colours (iris). */
export const EYE_COLOURS = [
  { id: 'dark-brown', label: 'Dark brown', color: '#3b2416' },
  { id: 'brown', label: 'Brown', color: '#6b4226' },
  { id: 'hazel', label: 'Hazel', color: '#8a6a32' },
  { id: 'amber', label: 'Amber', color: '#b07a2a' },
  { id: 'green', label: 'Green', color: '#4f7a3e' },
  { id: 'grey', label: 'Grey', color: '#7d8a92' },
  { id: 'blue', label: 'Blue', color: '#3f6ea8' },
  { id: 'light-blue', label: 'Light blue', color: '#7fa8d2' },
] as const;

export const SKIN_FINISHES = ['as-made', 'matte', 'natural', 'dewy'] as const;
export type SkinFinish = (typeof SKIN_FINISHES)[number];
export const SKIN_FINISH_LABEL: Record<SkinFinish, string> = { 'as-made': 'As made', matte: 'Matte', natural: 'Natural', dewy: 'Dewy' };

export const MAKEUP_PARTS = ['lips', 'blush', 'eyes'] as const;
export type MakeupPart = (typeof MAKEUP_PARTS)[number];
export const MAKEUP_LABEL: Record<MakeupPart, string> = { lips: 'Lips', blush: 'Blush', eyes: 'Eye shadow' };

/** Ready colours per makeup part. */
export const MAKEUP_COLOURS: Record<MakeupPart, string[]> = {
  lips: ['#b4555a', '#c96f6a', '#9c3b47', '#7a2f3a', '#d48a7f', '#8a4a3c'],
  blush: ['#e48a86', '#d9776a', '#c9606a', '#e0a07e', '#b85a50', '#a8505e'],
  eyes: ['#7a5a48', '#5a4a5e', '#8a6a52', '#4a4a4a', '#6a7a5a', '#a07a6a'],
};

export const MakeupLayer = z
  .object({
    color: Hex,
    /** 0 none .. 1 full. */
    amount: z.number().min(0).max(1).default(0.6),
  })
  .strict();
export type MakeupLayer = z.infer<typeof MakeupLayer>;

export const CharacterMakeup = z
  .object({
    /** How shiny the skin is; "as-made" keeps the body's own. */
    finish: z.enum(SKIN_FINISHES).default('as-made'),
    lips: MakeupLayer.optional(),
    blush: MakeupLayer.optional(),
    eyes: MakeupLayer.optional(),
  })
  .strict();
export type CharacterMakeup = z.infer<typeof CharacterMakeup>;

/** Roughness multiplier of a finish on the skin (1 keeps the body's own). */
export const SKIN_FINISH_ROUGHNESS: Record<SkinFinish, number> = { 'as-made': 1, matte: 1.35, natural: 0.85, dewy: 0.55 };
