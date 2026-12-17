import { describe, expect, it } from 'vitest';
import { CharacterMakeup } from '@genvr/contracts';
import { irisBrightness, looksLikeSkin, skinLikeness, makeupWeights, paintIsPlain, paintPixels, type PixelMasks } from '../../src/character/skin-paint.js';

const plain = CharacterMakeup.parse({});

/** Four pixels: skin, an iris pixel, an eye white, a blue shirt. */
function picture() {
  return Uint8ClampedArray.from([
    200, 150, 120, 255,
    90, 60, 35, 255,
    235, 232, 228, 255,
    40, 60, 160, 255,
  ]);
}

function masks(over: Partial<PixelMasks> = {}): PixelMasks {
  const n = 4;
  const eye = Uint8Array.from([0, 255, 255, 0]);
  return {
    skin: Uint8Array.from([255, 0, 0, 0]),
    eye,
    lips: new Uint8Array(n),
    blush: new Uint8Array(n),
    shadow: new Uint8Array(n),
    touched: Uint32Array.from([0, 1, 2]),
    ref: [200 / 255, 150 / 255, 120 / 255],
    iris: irisBrightness(picture(), eye),
    ...over,
  };
}

describe('skin paint (board A21)', () => {
  it('puts lips on the mouth, blush on the cheeks and shadow above the lids only', () => {
    expect(makeupWeights(0, -0.36).lips).toBeGreaterThan(0.95);
    expect(makeupWeights(0, 0.3).lips).toBe(0);
    expect(makeupWeights(1.3, -0.2).blush).toBeGreaterThan(0.9);
    expect(makeupWeights(-1.3, -0.2).blush).toBeGreaterThan(0.9);
    expect(makeupWeights(1, 0.07).shadow).toBeGreaterThan(0.9);
    expect(makeupWeights(1, 0.14).shadow).toBe(0);
    expect(makeupWeights(1, -0.05).shadow).toBe(0);
  });

  it('tells skin from beard, hair and clothes by colour', () => {
    const ref: [number, number, number] = [0.78, 0.59, 0.47];
    expect(looksLikeSkin([0.6, 0.45, 0.36], ref)).toBe(true);
    expect(looksLikeSkin([0.9, 0.7, 0.56], ref)).toBe(true);
    expect(looksLikeSkin([0.16, 0.24, 0.63], ref)).toBe(false);
    expect(looksLikeSkin([0.08, 0.06, 0.05], ref)).toBe(false);
    // Per texel: full on skin, none on a dark beard or a blue shirt.
    expect(skinLikeness([0.7, 0.53, 0.42], ref)).toBeGreaterThan(0.95);
    expect(skinLikeness([0.1, 0.08, 0.07], ref)).toBe(0);
    expect(skinLikeness([0.16, 0.24, 0.63], ref)).toBe(0);
  });

  it('recolours only the skin to the chosen tone and keeps the rest', () => {
    const out = new Uint8ClampedArray(16);
    paintPixels(picture(), out, masks(), { skin: '#5a3a28', eyes: null, makeup: plain });
    expect(out[0]).toBeLessThan(120);
    expect(Math.abs(out[0]! - 0x5a)).toBeLessThan(3);
    expect([...out.slice(4, 16)]).toEqual([...picture().slice(4, 16)]);
  });

  it('turns the iris to the chosen colour and leaves the eye white', () => {
    const out = new Uint8ClampedArray(16);
    paintPixels(picture(), out, masks(), { skin: null, eyes: '#3f6ea8', makeup: plain });
    // Blue now leads in the iris pixel; the white is untouched.
    expect(out[6]!).toBeGreaterThan(out[4]!);
    expect([...out.slice(8, 12)]).toEqual([235, 232, 228, 255]);
  });

  it('tints lips with their own shading and leaves pixels outside every mask alone', () => {
    const out = new Uint8ClampedArray(16);
    const lips = masks({ lips: Uint8Array.from([255, 0, 0, 0]) });
    paintPixels(picture(), out, lips, { skin: null, eyes: null, makeup: CharacterMakeup.parse({ lips: { color: '#b4555a', amount: 1 } }) });
    expect(out[0]! - out[1]!).toBeGreaterThan(200 - 150);
    expect([...out.slice(12, 16)]).toEqual([40, 60, 160, 255]);
  });

  it('knows when nothing is painted', () => {
    expect(paintIsPlain({ skin: null, eyes: null, makeup: plain })).toBe(true);
    expect(paintIsPlain({ skin: null, eyes: null, makeup: CharacterMakeup.parse({ finish: 'dewy' }) })).toBe(false);
    expect(paintIsPlain({ skin: null, eyes: null, makeup: CharacterMakeup.parse({ blush: { color: '#e48a86', amount: 0 } }) })).toBe(true);
  });
});
