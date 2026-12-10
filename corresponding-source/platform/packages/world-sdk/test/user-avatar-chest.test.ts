import { Bone, Group } from 'three';
import { describe, expect, it } from 'vitest';
import { humanoidChestNames } from '../studio/user-avatar-import';

const rig = (...names: string[]) => { const root = new Group(); let parent: Group | Bone = root; for (const name of names) { const bone = new Bone(); bone.name = name; parent.add(bone); parent = bone; } return root; };
const names = (root: Group) => { const out: string[] = []; root.traverse(node => { if ((node as Bone).isBone) out.push(node.name); }); return out; };

describe('plain GLB humanoid chest names', () => {
  it('names Chest and UpperChest as the spine bones the clips use', () => {
    expect(names((r => (humanoidChestNames(r), r))(rig('Hips', 'Spine', 'Chest', 'UpperChest', 'Neck')))).toEqual(['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck']);
  });
  it('leaves a rig that already has Spine1 alone', () => {
    expect(names((r => (humanoidChestNames(r), r))(rig('Hips', 'Spine', 'Spine1', 'Chest')))).toEqual(['Hips', 'Spine', 'Spine1', 'Chest']);
  });
  it('needs Spine and Chest both', () => {
    expect(names((r => (humanoidChestNames(r), r))(rig('Hips', 'Chest', 'UpperChest')))).toEqual(['Hips', 'Chest', 'UpperChest']);
  });
});
