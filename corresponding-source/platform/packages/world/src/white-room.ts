import type { CommandPayload } from '@genvr/contracts';

import type { WorldState } from './apply.js';
import { Block } from './voxel-data.js';
import { WALL_SURFACES, WALL_THICKNESS } from './walls.js';

/** Metres along one side of the room, and the height of its walls. */
export const WHITE_ROOM = { minSize: 3, maxSize: 20, height: 3 } as const;

/** The room on block ground: white blocks around the free floor at this height. */
function whiteRoomBlocks(size: number, level: number): Array<[number, number, number, number]> {
  const { height } = WHITE_ROOM, low = -Math.floor(size / 2), high = low + size - 1, blocks: Array<[number, number, number, number]> = [];
  // The window: about two fifths of the wall, in its middle, one block above the floor and one below the top.
  const side = Math.max(1, Math.round(size * 0.3)), glass = (x: number, y: number) => x >= low + side && x <= high - side && y === level + 1;
  for (let x = low - 1; x <= high + 1; x += 1)
    for (let z = low; z <= high + 1; z += 1) {
      blocks.push([x, level + height, z, Block.plate]);
      if (x < low || x > high || z > high) for (let y = level; y < level + height; y += 1) if (z <= high || !glass(x, y)) blocks.push([x, y, z, Block.plate]);
    }
  return blocks;
}

/**
 * An empty white square room on the light squares in the middle of an empty place: three walls with one window in the
 * back one and a ceiling, open to the side one looks in from. Nothing else: the rest is the maker's own work. On block ground it is
 * made of white blocks, elsewhere of a real wall, so the door and window tools work on it.
 * The ceiling is one locked part, so a click in the room does not catch it; the Explorer selects it.
 */
export function whiteRoomCommands(state: WorldState, size: number): CommandPayload[] {
  const { height } = WHITE_ROOM;
  if (state.voxels) {
    return [{ type: 'set_blocks', params: { blocks: whiteRoomBlocks(size, state.voxels.surfaceHeight(0.5, 0.5)) } }];
  }
  // The inside is exactly as large as asked for: walls are drawn along their middle.
  const half = size / 2, line = half + WALL_THICKNESS / 2, width = Math.min(6, Math.round(size * 4) / 10);
  const ground = state.terrain.heightAt(0, 0), thick = WALL_THICKNESS;
  // The ceiling covers the top of the walls by a hair, so no light shows between them.
  return [{ type: 'draw_wall', params: { wallId: 'room-walls', name: 'Room', height, closed: false, materialId: WALL_SURFACES.white, points: [[-line, -half], [-line, line], [line, line], [line, -half]],
    openings: [{ id: 'room-window', kind: 'window', segment: 1, offset: line, width, height: 1.4, bottom: 0.9 }] } },
    { type: 'place_item', params: { instanceId: 'room-ceiling', itemId: 'genvr.core.part.box', name: 'Ceiling', locked: true, floats: true, position: [0, ground + height - 0.02, thick / 2], scale: [size + 2 * thick + 0.04, 0.2, size + thick + 0.04], itemParams: { color: '#ffffff' } } }];
}

/** Takes that room away again: only when it still stands as it was made, never something the maker built. */
export function removeWhiteRoom(state: WorldState): CommandPayload[] {
  const out: CommandPayload[] = [], { voxels } = state;
  if (state.doc.walls.some((w) => w.id === 'room-walls')) out.push({ type: 'remove_wall', params: { wallId: 'room-walls' } });
  if (state.doc.instances.some((i) => i.instanceId === 'room-ceiling')) out.push({ type: 'remove_item', params: { instanceId: 'room-ceiling' } });
  const floor = voxels?.roofedFloors().find((r) => 0.5 >= r.minX && 0.5 <= r.maxX && 0.5 >= r.minZ && 0.5 <= r.maxZ)?.floor;
  if (voxels && floor !== undefined) for (let size: number = WHITE_ROOM.maxSize; size >= WHITE_ROOM.minSize; size -= 1) {
    const blocks = whiteRoomBlocks(size, floor);
    if (!blocks.every(([x, y, z]) => voxels.block(x, y, z) === Block.plate)) continue;
    out.push({ type: 'set_blocks', params: { blocks: blocks.map(([x, y, z]) => [x, y, z, Block.air]) } }); break;
  }
  return out;
}
