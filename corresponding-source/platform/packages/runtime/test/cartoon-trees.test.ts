import { describe, expect, it } from 'vitest';
import { CORE_ITEMS, itemGeneratedLook } from '@genvr/core-library';
import { TREE_LIMITS } from '../../core-library/src/3d-models/cartoon/_trees.js';
import { buildTree, LEAF_COLORS, TREE_FINISHES, TREE_SHAPES } from '../src/cartoon/trees.js';
import { PLANT_ITEMS } from '../../core-library/src/3d-models/cartoon/_plant-kinds.js';
import { PLANT_LIMITS } from '../../core-library/src/3d-models/cartoon/_plants.js';
import { buildPlants, PLANT_COLORS, PLANT_KINDS } from '../src/cartoon/plants.js';
import { aircraftChoices, groundChoices, mountainChoices, plantChoices, treeChoices } from '../src/cartoon/register.js';
import { buildGround, FENCES, GROUND_KINDS } from '../src/cartoon/ground.js';
import { GROUND_LIMITS } from '../../core-library/src/3d-models/cartoon/_ground.js';
import { AIRCRAFT_KINDS, buildAircraft } from '../src/cartoon/aircraft.js';
import { AIRCRAFT_ITEMS } from '../../core-library/src/3d-models/cartoon/_aircraft-kinds.js';
import { AIRCRAFT_LIMITS } from '../../core-library/src/3d-models/cartoon/_aircraft.js';
import { buildMountain } from '../src/cartoon/mountain.js';
import { itemSolid } from '../src/items.js';
import { initPhysics, PhysicsWorld } from '../src/physics.js';
import { MOUNTAIN_LIMITS } from '../../core-library/src/3d-models/cartoon/_land.js';

const trees = CORE_ITEMS.filter((item) => itemGeneratedLook(item, 'blocky')?.generated.generator === 'cartoon.tree');
const size = (levels: ReturnType<typeof buildTree>['levels'], level: number) => levels[level]!.reduce((sum, mesh) => sum + mesh.geometry.getAttribute('position').count / 3, 0);

describe('trees of the Simple style', () => {
  it('are made for Simple only', () => {
    expect(trees.length).toBeGreaterThanOrEqual(26);
    for (const item of trees) expect(item.manifest.styles, item.manifest.id).toEqual(['blocky']);
  });

  it('match their recorded size and get lighter with distance', () => {
    for (const item of trees) {
      const look = itemGeneratedLook(item, 'blocky')!.generated, { levels } = buildTree(treeChoices(look.params), 'a', 'b');
      expect(size(levels, 0), item.manifest.id).toBe(item.manifest.budget.triangles);
      expect(size(levels, 0), item.manifest.id).toBeLessThan(10_000);
      expect(size(levels, 1), item.manifest.id).toBeLessThan(size(levels, 0));
      const top = Math.max(...levels[0]!.map((mesh) => { mesh.geometry.computeBoundingBox(); return mesh.geometry.boundingBox!.max.y; }));
      expect(top, item.manifest.id).toBeCloseTo(look.bounds.max[1], 2);
    }
  });

  it("give the same tree for the same choices and clean numbers for all of them", () => {
    for (const shape of TREE_SHAPES) for (const finish of TREE_FINISHES) {
      const choices = { shape, finish, leaves: 'pink', snow: 0.5, lights: true, height: 5, width: 1.2, seed: 65535 } as const;
      const [a, b] = [buildTree(choices, 'a', 'b'), buildTree(choices, 'a', 'b')];
      a.levels.forEach((level, i) => level.forEach((mesh, j) => {
        for (const name of ['position', 'normal', 'color']) {
          const values = mesh.geometry.getAttribute(name).array;
          expect(values.every(Number.isFinite), `${shape} ${finish} ${name}`).toBe(true);
          expect(Buffer.from(values.buffer).equals(Buffer.from(b.levels[i]![j]!.geometry.getAttribute(name).array.buffer)), `${shape} ${finish} ${name}`).toBe(true);
        }
      }));
    }
  });

  it('offers exactly the choices the generator knows', () => {
    expect(TREE_LIMITS.shape.values).toEqual([...TREE_SHAPES]);
    expect(TREE_LIMITS.finish.values).toEqual([...TREE_FINISHES]);
    expect(TREE_LIMITS.leaves.values).toEqual(Object.keys(LEAF_COLORS));
  });
});

