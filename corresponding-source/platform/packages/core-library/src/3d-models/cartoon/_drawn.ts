import type { CoreItem, ItemBounds } from '../_parts.js';
import { defineDrawnModel } from '../_parts.js';
import { DRAWN_SIZES } from './_drawn-sizes.js';

/** Items of the Simple style modelled and painted in Blender after their drawing, brought in by `world-sdk/tooling/pack-drawn.mjs`. */
const DRAWN: readonly { slug: string; family: string; name: string }[] = [
  { slug: 'simple-small-plane', family: 'aircraft', name: 'Small Plane' },
  { slug: 'simple-passenger-plane', family: 'aircraft', name: 'Passenger Plane' },
  { slug: 'simple-jet', family: 'aircraft', name: 'Jet' },
  { slug: 'simple-biplane', family: 'aircraft', name: 'Biplane' },
  { slug: 'simple-helicopter', family: 'aircraft', name: 'Helicopter' },
  { slug: 'simple-drone', family: 'aircraft', name: 'Drone' },
  { slug: 'simple-glider', family: 'aircraft', name: 'Glider' },
  { slug: 'simple-airship', family: 'aircraft', name: 'Airship' },
  { slug: 'simple-rocket', family: 'aircraft', name: 'Rocket' },
  { slug: 'simple-sailing-boat', family: 'boat', name: 'Sailing Boat' },
  { slug: 'simple-rowing-boat', family: 'boat', name: 'Rowing Boat' },
  { slug: 'simple-fishing-boat', family: 'boat', name: 'Fishing Boat' },
  { slug: 'simple-speedboat', family: 'boat', name: 'Speedboat' },
  { slug: 'simple-ferry', family: 'boat', name: 'Ferry' },
];

export const CARTOON_DRAWN: readonly CoreItem[] = DRAWN.map(({ slug, family, name }) => {
  const size = DRAWN_SIZES[slug]!;
  return defineDrawnModel({
    id: `genvr.core.${family}.${slug}`,
    name,
    look: { model: {
      levels: size.levels.map((level, i) => ({ url: `/models/drawn/${slug}/lod${i}.glb`, ...level })),
      bounds: { min: [...size.min], max: [...size.max] } as ItemBounds,
      solid: size.solid as ItemBounds[],
      painted: true,
      picture: `/models/cartoon/${slug}.webp`,
      source: { name: 'Genvr (own model)', page: 'https://github.com/9mtm/genvr', license: 'Proprietary' },
    } },
  });
});
