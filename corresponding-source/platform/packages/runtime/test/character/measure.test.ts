import { Matrix4, Vector3 } from 'three/webgpu';
import { NORMAL_CHARACTER_SHAPE, type CharacterShape } from '@genvr/contracts';
import { describe, expect, it } from 'vitest';
import { boneRoles, jointKey, measureBody, measureBoneFactors, shapeSkin, type ShapeInput } from '../../src/character/index.js';

/**
 * A small standing body in T-pose made of rings round each bone (each ring moves with its bone only), with Mixamo
 * names and a rig prefix, so sizes are known: a ring of radius r measures about 2πr.
 */
const JOINTS: Array<[string, string | null, [number, number, number], number]> = [
  ['Hips', null, [0, 1, 0], 0.16],
  ['Spine', 'Hips', [0, 1.1, 0], 0.14],
  ['Spine1', 'Spine', [0, 1.2, 0], 0.14],
  ['Spine2', 'Spine1', [0, 1.3, 0], 0.16],
  ['Neck', 'Spine2', [0, 1.5, 0], 0.06],
  ['Head', 'Neck', [0, 1.6, 0], 0.1],
  ...(['Left', 'Right'] as const).flatMap((side): Array<[string, string | null, [number, number, number], number]> => {
    const x = side === 'Left' ? 1 : -1;
    return [
      [`${side}Shoulder`, 'Spine2', [0.05 * x, 1.45, 0], 0.05],
      [`${side}Arm`, `${side}Shoulder`, [0.2 * x, 1.45, 0], 0.05],
      [`${side}ForeArm`, `${side}Arm`, [0.5 * x, 1.45, 0], 0.04],
      [`${side}Hand`, `${side}ForeArm`, [0.75 * x, 1.45, 0], 0.03],
      [`${side}UpLeg`, 'Hips', [0.1 * x, 0.95, 0], 0.08],
      [`${side}Leg`, `${side}UpLeg`, [0.1 * x, 0.5, 0], 0.06],
      [`${side}Foot`, `${side}Leg`, [0.1 * x, 0.08, 0], 0.04],
    ];
  }),
];
/** Where each bone's rings end: its child, or a point past it (head top, hand tip, sole). */
const END: Record<string, [number, number, number]> = { Head: [0, 1.8, 0], LeftHand: [0.85, 1.45, 0], RightHand: [-0.85, 1.45, 0], LeftFoot: [0.1, 0, 0], RightFoot: [-0.1, 0, 0] };

function testBody() {
  const names = JOINTS.map(([name]) => `mixamorig:${name}`);
  const at = new Map(JOINTS.map(([name, , point]) => [name, new Vector3(...point)]));
  const positions: number[] = [];
  const skinIndex: number[] = [];
  const skinWeight: number[] = [];
  const index: number[] = [];
  JOINTS.forEach(([name, , point, radius], bone) => {
    const child = JOINTS.find(([, parent]) => parent === name && !name.endsWith('Spine2') && !name.startsWith('Hips'))?.[2];
    const end = new Vector3(...(END[name] ?? child ?? (name === 'Hips' ? [0, 1.1, 0] : name === 'Spine2' ? [0, 1.5, 0] : point)));
    const start = new Vector3(...point);
    const axis = end.clone().sub(start).normalize();
    const u = new Vector3(1, 0, 0);
    if (Math.abs(axis.dot(u)) > 0.9) u.set(0, 0, 1);
    u.sub(axis.clone().multiplyScalar(u.dot(axis))).normalize();
    const v = new Vector3().crossVectors(axis, u);
    const first = positions.length / 3;
    for (let t = 0; t < 10; t += 1)
      for (let k = 0; k < 24; k += 1) {
        const a = first + t * 24 + k;
        const b = first + t * 24 + ((k + 1) % 24);
        index.push(a, b, a + 24, b, b + 24, a + 24);
      }
    for (let t = 0; t <= 10; t += 1) {
      const centre = start.clone().lerp(end, t / 10);
      for (let k = 0; k < 24; k += 1) {
        const a = (k / 24) * Math.PI * 2;
        const p = centre.clone().addScaledVector(u, Math.cos(a) * radius).addScaledVector(v, Math.sin(a) * radius);
        positions.push(p.x, p.y, p.z);
        skinIndex.push(bone, 0, 0, 0);
        skinWeight.push(1, 0, 0, 0);
      }
    }
  });
  const roles = boneRoles({ joints: JOINTS.map(([name, parent, point]) => ({ name, parent, at: point })), animation: {} } as never);
  const input: ShapeInput = {
    positions: new Float32Array(positions),
    skinIndex: new Uint16Array(skinIndex),
    skinWeight: new Float32Array(skinWeight),
    bones: JOINTS.map(([name, parent, point], i) => {
      const p = at.get(parent ?? '') ?? new Vector3();
      return {
        parent: parent ? JOINTS.findIndex(([other]) => other === parent) : -1,
        bind: new Matrix4().makeTranslation(...point),
        rest: parent ? new Vector3(...point).sub(p) : new Vector3(...point),
        role: roles[i]!,
        name: names[i]!,
      };
    }),
  };
  return { input, names, index: new Uint32Array(index) };
}

