import { z } from 'zod';

/**
 * Clothes (board A23, Clothes tab): one garment per slot, made by our own code from the body it is worn on (it takes
 * the body's shape and its skin weights, so it fits every body and follows every move); the skin under a garment
 * is hidden. Each garment has a style, a colour, a fit and a length.
 */

export const OUTFIT_SLOTS = ['top', 'bottom', 'shoes', 'outer', 'hat', 'glasses'] as const;
export type OutfitSlot = (typeof OUTFIT_SLOTS)[number];

export const GARMENT_STYLES = {
  top: ['tee', 'long-sleeve', 'hoodie', 'shirt', 'tank'],
  bottom: ['trousers', 'shorts', 'skirt'],
  shoes: ['sneakers', 'boots'],
  outer: ['jacket', 'coat', 'thobe'],
  hat: ['cap', 'beanie'],
  glasses: ['round', 'square', 'sunglasses'],
} as const satisfies Record<OutfitSlot, readonly string[]>;
export type GarmentStyle<S extends OutfitSlot = OutfitSlot> = (typeof GARMENT_STYLES)[S][number];

export const SLOT_LABEL: Record<OutfitSlot, string> = { top: 'Top', bottom: 'Bottom', shoes: 'Shoes', outer: 'Outer', hat: 'Hat', glasses: 'Glasses' };
export const GARMENT_LABEL: Record<string, string> = {
  tee: 'T-shirt', 'long-sleeve': 'Long sleeve', hoodie: 'Hoodie', shirt: 'Shirt', tank: 'Tank top',
  trousers: 'Trousers', shorts: 'Shorts', skirt: 'Skirt',
  sneakers: 'Sneakers', boots: 'Boots',
  jacket: 'Jacket', coat: 'Coat', thobe: 'Thobe',
  cap: 'Cap', beanie: 'Beanie',
  round: 'Round', square: 'Square', sunglasses: 'Sunglasses',
};

export const GARMENT_FITS = ['tight', 'regular', 'loose'] as const;
export type GarmentFit = (typeof GARMENT_FITS)[number];

const Hex = z.string().regex(/^#[0-9a-f]{6}$/i);

export const Garment = z
  .object({
    style: z.string().min(1).max(20),
    color: Hex,
    fit: z.enum(GARMENT_FITS).default('regular'),
    /** Sleeve, leg or hem length as a share of the style's own, 0.6..1.3. */
    length: z.number().min(0.6).max(1.3).default(1),
    /** Shown or hidden (the eye in the Wearing list); a hidden garment stays in the outfit. */
    hidden: z.boolean().default(false),
  })
  .strict();
export type Garment = z.infer<typeof Garment>;

export const Outfit = z
  .object({
    top: Garment.optional(),
    bottom: Garment.optional(),
    shoes: Garment.optional(),
    outer: Garment.optional(),
    hat: Garment.optional(),
    glasses: Garment.optional(),
  })
  .strict()
  .superRefine((outfit, ctx) => {
    for (const slot of OUTFIT_SLOTS) {
      const garment = outfit[slot];
      if (garment && !(GARMENT_STYLES[slot] as readonly string[]).includes(garment.style))
        ctx.addIssue({ code: 'custom', path: [slot, 'style'], message: `${slot} style is one of ${GARMENT_STYLES[slot].join(', ')}` });
    }
  });
export type Outfit = z.infer<typeof Outfit>;

/** The colour a new garment of a slot starts with. */
export const GARMENT_DEFAULT_COLOR: Record<OutfitSlot, string> = {
  top: '#e8e4dc', bottom: '#2f3b52', shoes: '#f2f2f2', outer: '#3a3f47', hat: '#2b2b2b', glasses: '#1d1d1d',
};

/** Fabric colours offered per slot; any other colour can be picked too. */
export const GARMENT_COLOURS: readonly string[] = ['#f4f1ea', '#e8e4dc', '#1f1f22', '#3a3f47', '#2f3b52', '#5c7fa3', '#6b7d4f', '#8a3b34', '#c9a66b', '#7b5a44', '#d8c3a5', '#b9b9b9'];

/** Ready outfits (one click). */
export const READY_OUTFITS: Record<'casual' | 'office' | 'sport' | 'thobe', { label: string; outfit: Outfit }> = {
  casual: {
    label: 'Casual',
    outfit: {
      top: { style: 'hoodie', color: '#5c7fa3', fit: 'regular', length: 1, hidden: false },
      bottom: { style: 'trousers', color: '#2f3b52', fit: 'regular', length: 1, hidden: false },
      shoes: { style: 'sneakers', color: '#f4f1ea', fit: 'regular', length: 1, hidden: false },
    },
  },
  office: {
    label: 'Office',
    outfit: {
      top: { style: 'shirt', color: '#f4f1ea', fit: 'regular', length: 1, hidden: false },
      bottom: { style: 'trousers', color: '#3a3f47', fit: 'regular', length: 1, hidden: false },
      shoes: { style: 'boots', color: '#3b2a20', fit: 'tight', length: 0.7, hidden: false },
      outer: { style: 'jacket', color: '#3a3f47', fit: 'regular', length: 1, hidden: false },
    },
  },
  sport: {
    label: 'Sport',
    outfit: {
      top: { style: 'tee', color: '#8a3b34', fit: 'regular', length: 1, hidden: false },
      bottom: { style: 'shorts', color: '#1f1f22', fit: 'regular', length: 1, hidden: false },
      shoes: { style: 'sneakers', color: '#f4f1ea', fit: 'regular', length: 1, hidden: false },
      hat: { style: 'cap', color: '#1f1f22', fit: 'regular', length: 1, hidden: false },
    },
  },
  thobe: {
    label: 'Thobe',
    outfit: {
      outer: { style: 'thobe', color: '#f4f1ea', fit: 'regular', length: 1, hidden: false },
      shoes: { style: 'sneakers', color: '#7b5a44', fit: 'regular', length: 1, hidden: false },
    },
  },
};
export type ReadyOutfit = keyof typeof READY_OUTFITS;

/** The garments shown (not hidden), by slot. */
export const wornGarments = (outfit: Outfit): Array<[OutfitSlot, Garment]> =>
  OUTFIT_SLOTS.flatMap((slot) => (outfit[slot] && !outfit[slot]!.hidden ? [[slot, outfit[slot]!] as [OutfitSlot, Garment]] : []));
