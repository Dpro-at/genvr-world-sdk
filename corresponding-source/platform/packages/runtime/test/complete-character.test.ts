import { describe, expect, it } from 'vitest';
import { AnimationClip, Bone, BufferAttribute, BufferGeometry, Color, Group, MeshStandardMaterial, QuaternionKeyframeTrack, Texture, VectorKeyframeTrack } from 'three';
import { ownBodyMoves, usedVertices } from '../src/avatar.js';
import { bodyParts, paintParts } from '../src/part-colors.js';

const painted = (part: string, picture: number[], factor: number) => {
  const material = new MeshStandardMaterial({ color: new Color(0.2 * factor, 0.2 * factor, 0.2 * factor), emissive: new Color(0.8 * factor, 0.8 * factor, 0.8 * factor), emissiveMap: new Texture() });
  material.userData = { part, tint: true, color: '#101010', picture };
  return material;
};

describe('complete character files', () => {
  it('keeps shared vertices and drops the unused ones, with face shapes', () => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array([9, 9, 9, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0]), 3));
    geometry.morphAttributes.position = [new BufferAttribute(new Float32Array([9, 9, 9, 0, 0, 1, 0, 0, 2, 0, 0, 3, 0, 0, 4]), 3)];
    geometry.setIndex([1, 2, 3, 3, 2, 4]);
    const out = usedVertices(geometry);
    expect(out.getAttribute('position').count).toBe(4);
    expect(Array.from(out.index!.array)).toEqual([0, 1, 2, 2, 1, 3]);
    expect([0, 1, 2, 3].map((i) => out.morphAttributes.position![0]!.getZ(i))).toEqual([1, 2, 3, 4]);
  });
  it('takes only safe moves from a file', () => {
    const scene = new Group(), hips = new Bone(); hips.name = 'Hips'; hips.position.set(0, 1, 0); scene.add(hips);
    const place = (values: number[]) => new VectorKeyframeTrack('Hips.position', [0, 1], values), turn = new QuaternionKeyframeTrack('Hips.quaternion', [0, 1], [0, 0, 0, 1, 0, 0, 0, 1]);
    const [far] = ownBodyMoves([new AnimationClip('Far', 1, [place([0, 1, 0, 900, -900, 0]), turn, new VectorKeyframeTrack('Hips.scale', [0, 1], [1, 1, 1, 50, 50, 50]), new VectorKeyframeTrack('Camera.position', [0, 1], [0, 0, 0, 9, 9, 9])])], scene);
    expect(far!.tracks.map((track) => track.name)).toEqual(['Hips.position', 'Hips.quaternion']);
    expect(Array.from(far!.tracks[0]!.values).map((value) => +value.toFixed(3))).toEqual([0, 1, 0, 1.2, -0.2, 0]);
    expect(ownBodyMoves([new AnimationClip('Broken', 1, [place([0, 1, 0, NaN, 0, 0])])], scene)[0]!.tracks).toHaveLength(0);
    expect(ownBodyMoves([new AnimationClip('Long', 1e6, [turn])], scene)).toHaveLength(0);
    expect(ownBodyMoves(Array.from({ length: 500 }, (_, i) => new AnimationClip(`M${i}`, 1, [turn])), scene)).toHaveLength(64);
  });
  it('gives pieces of one part the chosen colour however light they were made, and takes it back', () => {
    const dress = painted('clothes', [0.2, 0.2, 0.2], 0.05), collar = painted('clothes', [0.6, 0.6, 0.6], 0.08), wanted = new Color('#8a2f3f');
    expect(bodyParts([dress, collar])).toEqual({ clothes: '#101010' });
    paintParts([dress, collar], { clothes: '#8a2f3f' });
    for (const [material, usual] of [[dress, 0.2], [collar, 0.6]] as const) expect((material.color.r + material.emissive.r) * usual).toBeCloseTo(wanted.r, 5);
    paintParts([dress, collar], undefined);
    expect(dress.emissive.r).toBeCloseTo(0.04, 6);
    expect(collar.color.r).toBeCloseTo(0.016, 6);
  });
  it('keeps black eyes readable in a new colour, and leaves other models alone', () => {
    const eyes = painted('eyes', [0.007, 0.006, 0.006], 0.47), map = eyes.emissiveMap, plain = new MeshStandardMaterial({ color: 0x123456 });
    paintParts([eyes, plain], { eyes: '#3f6fa8' });
    expect(eyes.emissiveMap).toBeNull();
    expect(plain.color.getHex()).toBe(0x123456);
    paintParts([eyes], {});
    expect(eyes.emissiveMap).toBe(map);
  });
});
