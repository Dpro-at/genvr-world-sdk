import type { CoreItem, GeneratedControlMetadata, GeneratedLimit, ItemBounds } from '../_parts.js';
import { defineGeneratedModel } from '../_parts.js';
import { GROUND_ITEMS } from './_ground-kinds.js';
import { TREE_SIZES } from './_tree-sizes.js';

/** Stones, fences and dirt lanes of the Simple style (`runtime/src/cartoon/ground.ts`): one table instead of a file each. */
export const GROUND_LIMITS = {
  kind: { values: ['gravel', 'pebbles', 'flat-stone', 'split-rock', 'moss-boulder', 'stone-edging', 'stone-wall', 'timber-fence', 'branch', 'daisies', 'lane', 'winding-lane', 'left-bend', 'right-bend', 't-junction', 'crossroads'] },
  fence: { values: ['none', 'left', 'right', 'both'] },
  width: { min: 1.6, max: 3.2 },
  scale: { min: 0.5, max: 3 },
  seed: { min: 0, max: 65535 },
} satisfies Record<string, GeneratedLimit>;
const CONTROLS = {
  kind: { group: 'appearance', label: 'Kind', help: 'What lies or stands here.' },
  fence: { group: 'appearance', label: 'Fence', help: 'For lanes: a timber fence on the left, the right or both sides.' },
  width: { group: 'appearance', label: 'Lane width', help: 'For lanes: the dirt between the stones.', unit: 'm' },
  scale: { group: 'appearance', label: 'Size', help: '1 is the normal size.' },
  seed: { group: 'general', label: 'Variation', help: 'Whole number: each one gives other stones and grass.' },
} satisfies Record<keyof typeof GROUND_LIMITS, GeneratedControlMetadata>;

export const CARTOON_GROUND: readonly CoreItem[] = GROUND_ITEMS.map(({ slug, name, kind, fence, solid }) => {
  const size = TREE_SIZES[slug]!;
  return defineGeneratedModel({
    id: `genvr.core.ground.${slug}`,
    name,
    subcategory: 'nature',
    style: 'blocky',
    triangles: size.triangles,
    ...(solid ? {} : { collider: 'none' as const }),
    placement: { soils: ['grass', 'dirt', 'snow', 'mud', 'sand'], rest: { mode: 'upright', sink: 0 } },
    look: { generated: {
      generator: 'cartoon.ground',
      params: { kind, fence, width: 2.2, scale: 1, seed: 1 },
      limits: GROUND_LIMITS,
      controls: CONTROLS,
      bounds: { min: [...size.min], max: [...size.max] } as ItemBounds,
      ...(size.blocks ? { blocks: { min: [...size.blocks.min], max: [...size.blocks.max] } as ItemBounds } : {}),
      picture: `/models/cartoon/${slug}.webp`,
      source: { name: 'Genvr (own procedural code)', page: 'https://github.com/9mtm/genvr', license: 'Proprietary' },
    } },
  });
});
