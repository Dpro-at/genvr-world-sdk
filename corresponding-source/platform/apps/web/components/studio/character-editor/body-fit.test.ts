import { describe, expect, it } from 'vitest';
import { NORMAL_CHARACTER_SHAPE, parseSize, readCharacterRecipe, sizeIn, type CharacterShape } from '@genvr/contracts';
import { buildShape, fitShape, resetSize } from './body-fit';

/** A body where each size grows with its own factor (height: the part below a 0.24 m head). */
const measure = (shape: CharacterShape) => ({
  height: 0.24 + 1.56 * shape.height,
  waist: 0.84 * (shape.measures.waist ?? 1),
  leg: 0.9 * (shape.measures.leg ?? 1) * shape.height,
});

describe('body measure fit (board A31)', () => {
  it('fits a typed size and holds the pinned ones', () => {
    const shape = { ...NORMAL_CHARACTER_SHAPE, pins: { height: 1.8 } };
    const fitted = fitShape(shape, { height: 1.8, leg: 0.99 }, measure);
    expect(measure(fitted.shape).leg).toBeCloseTo(0.99, 2);
    expect(measure(fitted.shape).height).toBeCloseTo(1.8, 2);
    expect(fitted.stopped).toEqual([]);
  });
  it('stops at the end of the range instead of failing', () => {
    const fitted = fitShape(NORMAL_CHARACTER_SHAPE, { waist: 3 }, measure);
    expect(fitted.shape.measures.waist).toBe(1.45);
    expect(fitted.stopped).toContain('waist');
  });
  it('a build keeps lengths; reset drops the size and its pin', () => {
    const built = buildShape({ ...NORMAL_CHARACTER_SHAPE, measures: { leg: 1.05, waist: 1.3 } }, 'muscular');
    expect(built.measures.leg).toBe(1.05);
    expect(built.measures.waist).toBe(0.98);
    expect(built.weight).toBe(1.06);
    const reset = resetSize({ ...built, pins: { leg: 0.9 } }, 'leg');
    expect(reset.measures.leg).toBeUndefined();
    expect(reset.pins).toEqual({});
  });
  it('reads typed sizes in either unit', () => {
    expect(parseSize('84', 0.8, 'cm')).toBeCloseTo(0.84);
    expect(parseSize('33in', 0.8, 'cm')).toBeCloseTo(0.8382);
    expect(parseSize('+2', 0.84, 'cm')).toBeCloseTo(0.86);
    expect(parseSize('-10%', 0.84, 'cm')).toBeCloseTo(0.756);
    expect(parseSize('84+2', 0.8, 'cm')).toBeCloseTo(0.86);
    expect(parseSize('30', 0.8, 'in')).toBeCloseTo(0.762);
    expect(parseSize('big', 0.8, 'cm')).toBeNull();
    expect(sizeIn(0.8382, 'in')).toBe(33);
  });
  it('old recipes open with no measures; bad values are dropped, not fatal', () => {
    expect(readCharacterRecipe({ name: 'Old' }).shape.measures).toEqual({});
    const odd = readCharacterRecipe({ name: 'Odd', shape: { height: 1.1, measures: { waist: 9 } } });
    expect(odd.shape.height).toBe(1.1);
    expect(odd.shape.measures).toEqual({});
  });
});
