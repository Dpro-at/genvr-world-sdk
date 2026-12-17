import { describe, expect, it } from 'vitest';
import {
  ARKIT_52_SHAPES, CORE_JOINTS, HUMANOID_52_JOINTS, VISEME_SHAPES, checkCharacterContract, standardJointName,
} from '../src/character-contract.js';

const parentOf = (name: string): string | null => {
  if (name === 'Hips') return null;
  const chain: Record<string, string> = { Spine: 'Hips', Spine1: 'Spine', Spine2: 'Spine1', Neck: 'Spine2', Head: 'Neck' };
  if (chain[name]) return chain[name];
  const side = name.startsWith('Left') ? 'Left' : 'Right', part = name.slice(side.length);
  const limb: Record<string, string> = { Shoulder: 'Spine2', Arm: 'Shoulder', ForeArm: 'Arm', Hand: 'ForeArm', UpLeg: 'Hips', Leg: 'UpLeg', Foot: 'Leg', ToeBase: 'Foot' };
  if (limb[part]) return limb[part] === 'Spine2' || limb[part] === 'Hips' ? limb[part] : side + limb[part];
  const n = Number(part.slice(-1));
  return n === 1 ? `${side}Hand` : name.slice(0, -1) + (n - 1);
};
const skeleton = (prefix = 'mixamorig:', drop: string[] = []) =>
  HUMANOID_52_JOINTS.filter(name => !drop.includes(name)).map(name => ({ name: prefix + name, parent: parentOf(name) && prefix + parentOf(name) }));
const full = { joints: skeleton(), faceShapes: [...ARKIT_52_SHAPES, ...VISEME_SHAPES], maxInfluencesPerVertex: 4, heightMetres: 1.78 };

describe('character contract', () => {
  it('lists 52 joints, 52 face shapes and 15 visemes, each once', () => {
    expect(new Set(HUMANOID_52_JOINTS).size).toBe(52);
    expect(new Set(ARKIT_52_SHAPES).size).toBe(52);
    expect(new Set(VISEME_SHAPES).size).toBe(15);
    expect(CORE_JOINTS.every(name => (HUMANOID_52_JOINTS as readonly string[]).includes(name))).toBe(true);
  });

  it('accepts a full body with visemes', () => {
    const report = checkCharacterContract(full);
    expect(report).toMatchObject({ ok: true, rig: 'genvr-humanoid-52', joints: { found: 52, missing: [] }, face: { arkit: 52, visemes: 15, speech: 'visemes' }, problems: [] });
  });

  it('reads joint names with or without a prefix', () => {
    expect(standardJointName('mixamorig:LeftArm')).toBe('LeftArm');
    expect(standardJointName('mixamorigLeftArm')).toBe('LeftArm');
    expect(standardJointName('Armature|LeftArm')).toBe('LeftArm');
    expect(checkCharacterContract({ ...full, joints: skeleton('') }).ok).toBe(true);
  });

  it('a body without visemes speaks with the jaw (test bodies)', () => {
    const report = checkCharacterContract({ ...full, faceShapes: ARKIT_52_SHAPES });
    expect(report.ok).toBe(true);
    expect(report.face).toEqual({ arkit: 52, of: 52, visemes: 0, speech: 'jaw' });
  });

  it('missing fingers is a warning, a missing arm is an error', () => {
    const fingers = checkCharacterContract({ ...full, joints: skeleton('mixamorig:', ['LeftHandPinky3', 'RightHandPinky3']) });
    expect(fingers.ok).toBe(true);
    expect(fingers.rig).toBeNull();
    expect(fingers.problems).toEqual([expect.objectContaining({ code: 'missing-detail-joints', severity: 'warning', names: ['LeftHandPinky3', 'RightHandPinky3'] })]);
    const arm = checkCharacterContract({ ...full, joints: skeleton('mixamorig:', ['LeftForeArm']) });
    expect(arm.ok).toBe(false);
    expect(arm.problems[0]).toMatchObject({ code: 'missing-core-joints', severity: 'error', names: ['LeftForeArm'] });
  });

  it('needs one Hips root', () => {
    const extraRoot = checkCharacterContract({ ...full, joints: [...full.joints, { name: 'Prop', parent: null }] });
    expect(extraRoot.problems.find(p => p.code === 'root')).toMatchObject({ severity: 'error', names: ['Hips', 'Prop'] });
  });

  it('allows at most 4 weights per point and a real height', () => {
    expect(checkCharacterContract({ ...full, maxInfluencesPerVertex: 8 }).problems.map(p => p.code)).toEqual(['too-many-influences']);
    expect(checkCharacterContract({ ...full, heightMetres: 178 }).problems.map(p => p.code)).toEqual(['height']);
    expect(checkCharacterContract({ ...full, heightMetres: Number.NaN }).ok).toBe(false);
    expect(checkCharacterContract({ ...full, heightMetres: 1.52 }).ok).toBe(true);
  });

  it('says how many face shapes are missing, or that there are none', () => {
    const some = checkCharacterContract({ ...full, faceShapes: ARKIT_52_SHAPES.slice(0, 50) });
    expect(some.problems).toEqual([expect.objectContaining({ code: 'missing-face-shapes', severity: 'warning', names: ['noseSneerRight', 'tongueOut'] })]);
    const none = checkCharacterContract({ ...full, faceShapes: [] });
    expect(none.ok).toBe(true);
    expect(none.face.speech).toBe('none');
    expect(none.problems.map(p => p.code)).toEqual(['no-face-shapes']);
  });
});
