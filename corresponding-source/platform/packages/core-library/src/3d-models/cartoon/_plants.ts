import type { CoreItem, GeneratedControlMetadata, GeneratedLimit, ItemBounds } from '../_parts.js';
import { defineGeneratedModel } from '../_parts.js';
import { PLANT_ITEMS } from './_plant-kinds.js';
import { TREE_SIZES } from './_tree-sizes.js';

/**
 * Ground plants of the Simple style: grass, crops, flowers and other low plants, drawn by one runtime generator
 * (`runtime/src/cartoon/plants.ts`). An item is one plant or a square patch of them, so a field needs few items.
 */
export const PLANT_LIMITS = {
  kind: { values: ['grass', 'tall-grass', 'lawn', 'wheat', 'corn', 'reeds', 'fern', 'clover', 'daisy', 'poppy', 'tulip', 'sunflower', 'lavender', 'bamboo', 'cactus', 'mushroom', 'pumpkin', 'lily-pad'] },
  color: { values: ['green', 'teal', 'gold', 'orange', 'red', 'pink', 'purple', 'blue', 'white'] },
  height: { min: 0.05, max: 8 },
  spread: { min: 0, max: 4 },
  density: { min: 0.2, max: 2 },
  seed: { min: 0, max: 65535 },
} satisfies Record<string, GeneratedLimit>;
const CONTROLS = {
  kind: { group: 'appearance', label: 'Plant', help: 'What grows here.' },
  color: { group: 'appearance', label: 'Colour', help: 'Colour of the blades, or of the flowers and fruit of a plant that has them.' },
  height: { group: 'appearance', label: 'Height', help: 'From the ground to the top.', unit: 'm' },
  spread: { group: 'appearance', label: 'Patch size', help: 'Side of the square the plants fill; 0 is a single plant.', unit: 'm' },
  density: { group: 'appearance', label: 'Thickness', help: 'How close the plants stand; 1 is usual.' },
  seed: { group: 'general', label: 'Variation', help: 'Whole number: each one gives another plant or patch of the same kind.' },
} satisfies Record<keyof typeof PLANT_LIMITS, GeneratedControlMetadata>;

export const CARTOON_PLANTS: readonly CoreItem[] = PLANT_ITEMS.map(([slug, name, kind]) => {
  const size = TREE_SIZES[slug]!, base = Math.max(0.12, (kind.spread ?? 0) / 2), lily = kind.kind === 'lily-pad';
  return defineGeneratedModel({
    id: `genvr.core.plant.${slug}`,
    name,
    subcategory: 'nature',
    style: 'blocky',
    triangles: size.triangles,
    ...(size.blocks ? {} : { collider: 'none' as const }),
    // Lily pads float; a patch follows the slope of its ground, a single plant stands upright.
    placement: lily ? { stands: ['water'], soils: undefined, rest: { mode: 'float' } } : {
      stands: ['ground', 'built'], soils: ['grass', 'dirt', 'snow', 'mud', 'sand'], maxTilt: 35,
      rest: { mode: kind.spread ? 'tilt' : 'upright', sink: 0.05, base: { min: [-base, -base], max: [base, base] } },
    },
    look: { generated: {
      generator: 'cartoon.plant',
      params: { kind: kind.kind, color: kind.color, height: kind.height, spread: kind.spread ?? 0, density: kind.density ?? 1, seed: kind.seed },
      limits: PLANT_LIMITS,
      controls: CONTROLS,
      bounds: { min: [...size.min], max: [...size.max] } as ItemBounds,
      ...(size.blocks ? { blocks: { min: [...size.blocks.min], max: [...size.blocks.max] } as ItemBounds } : {}),
      picture: `/models/cartoon/${slug}.webp`,
      source: { name: 'Genvr (own procedural code)', page: 'https://github.com/9mtm/genvr', license: 'Proprietary' },
    } },
  });
});
