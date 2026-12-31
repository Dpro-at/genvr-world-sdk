import { box, defineModel, PART } from '../_parts.js';

/** The twelve edges of a box, one meter: marks where something will stand before it is built. */
const THIN = 0.02, INSIDE = 1 - 2 * THIN, sides = [-0.5 + THIN / 2, 0.5 - THIN / 2], levels = [THIN / 2, 1 - THIN / 2];
export default defineModel({
  id: 'genvr.core.part.outline',
  name: 'Outline',
  subcategory: 'parts',
  resizable: true,
  // The posts take the corners; the other edges end at them, so no two faces share a place.
  parts: sides.flatMap((a) => [
    ...sides.map((b) => box([THIN, 1, THIN], [a, 0.5, b], PART)),
    ...levels.flatMap((y) => [box([INSIDE, THIN, THIN], [0, y, a], PART), box([THIN, THIN, INSIDE], [a, y, 0], PART)]),
  ]),
});
