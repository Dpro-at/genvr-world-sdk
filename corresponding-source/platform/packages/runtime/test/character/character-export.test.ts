import { describe, expect, it } from 'vitest';
import { AnimationClip, Bone, BoxGeometry, Float32BufferAttribute, Group, MeshStandardMaterial, Skeleton, SkinnedMesh, Uint16BufferAttribute } from 'three';
import { exportTree, restMatrices, simplifyGeometry, type ExportOptions } from '../../src/character/character-export.js';

/** A small skinned body (two bones, one face shape) with skinned clothes, posed away from rest. */
function testBody() {
  const root = new Group();
  root.name = 'avatar';
  const hips = new Bone(); hips.name = 'Hips';
  const spine = new Bone(); spine.name = 'Spine'; spine.position.set(0, 1, 0);
  hips.add(spine);
  root.add(hips);
  const skinned = (geometry: BoxGeometry, name: string) => {
    const count = geometry.getAttribute('position').count;
    const index = new Uint16Array(count * 4), weight = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) { index[i * 4] = geometry.getAttribute('position').getY(i) > 1 ? 1 : 0; weight[i * 4] = 1; }
    geometry.setAttribute('skinIndex', new Uint16BufferAttribute(index, 4));
    geometry.setAttribute('skinWeight', new Float32BufferAttribute(weight, 4));
    const mesh = new SkinnedMesh(geometry, new MeshStandardMaterial());
    mesh.name = name;
    return mesh;
  };
  const geometry = new BoxGeometry(1, 2, 1, 12, 24, 12);
  geometry.translate(0, 1, 0);
  geometry.morphAttributes.position = [new Float32BufferAttribute(new Float32Array(geometry.getAttribute('position').count * 3), 3)];
  (geometry.morphAttributes.position[0] as Float32BufferAttribute & { name: string }).name = 'smile';
  const body = skinned(geometry, 'avatar-body');
  body.morphTargetDictionary = { smile: 0 };
  body.morphTargetInfluences = [0];
  root.add(body);
  const skeleton = new Skeleton([hips, spine]);
  root.updateMatrixWorld(true);
  body.bind(skeleton);
  const clothes = new Group(); clothes.name = 'avatar-clothes';
  const shirtGeometry = new BoxGeometry(1.1, 1, 1.1, 4, 4, 4); shirtGeometry.translate(0, 1.5, 0);
  const shirt = skinned(shirtGeometry, 'shirt');
  clothes.add(shirt);
  body.add(clothes);
  root.updateMatrixWorld(true);
  shirt.bind(skeleton);
  // Posed: the export must still give the rest pose.
  spine.rotation.z = 1.2;
  hips.position.y = 0.4;
  return { root, skeleton, body };
}

const options = (over: Partial<ExportOptions> = {}): ExportOptions => ({ detail: 'full', face: true, clothes: true, idle: true, ...over });

describe('character export (board A25)', () => {
  it('fewer triangles by share, with every value, face shape name and material group kept', () => {
    const geometry = new BoxGeometry(1, 1, 1, 24, 24, 24);
    geometry.morphAttributes.position = [new Float32BufferAttribute(new Float32Array(geometry.getAttribute('position').count * 3), 3)];
    (geometry.morphAttributes.position[0] as Float32BufferAttribute & { name: string }).name = 'smile';
    const before = geometry.index!.count / 3;
    const half = simplifyGeometry(geometry, 0.5), quarter = simplifyGeometry(geometry, 0.25);
    const after = (g: typeof half) => g.index!.count / 3;
    expect(after(half)).toBeLessThan(before * 0.75);
    expect(after(quarter)).toBeLessThan(after(half));
    expect(after(quarter)).toBeGreaterThan(before * 0.05);
    for (const name of ['position', 'normal', 'uv']) expect(quarter.getAttribute(name)).toBeTruthy();
    expect((quarter.morphAttributes.position![0] as Float32BufferAttribute & { name: string }).name).toBe('smile');
    expect(quarter.morphAttributes.position![0]!.count).toBe(quarter.getAttribute('position').count);
    expect(quarter.groups.length).toBe(6);
    expect(simplifyGeometry(geometry, 1)).toBe(geometry);
  });

  it('bones in the rest pose, the body with its face shapes, the clothes and the idle move', () => {
    const { root, skeleton, body } = testBody();
    const idle = new AnimationClip('Idle', 1, []);
    const made = exportTree({ root, skeleton, body: { mesh: body, geometry: body.geometry, material: body.material }, options: options(), idle });
    expect(made.count).toMatchObject({ bones: 2, faceShapes: 1, meshes: 2, move: 'Idle' });
    const rest = restMatrices(made.tree);
    expect(rest.get('Spine')!.elements.map((v) => Math.round(v * 1000) / 1000)).toEqual([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 1]);
    expect(rest.get('Hips')!.elements[13]).toBeCloseTo(0, 6);
    const meshes = made.tree.children.filter((c): c is SkinnedMesh => c instanceof SkinnedMesh);
    expect(meshes.map((m) => m.name).sort()).toEqual(['avatar-body', 'shirt']);
    expect(meshes.find((m) => m.name === 'avatar-body')!.morphTargetDictionary).toEqual({ smile: 0 });
    expect(made.animations).toEqual([idle]);
    // The live skeleton is not touched.
    expect(skeleton.bones[1]!.rotation.z).toBe(1.2);
  });

  it('leaves out face shapes, clothes and the move when asked, and the light detail has fewer triangles', () => {
    const { root, skeleton, body } = testBody();
    const full = exportTree({ root, skeleton, body: { mesh: body, geometry: body.geometry, material: body.material }, options: options() });
    const bare = exportTree({ root, skeleton, body: { mesh: body, geometry: body.geometry, material: body.material }, options: options({ face: false, clothes: false, idle: false, detail: 'light' }), idle: new AnimationClip('Idle', 1, []) });
    expect(bare.count).toMatchObject({ faceShapes: 0, meshes: 1, move: null });
    expect(bare.animations).toEqual([]);
    expect(bare.count.triangles).toBeLessThan(full.count.triangles * 0.5);
    const kept = bare.tree.children.find((c): c is SkinnedMesh => c instanceof SkinnedMesh)!;
    expect(Object.keys(kept.geometry.morphAttributes)).toEqual([]);
  });
});
