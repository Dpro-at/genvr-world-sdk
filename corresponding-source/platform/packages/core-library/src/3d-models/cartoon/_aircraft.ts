import type { CoreItem, GeneratedControlMetadata, GeneratedLimit, ItemBounds } from '../_parts.js';
import { defineGeneratedModel } from '../_parts.js';
import { AIRCRAFT_ITEMS } from './_aircraft-kinds.js';
import { TREE_SIZES } from './_tree-sizes.js';

/** Planes, a drone, an airship and a rocket of the Simple style (`runtime/src/cartoon/aircraft.ts`). */
export const AIRCRAFT_LIMITS = {
  kind: { values: AIRCRAFT_ITEMS.map((item) => item.kind) },
  scale: { min: 0.25, max: 4 },
} satisfies Record<string, GeneratedLimit>;
const CONTROLS = {
  kind: { group: 'appearance', label: 'Kind', help: 'Which aircraft it is.' },
  scale: { group: 'appearance', label: 'Size', help: '1 is the normal size.' },
} satisfies Record<keyof typeof AIRCRAFT_LIMITS, GeneratedControlMetadata>;

export const CARTOON_AIRCRAFT: readonly CoreItem[] = AIRCRAFT_ITEMS.map(({ slug, name, kind }) => {
  const size = TREE_SIZES[slug]!;
  return defineGeneratedModel({
    id: `genvr.core.aircraft.${slug}`,
    name,
    subcategory: 'props-and-decor',
    style: 'blocky',
    triangles: size.triangles,
    look: { generated: {
      generator: 'cartoon.aircraft',
      params: { kind, scale: 1 },
      limits: AIRCRAFT_LIMITS,
      controls: CONTROLS,
      bounds: { min: [...size.min], max: [...size.max] } as ItemBounds,
      picture: `/models/cartoon/${slug}.webp`,
      source: { name: 'Genvr (own procedural code)', page: 'https://github.com/9mtm/genvr', license: 'Proprietary' },
    } },
  });
});
