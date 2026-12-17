import { describe, expect, it } from 'vitest';
import { DEFAULT_CHARACTER_RECIPE, MAX_FACE_POINTS, parseCharacterRecipe, textMouthCues, type CharacterRecipe } from '@genvr/contracts';
import { facePointOf, newPointId, withFacePoint, withoutFacePoint } from './face-points';

const recipe = DEFAULT_CHARACTER_RECIPE as CharacterRecipe;

describe('face points in a recipe (boards A35/A36)', () => {
  it('keeps changed points, drops named points at rest and clamps values', () => {
    const tip = facePointOf(recipe, 'noseTip')!;
    const moved = withFacePoint(recipe, { ...tip, move: [0, 0, 9], turn: 90 });
    expect(moved.shape.facePoints[0]!.move[2]).toBe(0.3);
    expect(moved.shape.facePoints[0]!.turn).toBe(45);
    expect(withFacePoint(moved, tip).shape.facePoints).toEqual([]);
    expect(withoutFacePoint(moved, 'noseTip').shape.facePoints).toEqual([]);
    // Saved and read back, the recipe keeps its points; old recipes without them still open.
    const back = parseCharacterRecipe(JSON.parse(JSON.stringify(moved)));
    expect(back.ok && back.recipe.shape.facePoints).toHaveLength(1);
    const old = JSON.parse(JSON.stringify(recipe));
    delete old.shape.facePoints;
    const opened = parseCharacterRecipe(old);
    expect(opened.ok && opened.recipe.shape.facePoints).toEqual([]);
  });

  it('refuses more points than a recipe holds and finds free ids', () => {
    let full = recipe;
    for (let n = 1; n <= MAX_FACE_POINTS; n++) full = withFacePoint(full, { id: `p${n}`, u: 0, v: 0, move: [0, 0.01, 0], turn: 0, size: 1, reach: 0.1, pinned: false, both: false });
    expect(() => withFacePoint(full, { id: 'p99', u: 0, v: 0, move: [0, 0.01, 0], turn: 0, size: 1, reach: 0.1, pinned: false, both: false })).toThrow(/at most/);
    expect(newPointId(withoutFacePoint(full, 'p3'))).toBe('p3');
    // A full face still fits in a recipe file.
    expect(parseCharacterRecipe(JSON.stringify(full)).ok).toBe(true);
  });

  it('turns a typed line into mouth shapes ending at rest', () => {
    const cues = textMouthCues('Hello, Bob!');
    expect(cues[0]!.shape).toBe('B');
    expect(cues.some((cue) => cue.shape === 'A')).toBe(true);
    expect(cues.at(-1)!.shape).toBe('X');
  });
});