describe('ground plants of the Simple style', () => {
  it('match their recorded size, stand on the ground and stay light', () => {
    const plants = CORE_ITEMS.filter((item) => itemGeneratedLook(item, 'blocky')?.generated.generator === 'cartoon.plant');
    expect(plants.length).toBe(PLANT_ITEMS.length);
    for (const item of plants) {
      const look = itemGeneratedLook(item, 'blocky')!.generated, { levels } = buildPlants(plantChoices(look.params), 'a');
      expect(item.manifest.styles, item.manifest.id).toEqual(['blocky']);
      expect(size(levels, 0), item.manifest.id).toBe(item.manifest.budget.triangles);
      expect(size(levels, 0), item.manifest.id).toBeLessThan(10_000);
      expect(size(levels, 2), item.manifest.id).toBeLessThan(size(levels, 0) / 2);
      for (const name of ['position', 'normal', 'color']) expect(levels[0]![0]!.geometry.getAttribute(name).array.every(Number.isFinite), `${item.manifest.id} ${name}`).toBe(true);
    }
  });

  it('keep the biggest, thickest patch within reach of a phone', () => {
    for (const kind of PLANT_KINDS) {
      const { levels } = buildPlants({ kind, color: 'green', height: 1, spread: 4, density: 2, seed: 5 }, 'a');
      expect(size(levels, 0), kind).toBeLessThan(40_000);
    }
  });

  it('offers exactly the choices the generator knows', () => {
    expect(PLANT_LIMITS.kind.values).toEqual([...PLANT_KINDS]);
    expect(PLANT_LIMITS.color.values).toEqual(Object.keys(PLANT_COLORS));
  });
});

describe('the mountain of the Simple style', () => {
  const item = CORE_ITEMS.find((one) => one.manifest.id === 'genvr.core.land.cartoon-mountain')!, look = itemGeneratedLook(item, 'blocky')!.generated;

  it('matches its recorded size and gets lighter with distance', () => {
    const { levels } = buildMountain(mountainChoices(look.params), 'a');
    expect(size(levels, 0)).toBe(item.manifest.budget.triangles);
    expect(size(levels, 1)).toBeLessThan(size(levels, 0) / 2);
    expect(size(levels, 2)).toBeLessThan(size(levels, 1) / 2);
    expect(Object.keys(look.params)).toEqual(Object.keys(MOUNTAIN_LIMITS));
  });

  it('can be walked to the top by the normal player, turned and moved', async () => {
    await initPhysics();
    for (const seed of [1, 2, 3]) {
      const built = buildMountain({ ...mountainChoices(look.params), seed }, 'a'), yaw = seed;
      const transform = { position: [40, 2, -30], rotation: [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)], scale: [1, 1, 1] } as never;
      const { boxes, meshes } = itemSolid(built.solid, { transform }), way = itemSolid({ positions: Float32Array.from(built.path.flatMap((p) => [p.x, p.y, p.z])), indices: new Uint32Array(), boxes: [] }, { transform }).meshes[0]!.positions;
      const physics = new PhysicsWorld();
      physics.setStructure('m', boxes, meshes);
      physics.step(1 / 60);
      const who = physics.createCharacter({ x: way[0]!, y: way[1]! + 0.4, z: way[2]! });
      let step = 0;
      for (let i = 0; i < 60 * 150 && step < built.path.length; i += 1) {
        const x = way[step * 3]! - who.feet.x, z = way[step * 3 + 2]! - who.feet.z, far = Math.hypot(x, z);
        if (far < 0.9) step += 1;
        else who.move({ x: (x / far) * 2.4, z: (z / far) * 2.4 }, false, 5, 15, 1 / 60);
      }
      expect(step, `seed ${seed}`).toBe(built.path.length);
      expect(who.feet.y).toBeGreaterThan(48);
    }
  });
});