function sizesAt(shape: CharacterShape) {
  const { input, names, index } = testBody();
  const out = shapeSkin(input, shape);
  return measureBody({
    positions: out.positions,
    skinIndex: input.skinIndex,
    skinWeight: input.skinWeight,
    index,
    names,
    joints: out.bind.map((matrix) => new Vector3().setFromMatrixPosition(matrix)),
  });
}

describe('body measurements (board A31)', () => {
  it('reads joint names without a rig prefix', () => {
    expect(jointKey('mixamorig:LeftArm')).toBe('LeftArm');
    expect(jointKey('mixamorigLeftArm')).toBe('LeftArm');
    expect(jointKey('Spine2')).toBe('Spine2');
    expect(jointKey('genvrHips')).toBe('Hips');
    expect(jointKey('mixamorig_RightUpLeg')).toBe('RightUpLeg');
  });

  it('maps a measure to the bones it lengthens or thickens', () => {
    expect(measureBoneFactors('mixamorig:LeftForeArm', { arm: 1.1, forearm: 1.2 })).toEqual({ length: 1.1, thickness: 1.2 });
    expect(measureBoneFactors('Hips', { hips: 1.2 }).thickness).toBe(1.2);
    expect(measureBoneFactors('Head', { neck: 1.3 })).toEqual({ length: 1, thickness: 1 });
  });

  it('measures every size of a standard body like a tape, with the tape on its bone', () => {
    const { sizes, tapes } = sizesAt(NORMAL_CHARACTER_SHAPE);
    expect(sizes.height).toBeCloseTo(1.8, 2);
    expect(sizes.leg).toBeCloseTo(0.95, 2);
    expect(sizes.shoulders).toBeCloseTo(0.4 + 0.1, 2);
    expect(sizes.arm).toBeCloseTo(0.55, 3);
    expect(sizes.neckLength).toBeCloseTo(0.1, 3);
    // Rings of 24 points: the outline is a 24-gon, 0.3 % shorter than the circle.
    expect(sizes.upperArm).toBeCloseTo(2 * Math.PI * 0.05, 2);
    expect(sizes.thigh).toBeCloseTo(2 * Math.PI * 0.08, 2);
    expect(sizes.calf).toBeCloseTo(2 * Math.PI * 0.06, 2);
    expect(sizes.neck).toBeCloseTo(2 * Math.PI * 0.06, 2);
    expect(sizes.waist).toBeCloseTo(2 * Math.PI * 0.14, 2);
    expect(sizes.chest).toBeCloseTo(2 * Math.PI * 0.16, 2);
    for (const size of ['waist', 'chest', 'hips', 'thigh', 'leg', 'arm'] as const) expect(tapes[size]?.points.length, size).toBeGreaterThan(5);
    expect(tapes.waist?.closed).toBe(true);
    expect(tapes.leg?.closed).toBe(false);
  });

  it('a wider waist grows the waist only; a longer leg makes the body taller', () => {
    const normal = sizesAt(NORMAL_CHARACTER_SHAPE).sizes;
    const wide = sizesAt({ ...NORMAL_CHARACTER_SHAPE, measures: { waist: 1.2 } }).sizes;
    expect(wide.waist! / normal.waist!).toBeGreaterThan(1.1);
    expect(wide.height!).toBeCloseTo(normal.height!, 4);
    expect(wide.calf!).toBeCloseTo(normal.calf!, 4);
    const long = sizesAt({ ...NORMAL_CHARACTER_SHAPE, measures: { leg: 1.1 } }).sizes;
    expect(long.leg! / normal.leg!).toBeGreaterThan(1.08);
    expect(long.height! - normal.height!).toBeGreaterThan(0.08);
    const arms = sizesAt({ ...NORMAL_CHARACTER_SHAPE, measures: { arm: 1.1, upperArm: 1.2 } }).sizes;
    expect(arms.arm! / normal.arm!).toBeCloseTo(1.1, 2);
    expect(arms.upperArm! / normal.upperArm!).toBeCloseTo(1.2, 2);
  });
});
