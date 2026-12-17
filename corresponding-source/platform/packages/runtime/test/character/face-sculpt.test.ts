import { describe, expect, it } from 'vitest';
import { featurePoints, landmarkPoint } from '@genvr/contracts';
import { faceFrame, sculptFace, type FaceSculptInput } from '../../src/character/face-sculpt.js';

/** A ball head (radius 0.12 m, eyes 0.065 m apart) on a neck bone: every vertex of the ball belongs to the head. */
function ballHead(): FaceSculptInput {
  const positions: number[] = [];
  const skinIndex: number[] = [];
  const skinWeight: number[] = [];
  const centre = [0, 1.6, 0];
  for (let a = 0; a <= 24; a++)
    for (let b = 0; b < 48; b++) {
      const t = (a / 24) * Math.PI, p = (b / 48) * Math.PI * 2;
      positions.push(centre[0]! + 0.12 * Math.sin(t) * Math.sin(p), centre[1]! + 0.12 * Math.cos(t), centre[2]! + 0.12 * Math.sin(t) * Math.cos(p));
      skinIndex.push(1, 0, 0, 0);
      skinWeight.push(1, 0, 0, 0);
    }
  return {
    positions: new Float32Array(positions),
    skinIndex,
    skinWeight,
    bones: [
      { role: 'neck', name: 'mixamorig:Neck', at: [0, 1.45, 0] },
      { role: 'head', name: 'mixamorig:Head', at: [0, 1.5, 0] },
      { role: 'head', name: 'mixamorig:LeftEye', at: [0.0325, 1.62, 0.08] },
      { role: 'head', name: 'mixamorig:RightEye', at: [-0.0325, 1.62, 0.08] },
    ],
  };
}

describe('face points (boards A35/A36)', () => {
  it('reads the head frame from the eyes', () => {
    const found = faceFrame(ballHead())!;
    expect(found.frame.height).toBeCloseTo(0.065 * 3.6, 3);
    expect(found.frame.half).toBeCloseTo(0.0325, 4);
    expect(found.frame.eyeY).toBeCloseTo(1.62, 4);
  });

  it('moves the skin near a point and leaves the rest', () => {
    const input = ballHead();
    const before = Float32Array.from(input.positions);
    const done = sculptFace(input, [landmarkPoint('noseTip', { move: [0, 0, 0.1] })])!;
    const tip = done.anchors[0]!;
    // The point sits on the front of the face and comes 0.1 head heights (2.4 cm) out.
    expect(tip.base[2]).toBeGreaterThan(1.6 * 0 + 0.1);
    expect(tip.at[2] - tip.base[2]).toBeCloseTo(0.0234, 3);
    let moved = 0, far = 0;
    for (let i = 0; i < before.length; i += 3) {
      const shift = Math.abs(input.positions[i + 2]! - before[i + 2]!);
      if (shift > 1e-6) moved++;
      if (before[i + 2]! < 0 && shift > 1e-6) far++;
    }
    expect(moved).toBeGreaterThan(0);
    expect(far).toBe(0);
  });

  it('mirrors a both-sided point and holds pinned skin', () => {
    const input = ballHead();
    const before = Float32Array.from(input.positions);
    const done = sculptFace(input, [landmarkPoint('cheek', { move: [0.1, 0, 0] })])!;
    expect(done.anchors).toHaveLength(2);
    const [left, right] = done.anchors;
    expect(left!.at[0] - left!.base[0]).toBeCloseTo(0.0234, 3);
    expect(right!.at[0] - right!.base[0]).toBeCloseTo(-0.0234, 3);
    // With the cheek pinned too, the skin at the pin does not move.
    const held = ballHead();
    const pin = sculptFace(held, [landmarkPoint('cheek', { move: [0.1, 0, 0], reach: 0.3 }), landmarkPoint('cheekBone', { pinned: true, reach: 0.06 })])!;
    const pinAt = pin.anchors.find((one) => one.id === 'cheekBone')!.base;
    for (let i = 0; i < before.length; i += 3)
      if (Math.hypot(before[i]! - pinAt[0], before[i + 1]! - pinAt[1], before[i + 2]! - pinAt[2]) < 1e-6)
        expect(Math.abs(held.positions[i]! - before[i]!)).toBeLessThan(1e-6);
  });

  it('makes the face controls from points on bodies without face shapes', () => {
    expect(featurePoints({})).toEqual([]);
    const nose = featurePoints({ noseLength: 1 });
    expect(nose[0]!.id).toBe('noseTip');
    expect(nose[0]!.move[1]).toBeLessThan(0);
    expect(featurePoints({ noseLength: -1 })[0]!.move[1]).toBeGreaterThan(0);
  });
});