describe('stones, fences and lanes of the Simple style', () => {
  const items = CORE_ITEMS.filter((one) => itemGeneratedLook(one, 'blocky')?.generated.generator === 'cartoon.ground');

  it('match their recorded size, stand on the ground and get lighter with distance', () => {
    expect(items.length).toBe(20);
    for (const item of items) {
      const look = itemGeneratedLook(item, 'blocky')!.generated, { levels } = buildGround(groundChoices(look.params), 'a', 'b');
      expect(size(levels, 0), item.manifest.id).toBe(item.manifest.budget.triangles);
      expect(size(levels, 0), item.manifest.id).toBeLessThan(30_000);
      expect(size(levels, 2), item.manifest.id).toBeLessThan(size(levels, 0) / 3);
      for (const name of ['position', 'normal', 'color']) for (const level of levels) for (const mesh of level) expect(mesh.geometry.getAttribute(name).array.every(Number.isFinite), `${item.manifest.id} ${name}`).toBe(true);
    }
  });

  it('stop people at fences and big stones only', async () => {
    await initPhysics();
    const at = { transform: { position: [0, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] } } as never;
    const cross = (kind: (typeof GROUND_KINDS)[number], fence: (typeof FENCES)[number], z: number) => {
      const physics = new PhysicsWorld(), { boxes } = itemSolid(buildGround({ kind, fence, width: 2.2, scale: 1, seed: 1 }, 'a', 'b').solid!, at);
      physics.setStructure('ground', [{ center: [0, -0.5, 0], half: [20, 0.5, 20], yaw: 0 }], []);
      if (boxes.length) physics.setStructure('thing', boxes, []);
      physics.step(1 / 60);
      const who = physics.createCharacter({ x: -4, y: 0.1, z });
      for (let i = 0; i < 60 * 5; i += 1) who.move({ x: 2.4, z: 0 }, false, 5, 15, 1 / 60);
      return who.feet.x;
    };
    expect(cross('lane', 'none', 0)).toBeGreaterThan(4);
    expect(cross('lane', 'left', 0)).toBeLessThan(-1.8);
    const right = cross('lane', 'right', 0);
    expect(right).toBeGreaterThan(1); expect(right).toBeLessThan(2);
    expect(cross('moss-boulder', 'none', 0)).toBeLessThan(-0.8);
    expect(cross('daisies', 'none', 0)).toBeGreaterThan(4);
  });

  it('offers exactly the choices the generator knows', () => {
    expect(GROUND_LIMITS.kind.values).toEqual([...GROUND_KINDS]);
    expect(GROUND_LIMITS.fence.values).toEqual([...FENCES]);
  });
});

describe('aircraft of the Simple style', () => {
  const items = CORE_ITEMS.filter((one) => itemGeneratedLook(one, 'blocky')?.generated.generator === 'cartoon.aircraft');

  it('match their recorded size, stand on the ground and get lighter with distance', () => {
    expect(items.length).toBe(AIRCRAFT_ITEMS.length);
    for (const item of items) {
      const look = itemGeneratedLook(item, 'blocky')!.generated, { levels, solid } = buildAircraft(aircraftChoices(look.params), 'a', 'b');
      expect(item.manifest.styles, item.manifest.id).toEqual(['blocky']);
      expect(size(levels, 0), item.manifest.id).toBe(item.manifest.budget.triangles);
      expect(size(levels, 0), item.manifest.id).toBeLessThan(30_000);
      expect(size(levels, 2), item.manifest.id).toBeLessThan(size(levels, 0) / 2);
      expect(look.bounds.min[1], item.manifest.id).toBeCloseTo(0, 2);
      for (const name of ['position', 'normal', 'color']) for (const level of levels) for (const mesh of level) expect(mesh.geometry.getAttribute(name).array.every(Number.isFinite), `${item.manifest.id} ${name}`).toBe(true);
      // What stops people stays inside what they see.
      for (const { center, half } of solid!.boxes) for (const axis of [0, 1, 2]) {
        expect(half[axis]!, `${item.manifest.id} ${axis}`).toBeGreaterThan(0);
        expect(center[axis]! + half[axis]!, `${item.manifest.id} ${axis}`).toBeLessThan(look.bounds.max[axis]! + 0.01);
        expect(center[axis]! - half[axis]!, `${item.manifest.id} ${axis}`).toBeGreaterThan(look.bounds.min[axis]! - 0.01);
      }
    }
  });

  it('points its nose along -Z', () => {
    // The rounded nose of the glider is wide, its tail narrow.
    const { levels } = buildAircraft({ kind: 'glider', scale: 1 }, 'a', 'b'), all = levels[0]![0]!.geometry.getAttribute('position');
    let front = 0, back = 0, low = Infinity, high = -Infinity;
    for (let i = 0; i < all.count; i += 1) { low = Math.min(low, all.getZ(i)); high = Math.max(high, all.getZ(i)); }
    for (let i = 0; i < all.count; i += 1) { if (all.getZ(i) < low + 1) front = Math.max(front, all.getY(i)); if (all.getZ(i) > high - 1) back = Math.max(back, all.getY(i)); }
    expect(back).toBeGreaterThan(front);
  });

  it('offers only finished kinds the generator knows', () => {
    expect(AIRCRAFT_LIMITS.kind.values).toEqual(AIRCRAFT_ITEMS.map((item) => item.kind));
    for (const kind of AIRCRAFT_LIMITS.kind.values) expect(AIRCRAFT_KINDS).toContain(kind);
  });
});
