import type { WorldDocument } from '@genvr/contracts';

/**
 * A painted room. One picture, painted from one fixed place in front of the open side, is laid on the inside of a thin
 * room: back wall, side walls, floor and ceiling. Seen from that place the world looks exactly like the picture, and it
 * is still a room: 3D figures walk on its floor, other pictures stand in it at their own depth.
 */
export const ROOM_PICTURE_PREFIX = 'local.picture.room.';
/** Metres of a room of the usual width. A wider or narrower one is the same room, larger or smaller. */
export const PAINTED_ROOM = { width: 5.2, height: 2.9, depth: 3.8, /** The painter's eye: this far before the open side, at half height. */ eye: 4.4 } as const;
const { width: W, height: H, depth: D, eye: E } = PAINTED_ROOM;
/** Height of the picture where the room is open; every picture of a room is 16:9. */
const TALL = W * 9 / 16;
/** The room goes on a little towards the viewer, so a screen that is not 16:9 and a small shift of the view show no edge. */
const FRONT = 0.8;

export interface Mesh { positions: number[]; normals: number[]; uvs: number[]; order: number[] }

/** The room in its own metres: x to the right of the picture, z towards the viewer, the middle of the floor at 0. */
export function roomMesh(): Mesh {
  const mesh: Mesh = { positions: [], normals: [], uvs: [], order: [] }, back = -D / 2, front = D / 2 + FRONT, half = W / 2;
  const sheet = (at: (a: number, b: number) => [number, number, number], normal: [number, number, number], across: number, along: number) => {
    const first = mesh.positions.length / 3;
    for (let j = 0; j <= along; j += 1) for (let i = 0; i <= across; i += 1) {
      const p = at(i / across, j / along), far = (D / 2 + E - p[2]) / E;
      mesh.positions.push(...p); mesh.normals.push(...normal);
      mesh.uvs.push(0.5 + p[0] / far / W, 0.5 - (p[1] - H / 2) / far / TALL);
    }
    for (let j = 0; j < along; j += 1) for (let i = 0; i < across; i += 1) {
      const a = first + j * (across + 1) + i, b = a + 1, c = a + across + 1, d = c + 1;
      mesh.order.push(a, b, d, a, d, c);
    }
  };
  const deep = (t: number) => front + (back - front) * t;
  sheet((a, b) => [(a - 0.5) * W, b * H, back], [0, 0, 1], 1, 1);
  sheet((a, b) => [(a - 0.5) * W, 0, deep(b)], [0, 1, 0], 24, 32);
  sheet((a, b) => [(0.5 - a) * W, H, deep(b)], [0, -1, 0], 24, 32);
  sheet((a, b) => [-half, a * H, deep(1 - b)], [1, 0, 0], 16, 32);
  sheet((a, b) => [half, a * H, deep(b)], [-1, 0, 0], 16, 32);
  return mesh;
}

export interface PaintedRoom { position: readonly [number, number, number]; scale: number; /** Turn around the upright axis. */ yaw: number }
/** The painted room that stands in this world, the last one placed. */
export function paintedRoom(world: Pick<WorldDocument, 'instances'>): PaintedRoom | null {
  const found = [...world.instances].reverse().find((i) => i.itemId.startsWith(ROOM_PICTURE_PREFIX)); if (!found) return null;
  const { position, rotation, scale } = found.transform;
  return { position, scale: scale[0], yaw: 2 * Math.atan2(rotation[1], rotation[3]) };
}
const inWorld = (room: PaintedRoom, [x, y, z]: readonly [number, number, number]): [number, number, number] => {
  const s = room.scale, cos = Math.cos(room.yaw), sin = Math.sin(room.yaw);
  return [room.position[0] + (x * cos + z * sin) * s, room.position[1] + y * s, room.position[2] + (z * cos - x * sin) * s];
};
/** Where the picture was painted from: the view that shows it as it is. `fov` is the height of the picture in degrees. */
export function paintedView(world: Pick<WorldDocument, 'instances'>): { position: [number, number, number]; target: [number, number, number]; fov: number } | null {
  const room = paintedRoom(world); if (!room) return null;
  return { position: inWorld(room, [0, H / 2, D / 2 + E]), target: inWorld(room, [0, H / 2, -D / 2]), fov: Math.atan(TALL / 2 / E) * 360 / Math.PI };
}

/** A part of the room picture, as shares of it: left and top edge, width and height. */
export type PictureBox = readonly [left: number, top: number, width: number, height: number];
/** A picture that covers this part of the room picture, standing `depth` metres behind the open side; without a depth its lower edge stands on the floor. */
export function pieceInRoom(room: PaintedRoom, box: PictureBox, depth?: number): { position: [number, number, number]; width: number; height: number; depth: number } {
  const [left, top, wide, high] = box, low = top + high - 0.5;
  if (depth === undefined) {
    // Things on the back wall or higher than it have no place on the floor: they need a depth.
    const far = low > 0 ? H / 2 / (low * TALL) : Infinity; depth = (far - 1) * E;
    if (depth > D) throw new Error('This picture does not reach the floor of the room. Give its depth: how many metres behind the open side it stands.');
    // Something painted at a side wall reaches past that wall at its own depth: it comes nearer, until it stands inside.
    const free = (edge: number, room: number, picture: number) => (Math.abs(edge) > 1e-6 ? room / 2 / (Math.abs(edge) * picture) : Infinity);
    const inside = Math.min(free(left - 0.5, W, W), free(left + wide - 0.5, W, W), free(top - 0.5, H, TALL));
    depth = Math.max(0, Math.min(depth, (inside - 1) * E - 0.02));
  }
  const far = (E + depth) / E;
  // A hair above the floor, never in it.
  const y = Math.max(depth <= D ? 0.004 : -Infinity, H / 2 - low * TALL * far);
  return { position: inWorld(room, [(left + wide / 2 - 0.5) * W * far, y, D / 2 - depth]), width: wide * W * far * room.scale, height: high * TALL * far * room.scale, depth: depth * room.scale };
}
