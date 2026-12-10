import { expect, it } from 'vitest';
import { vrmBoneTable } from '../studio/user-avatar-import.js';
import { deletable } from '../studio/user-avatar-delete.js';
import { UserAvatarMetadata } from '../src/user-avatar-library.js';

const sha = 'a'.repeat(64);
const base = { kind: 'character', name: 'Robin', originalFile: 'Robin.vrm', sha256: sha, importedAt: '2026-12-10T10:00:00.000Z', source: 'user-import', bundled: false } as const;

it('AV19: VRM humanoid bones (1.0 and 0.x) get the Mixamo names the clips use', () => {
  const v1 = vrmBoneTable({ extensions: { VRMC_vrm: { humanoid: { humanBones: { hips: { node: 1 }, chest: { node: 3 }, upperChest: { node: 4 }, leftUpperArm: { node: 7 }, rightLowerLeg: { node: 9 }, jaw: { node: 2 } } } } } });
  expect([...v1.entries()]).toEqual([[1, 'Hips'], [3, 'Spine1'], [4, 'Spine2'], [7, 'LeftArm'], [9, 'RightLeg']]);
  const v0 = vrmBoneTable({ extensions: { VRM: { humanoid: { humanBones: [{ bone: 'spine', node: 2 }, { bone: 'chest', node: 3 }, { bone: 'leftHand', node: 5 }] } } } });
  // No upper chest: the chest stands in for the last spine bone.
  expect([...v0.entries()]).toEqual([[2, 'Spine'], [3, 'Spine2'], [5, 'LeftHand']]);
  expect(vrmBoneTable({ asset: { version: '2.0' } }).size).toBe(0);
});

it('AV19: library ids say where a character came from; a Girru avatar link is kept', () => {
  expect(UserAvatarMetadata.parse({ ...base, id: `user.file.${sha}.character`, provider: 'file', avatar: 'own-1234567890' }).avatar).toBe('own-1234567890');
  expect(UserAvatarMetadata.parse({ ...base, id: `user.mixamo.${sha}.character`, provider: 'mixamo', sourcePage: 'https://www.mixamo.com/' }).provider).toBe('mixamo');
  expect(() => UserAvatarMetadata.parse({ ...base, id: `user.mixamo.${sha}.character`, provider: 'file' })).toThrow();
  expect(() => UserAvatarMetadata.parse({ ...base, id: `user.mixamo.${sha}.character`, provider: 'mixamo' })).toThrow();
  expect(() => UserAvatarMetadata.parse({ ...base, id: `user.file.${sha}.character`, provider: 'file', avatar: '../x' })).toThrow();
  expect(deletable(`user.file.${sha}.character`)).toBe(true);
  expect(deletable('genvr.core.body.robot')).toBe(false);
});
