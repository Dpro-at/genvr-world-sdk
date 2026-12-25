import type { CoreItem, GeneratedControlMetadata, GeneratedLimit, ItemBounds } from '../_parts.js';
import { defineGeneratedModel } from '../_parts.js';
import { TREE_KINDS } from './_tree-kinds.js';
import { TREE_SIZES } from './_tree-sizes.js';

/**
 * Trees of the Simple style: cartoon, anime, low poly, tropical, winter and holiday. One runtime generator draws them
 * all (`runtime/src/cartoon`, own procedural code, no download); an item is a named set of its choices, and each
 * placed copy may change any of them, so a new kind of tree needs no new file.
 */
export const TREE_LIMITS = {
  shape: { values: ['river', 'coastal', 'oak', 'tall', 'birch', 'umbrella', 'willow', 'layers', 'pine', 'cypress', 'palm', 'bare', 'bush'] },
  finish: { values: ['leaves', 'anime', 'low-poly'] },
  fruit: { values: ['none', 'apple', 'mandarin', 'pear', 'lemon', 'dates', 'pomegranate'] },
  leaves: { values: ['green', 'teal', 'pine', 'gold', 'red', 'pink', 'purple', 'white'] },
  snow: { min: 0, max: 1 },
  lights: {},
  height: { min: 0.5, max: 16 },
  width: { min: 0.6, max: 1.6 },
  seed: { min: 0, max: 65535 },
} satisfies Record<string, GeneratedLimit>;
export const TREE_CONTROLS = {
  shape: { group: 'appearance', label: 'Shape', help: 'What grows: a round oak, a tall tree, a white birch, a flat umbrella, a willow, garden layers, a pine, a cypress, a palm, bare branches, a bush, a coastal pine or a river cherry.' },
  finish: { group: 'appearance', label: 'Look', help: 'leaves draws single leaves, anime soft clouds in three tones, low-poly flat planes.' },
  fruit: { group: 'appearance', label: 'Fruit', help: 'Fruit on the branches; dates belong to a palm.' },
  leaves: { group: 'appearance', label: 'Leaves', help: 'Leaf colour.' },
  snow: { group: 'appearance', label: 'Snow', help: 'Snow on what faces up: 0 none, 1 covered.' },
  lights: { group: 'appearance', label: 'Holiday lights', help: 'Coloured lights and a star on top. A palm and bare branches have none.' },
  height: { group: 'appearance', label: 'Height', help: 'From the ground to the top.', unit: 'm' },
  width: { group: 'appearance', label: 'Width', help: 'How wide the crown is; 1 is the usual width of its shape.' },
  seed: { group: 'general', label: 'Variation', help: 'Whole number: each one gives another tree of the same kind.' },
} satisfies Record<keyof typeof TREE_LIMITS, GeneratedControlMetadata>;

export const CARTOON_TREES: readonly CoreItem[] = TREE_KINDS.map(([slug, name, kind]) => {
  const params = { shape: kind.shape, finish: kind.finish ?? 'leaves', fruit: kind.fruit ?? 'none', leaves: kind.leaves ?? 'green', snow: kind.snow ?? 0, lights: kind.lights ?? false, height: kind.height, width: kind.width ?? 1, seed: kind.seed };
  const size = TREE_SIZES[slug]!, bush = kind.shape === 'bush', base = bush ? 0.3 : 0.35;
  return defineGeneratedModel({
    id: `genvr.core.tree.${slug}`,
    name,
    subcategory: 'nature',
    style: 'blocky',
    triangles: size.triangles,
    ...(bush ? { collider: 'none' as const } : {}),
    placement: { soils: ['grass', 'dirt', 'snow', 'mud', 'sand'], rest: { mode: 'upright', sink: 0.08, base: { min: [-base, -base], max: [base, base] } } },
    look: { generated: {
      generator: 'cartoon.tree',
      params,
      limits: TREE_LIMITS,
      controls: TREE_CONTROLS,
      bounds: { min: [...size.min], max: [...size.max] } as ItemBounds,
      ...(size.blocks ? { blocks: { min: [...size.blocks.min], max: [...size.blocks.max] } as ItemBounds } : {}),
      picture: `/models/cartoon/${slug}.webp`,
      source: { name: 'Genvr (own procedural code)', page: 'https://github.com/9mtm/genvr', license: 'Proprietary' },
    } },
  });
});
