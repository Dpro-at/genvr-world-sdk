import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CARTOON_DRAWN } from '../../core-library/src/3d-models/cartoon/_drawn.js';
import { describe, expect, it } from 'vitest';
import { BufferAttribute, BufferGeometry, Matrix4, MeshBasicMaterial, MeshStandardNodeMaterial, Texture } from 'three/webgpu';
import { paintedModel } from '../src/cartoon/painted.js';
import { coreModelPackage, type LoadedPackage } from '../src/item-packages.js';

const WEB = fileURLToPath(new URL('../../../apps/web/public', import.meta.url));

describe('painted models of the Simple style', () => {
  it.each(CARTOON_DRAWN.map((item) => [item.manifest.id, item] as const))('%s has three lighter and lighter files that match the library', (id, item) => {
    const look = item.looks!.blocky as Extract<NonNullable<typeof item.looks>['blocky'], { model: unknown }>;
    const { levels, bounds, solid } = look.model;
    expect(levels).toHaveLength(3);
    for (const [i, level] of levels.entries()) {
      const file = readFileSync(WEB + level.url), json = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString());
      expect(file.length).toBe(level.bytes);
      const triangles = json.meshes.reduce((sum: number, mesh: { primitives: { indices: number }[] }) => sum + json.accessors[mesh.primitives[0]!.indices].count / 3, 0);
      expect(triangles).toBe(level.triangles);
      // A model that is light already keeps its triangles further away and saves on the picture only.
      expect(level.triangles).toBeLessThan(30_000);
      if (i) expect(level.bytes).toBeLessThan(levels[i - 1]!.bytes);
      if (i) expect(level.triangles).toBeLessThanOrEqual(levels[i - 1]!.triangles);
      if (i && levels[i - 1]!.triangles > 20_500) expect(level.triangles).toBeLessThan(levels[i - 1]!.triangles);
    }
    expect(bounds.min[1]).toBe(0);
    for (const box of solid!) for (const axis of [0, 1, 2] as const) {
      expect(box.min[axis]).toBeGreaterThanOrEqual(bounds.min[axis] - 0.01);
      expect(box.max[axis]).toBeLessThanOrEqual(bounds.max[axis] + 0.01);
    }
    expect(coreModelPackage(id)).toBeNull();
    expect(coreModelPackage(id, 'blocky')?.files).toHaveLength(3);
  });

  it('gives the paint the light of the place and keeps the line plain', () => {
    const geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
    const mesh = (material: MeshBasicMaterial) => ({ geometry, material, matrix: new Matrix4() });
    const model = { meshes: [mesh(new MeshBasicMaterial({ map: new Texture() })), mesh(new MeshBasicMaterial({ color: 0x120306 }))], lods: [] } as unknown as LoadedPackage;
    paintedModel(model);
    expect(model.meshes[0]!.material).toBeInstanceOf(MeshStandardNodeMaterial);
    expect((model.meshes[1]!.material as MeshBasicMaterial).color.getHex()).toBe(0x120306);
  });
});
