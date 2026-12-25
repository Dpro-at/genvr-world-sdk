/** How much of a character a portrait shows. */
export type PortraitFraming = 'full' | 'bust' | 'face';

/**
 * The lowest point that belongs to the head (its jaw), as a part of the height. When no part follows the head joint
 * alone (a creature made of one piece) it is a little under that joint (`jointY`); null when neither is known.
 */
export function headBase(positions: ArrayLike<number>, skinIndex: ArrayLike<number>, skinWeight: ArrayLike<number>, head: number, height: number, jointY?: number): number | null {
  if (head < 0 || !(height > 0)) return null;
  let low = Infinity, bottom = Infinity;
  for (let v = 0, n = positions.length / 3; v < n; v++) {
    const y = positions[v * 3 + 1]!;
    if (y < bottom) bottom = y;
    let own = 0, all = 0;
    for (let k = v * 4; k < v * 4 + 4; k++) { all += skinWeight[k]!; if (skinIndex[k] === head) own += skinWeight[k]!; }
    if (own > all * 0.6 && y < low) low = y;
  }
  const part = low < Infinity ? (low - bottom) / height : jointY === undefined ? NaN : (jointY - bottom) / height - 0.15;
  return part > 0.2 && part < 0.95 ? part : null;
}

/**
 * The slice of the height a portrait shows and its middle, both as parts of the height. People keep the known
 * numbers; a character with a big head (its jaw well below a person's) gets a slice that holds the whole head.
 */
export function portraitSlice(framing: PortraitFraming, jaw: number | null): { fraction: number; center: number } {
  if (framing === 'full') return { fraction: 1.12, center: 0.52 };
  if (jaw === null || jaw >= 0.8) return framing === 'bust' ? { fraction: 0.6, center: 0.74 } : { fraction: 0.27, center: 0.91 };
  const top = 1.045, bottom = framing === 'bust' ? jaw * 0.5 : jaw - 0.03;
  return { fraction: top - bottom, center: (top + bottom) / 2 };
}
