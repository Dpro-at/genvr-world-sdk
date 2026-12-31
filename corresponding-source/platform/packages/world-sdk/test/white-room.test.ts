import { describe, expect, it } from 'vitest';
import { createWorldState, WALL_SURFACES, wallBoxes } from '@genvr/world';
import { createWork, importStudioProject } from '../src/studio-project.js';

const room = (style: 'blocky' | 'realistic' | 'voxel', size: number) => createWork({ kind: 'game', title: 'My room', style, starter: 'empty', sizeTier: 'compact', room: { size } });

describe('a room to start with', () => {
  it.each(['blocky', 'realistic'] as const)('is white walls with a window and a ceiling on the empty %s ground', (style) => {
    for (const size of [3, 4, 6, 10, 20]) {
      const made = importStudioProject(JSON.stringify(room(style, size)));
      expect(made.world.instances.map((i) => i.name)).toEqual(['Ceiling']); // nothing else
      expect(made.world.instances[0]!.transform.position[1]).toBeCloseTo(3, 1);
      expect(made.world.spawn.position[2]).toBeLessThan(-size / 2); // in front of it, not on its ceiling
      expect(made.world.walls).toHaveLength(1);
      const [wall] = made.world.walls;
      expect(wall).toMatchObject({ closed: false, height: 3, materialId: WALL_SURFACES.white });
      expect(wall!.openings.map((o) => o.kind)).toEqual(['window']);
      // The inside is as large as asked for, around the middle of the place.
      expect(Math.max(...wall!.points.map((p) => p[0])) - 0.15).toBeCloseTo(size / 2);
      expect(wallBoxes(wall!, () => 0).length).toBeGreaterThan(3);
    }
  });
  it('is made of white blocks on block ground', () => {
    const made = room('voxel', 6), { voxels } = createWorldState(structuredClone(made.world), made.terrainChunks);
    expect(made.world.walls).toEqual([]);
    expect(made.world.spawn.position[2]).toBeLessThan(-3);
    const y = voxels!.surfaceHeight(0.5, -20.5), at = (x: number, up: number, z: number) => voxels!.block(x, y + up, z);
    expect(at(0, 0, 3)).toBe(13); // under the window
    expect(at(0, 1, 3)).toBe(0); // the window
    expect(at(0, 2, 3)).toBe(13); // above it
    expect(at(-4, 1, 0)).toBe(13); expect(at(3, 1, 0)).toBe(13); // both sides
    expect(at(0, 3, 0)).toBe(13); expect(at(3, 3, 3)).toBe(13); // the ceiling
    expect(at(0, 0, -4)).toBe(0); // open to the front
    expect(at(0, 0, 0)).toBe(0); // empty inside
    // The agent is told the free floor, so it need not ask how large the room is.
    const [floor, ...others] = voxels!.roofedFloors();
    expect(others).toEqual([]);
    expect(floor).toMatchObject({ minX: -3, maxX: 3, minZ: -3, maxZ: 3, floor: y, clear: 3 });
    // Nor which side is open, or where the window is.
    expect(floor!.sides).toEqual({ north: { open: true, holes: [] }, south: { open: false, holes: [{ from: -1, to: 1, bottom: y + 1, top: y + 2 }] },
      west: { open: false, holes: [] }, east: { open: false, holes: [] } });
  });
  it('needs an empty world and a size that exists', () => {
    expect(() => createWork({ kind: 'game', title: 'x', style: 'realistic', starter: 'island', room: { size: 6 } })).toThrow();
    expect(() => room('realistic', 2)).toThrow(); expect(() => room('realistic', 21)).toThrow();
  });
});
