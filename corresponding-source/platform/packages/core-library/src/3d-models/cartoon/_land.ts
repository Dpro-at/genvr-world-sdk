import type { CoreItem, GeneratedControlMetadata, GeneratedLimit, ItemBounds } from '../_parts.js';
import { defineGeneratedModel } from '../_parts.js';
import { LAND_KINDS } from './_land-kinds.js';
import { TREE_SIZES } from './_tree-sizes.js';

/** Big land of the Simple style (`runtime/src/cartoon/mountain.ts`). People walk on its real surface. */
export const MOUNTAIN_LIMITS = {
  height: { min: 20, max: 120 },
  snow: { min: 0, max: 1 },
  trees: { min: 0, max: 1.5 },
  path: {},
  seed: { min: 0, max: 65535 },
} satisfies Record<string, GeneratedLimit>;
const CONTROLS = {
  height: { group: 'appearance', label: 'Height', help: 'From the ground to the top. The path is widest and easiest at 60 m and more.', unit: 'm' },
  snow: { group: 'appearance', label: 'Snow', help: '0 none, 1 down to the foot.' },
  trees: { group: 'appearance', label: 'Trees', help: 'How many pines stand around it; 0 is none.' },
  path: { group: 'appearance', label: 'Path', help: 'A way people can walk from the meadow almost to the top.' },
  seed: { group: 'general', label: 'Variation', help: 'Whole number: each one gives another mountain.' },
} satisfies Record<keyof typeof MOUNTAIN_LIMITS, GeneratedControlMetadata>;

export const CARTOON_LAND: readonly CoreItem[] = LAND_KINDS.map(([slug, name, params]) => {
  const size = TREE_SIZES[slug]!;
  return defineGeneratedModel({
    id: `genvr.core.land.${slug}`,
    name,
    subcategory: 'nature',
    style: 'blocky',
    triangles: size.triangles,
    placement: { soils: ['grass', 'dirt', 'snow', 'mud', 'sand'], rest: { mode: 'upright', sink: 0.1 } },
    look: { generated: {
      generator: 'cartoon.mountain',
      params,
      limits: MOUNTAIN_LIMITS,
      controls: CONTROLS,
      bounds: { min: [...size.min], max: [...size.max] } as ItemBounds,
      picture: `/models/cartoon/${slug}.webp`,
      source: { name: 'Genvr (own procedural code)', page: 'https://github.com/9mtm/genvr', license: 'Proprietary' },
    } },
  });
});
