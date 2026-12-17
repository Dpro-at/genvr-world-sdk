import { describe, expect, it } from 'vitest';
import { CharacterRecipe, DEFAULT_CHARACTER_RECIPE, FaceTrack, KeptPose, faceAt } from '../src/index.js';

describe('kept poses and face tracks (board A24)', () => {
  it('a kept pose has sliders or a frame, never both or neither', () => {
    expect(KeptPose.safeParse({ id: 'pose-1', name: 'Wave', sliders: { 'R.arm.up': 100 } }).success).toBe(true);
    expect(KeptPose.safeParse({ id: 'pose-2', name: 'Kept', frame: { bones: { RightArm: [0, 0, 0, 1] }, root: [0, 0, 0] }, face: 'smile', from: { move: 'Wave', time: 0.7 } }).success).toBe(true);
    expect(KeptPose.safeParse({ id: 'pose-3', name: 'Both', sliders: {}, frame: { bones: {}, root: [0, 0, 0] } }).success).toBe(false);
    expect(KeptPose.safeParse({ id: 'pose-4', name: 'None' }).success).toBe(false);
    expect(KeptPose.safeParse({ id: 'Bad Id', name: 'x', sliders: {} }).success).toBe(false);
  });
  it('a face track gives the last key at or before a moment', () => {
    const track = FaceTrack.parse([{ at: 0.85, face: 'surprised' }, { at: 0.4, face: 'smile' }]);
    expect(faceAt(track, 0.1)).toBe('neutral');
    expect(faceAt(track, 0.4)).toBe('smile');
    expect(faceAt(track, 0.6)).toBe('smile');
    expect(faceAt(track, 0.9)).toBe('surprised');
    expect(FaceTrack.safeParse([{ at: 1.2, face: 'smile' }]).success).toBe(false);
  });
  it('old recipes read with no poses and no tracks', () => {
    const { poses: _p, faceTracks: _f, ...old } = DEFAULT_CHARACTER_RECIPE;
    const read = CharacterRecipe.parse(old);
    expect(read.poses).toEqual([]);
    expect(read.faceTracks).toEqual({});
  });
});
