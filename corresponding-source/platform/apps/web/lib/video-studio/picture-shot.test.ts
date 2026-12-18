import { expect, it } from 'vitest';
import { pictureView } from './picture-shot';

it('moves the camera over a picture smoothly, from start to end', () => {
  expect(pictureView('in', 0)).toEqual({ scale: 1, x: 0 });
  expect(pictureView('in', 1).scale).toBeCloseTo(1.12);
  expect(pictureView('out', 0).scale).toBeCloseTo(1.12);
  expect(pictureView('out', 1).scale).toBeCloseTo(1);
  // Sideways moves stay zoomed so the frame never shows an edge: at most half the extra width each way.
  expect(pictureView('left', 0).x).toBeCloseTo(-0.06);
  expect(pictureView('left', 1).x).toBeCloseTo(0.06);
  expect(pictureView('right', 0.5).x).toBeCloseTo(0);
  expect(pictureView('still', 0.7)).toEqual({ scale: 1, x: 0 });
  // Slow in, slow out: the first tenth moves far less than a tenth of the way; times outside 0–1 are held.
  expect(pictureView('in', 0.1).scale - 1).toBeLessThan(0.012 * 0.5);
  expect(pictureView('in', 2).scale).toBeCloseTo(1.12);
});
