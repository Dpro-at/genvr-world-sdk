import { describe, expect, it } from 'vitest';
import { headBase, portraitSlice } from '../src/character/portrait-framing.js';

describe('portrait framing', () => {
  // Feet, belly, jaw and crown; the last two follow joint 2.
  const positions = [0, 0, 0, 0, 0.8, 0, 0, 1, 0, 0, 1.7, 0];
  const index = [0, 0, 0, 0, 1, 0, 0, 0, 2, 1, 0, 0, 2, 0, 0, 0];
  const weight = [1, 0, 0, 0, 1, 0, 0, 0, 0.8, 0.2, 0, 0, 1, 0, 0, 0];
  it('finds the jaw from what follows the head joint', () => {
    expect(headBase(positions, index, weight, 2, 1.7)).toBeCloseTo(1 / 1.7, 5);
    expect(headBase(positions, index, weight, 5, 1.7)).toBeNull();
    expect(headBase(positions, index, weight, -1, 1.7)).toBeNull();
    // A creature of one piece: a little under the head joint.
    expect(headBase(positions, index, weight, 5, 1.7, 1.02)).toBeCloseTo(0.45, 5);
  });
  it('keeps the known portraits for people', () => {
    expect(portraitSlice('face', 0.87)).toEqual({ fraction: 0.27, center: 0.91 });
    expect(portraitSlice('bust', null)).toEqual({ fraction: 0.6, center: 0.74 });
    expect(portraitSlice('full', 0.5)).toEqual({ fraction: 1.12, center: 0.52 });
  });
  it('holds the whole head of a big-headed character', () => {
    const face = portraitSlice('face', 0.58);
    expect(face.center - face.fraction / 2).toBeLessThan(0.58);
    expect(face.center + face.fraction / 2).toBeGreaterThan(1);
    expect(portraitSlice('bust', 0.58).fraction).toBeGreaterThan(face.fraction);
  });
});
