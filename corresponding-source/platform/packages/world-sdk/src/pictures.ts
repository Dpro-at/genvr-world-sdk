import { z } from 'zod';
import { AVAILABLE_WORLD_STYLES, GenvrManifest, SIZE_TIERS, type CommandPayload, type WorldDocument, type WorldPackage } from '@genvr/contracts';
import { paintedRoom, pieceInRoom, roomMesh, PAINTED_ROOM, ROOM_PICTURE_PREFIX, type Mesh } from './room-picture.js';

/**
 * Own pictures in a world: a drawing stands in it as a flat piece, or covers a wall, the floor or the ceiling, or is
 * the whole room (see room-picture.ts).
 * Each one is an ordinary item of the world (a flat model with the picture on it, kept in the world's own `assets`),
 * so moving, turning, removing, Undo, saving and copying work as for every other item.
 */
export type PictureAsset = WorldPackage['assets'][number];
export const PICTURE_PREFIX = 'local.picture.';
/** One picture file; a world keeps at most 32 own files and this much for pictures in all. */
export const PICTURE_BYTES = 1.5 * 1024 * 1024;
export const PICTURES_TOTAL_BYTES = 16 * 1024 * 1024;
export const PICTURES_MAX = 32;
const PICTURE_SIDE = 4096;
/** A sheet of drawings for a figure that moves may be larger than a single picture. */
export const SHEET_BYTES = 4 * 1024 * 1024;

const metres = z.number().min(0.05).max(100);
/** The order in which drawings are shown; a number twice in a row holds that drawing longer. */
const Order = z.array(z.number().int().min(0).max(255)).min(1).max(600);
const Drawings = z.object({
  columns: z.number().int().min(1).max(16), rows: z.number().int().min(1).max(16),
  rest: Order.default([0]),
  plays: z.array(z.object({ name: z.string().trim().min(1).max(40), order: Order, /** The place in the order where something leaves the hand. */ release: z.number().int().min(0).max(599).optional() }).strict().refine((p) => p.release === undefined || p.release < p.order.length, 'release lies outside the order.')).max(16).default([]),
  fps: z.number().min(1).max(30).default(12),
  pause: z.tuple([z.number().min(0).max(600), z.number().min(0).max(600)]).default([8, 20]),
}).strict();
const Place = {
  name: z.string().trim().min(1).max(60),
  as: z.enum(['piece', 'wall', 'floor', 'ceiling', 'room']),
  /** Needed, except for a piece with `inRoom`. */
  width: metres.optional(),
  /** Height of a piece or wall, depth of a floor or ceiling. Absent: from the shape of the picture. */
  height: metres.optional(),
  x: z.number().default(0), y: z.number().optional(), z: z.number().default(0),
  faces: z.enum(['north', 'south', 'east', 'west']).default('north'),
  /** Metres one picture covers before it repeats (surfaces). Absent: the picture once. */
  repeat: metres.optional(),
  /** A hole for a window or door in a wall: metres from its left edge (seen from the front) and from its lower edge. */
  opening: z.object({ from: z.number().min(0), bottom: z.number().min(0), width: metres, height: metres }).strict().optional(),
  /** A figure that moves: the picture holds its whole drawings in a grid, counted from 0 at the top left. */
  drawings: Drawings.optional(),
  /** A piece that belongs into the room picture: the part of it that this picture covers, and how deep in the room it stands. */
  inRoom: z.object({ box: z.tuple([z.number().min(-1).max(2), z.number().min(-1).max(2), z.number().min(0.005).max(3), z.number().min(0.005).max(3)]).default([0, 0, 1, 1]), depth: z.number().min(-0.3).max(60).optional() }).strict().optional(),
  /** Takes the light of the world; absent: shows its own painted light. */
  lit: z.boolean().default(false),
  /** Hard edges for pixel art. */
  pixels: z.boolean().default(false),
};
/** What an agent sends: a file of the picture folder. The MCP process reads it. */
export const PlacePictureFile = z.object({ file: z.string().min(1).max(400), ...Place }).strict();
/** What a Studio or a session gets: the picture itself. */
export const PlacePicture = z.object({ picture: z.string().max(Math.ceil(SHEET_BYTES / 3) * 4 + 4).regex(/^[A-Za-z0-9+/]+={0,2}$/), ...Place }).strict();
export type PlacePicture = z.infer<typeof PlacePicture>;

const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
export function toBase64(bytes: Uint8Array): string {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}

/** Type and size, read from the file itself: a name or a claimed type is never believed. */
export function pictureInfo(bytes: Uint8Array): { type: 'image/png' | 'image/jpeg' | 'image/webp'; width: number; height: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const word = (at: number) => (at + 4 <= bytes.length ? String.fromCharCode(...bytes.subarray(at, at + 4)) : '');
  const checked = (type: 'image/png' | 'image/jpeg' | 'image/webp', width: number, height: number) => {
    if (width < 1 || height < 1 || width > PICTURE_SIDE || height > PICTURE_SIDE) throw new Error(`A picture may be at most ${PICTURE_SIDE} pixels wide and high.`);
    return { type, width, height };
  };
  if (bytes.length >= 24 && view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a && word(12) === 'IHDR')
    return checked('image/png', view.getUint32(16), view.getUint32(20));
  if (bytes.length >= 30 && word(0) === 'RIFF' && word(8) === 'WEBP') {
    if (word(12) === 'VP8X') return checked('image/webp', 1 + (view.getUint32(24, true) & 0xffffff), 1 + (view.getUint32(26, true) >>> 8));
    if (word(12) === 'VP8L') { const bits = view.getUint32(21, true); return checked('image/webp', 1 + (bits & 0x3fff), 1 + ((bits >>> 14) & 0x3fff)); }
    if (word(12) === 'VP8 ') return checked('image/webp', view.getUint16(26, true) & 0x3fff, view.getUint16(28, true) & 0x3fff);
  }
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8)
    for (let at = 2; at + 9 < bytes.length;) {
      if (bytes[at] !== 0xff) break;
      const mark = bytes[at + 1]!;
      if (mark === 0xff) { at++; continue; }
      if (mark >= 0xc0 && mark <= 0xcf && mark !== 0xc4 && mark !== 0xc8 && mark !== 0xcc) return checked('image/jpeg', view.getUint16(at + 7), view.getUint16(at + 5));
      at += 2 + view.getUint16(at + 2);
    }
  throw new Error('The picture must be a PNG, JPEG or WebP file.');
}

/** Left, bottom, right, top of a part, as shares of the whole. */
type Area = readonly [number, number, number, number];
/** The wall around its opening: below, above, left and right of it; parts without a size are left out. */
function around(hole: NonNullable<PlacePicture['opening']>, width: number, height: number): Area[] {
  const l = hole.from / width, r = (hole.from + hole.width) / width, b = hole.bottom / height, t = (hole.bottom + hole.height) / height;
  if (r > 1.0001 || t > 1.0001) throw new Error('The opening must lie inside the wall.');
  return ([[0, 0, 1, b], [0, t, 1, 1], [0, b, l, t], [r, b, 1, t]] as Area[]).filter(([x, y, X, Y]) => X - x > 0.0001 && Y - y > 0.0001);
}

/** A flat piece or surface of one metre by one metre, upright, or lying as a floor or ceiling. */
function flatMesh(as: PlacePicture['as'], [u, v]: readonly [number, number], areas: readonly Area[]): Mesh {
  const lying = as === 'floor' || as === 'ceiling';
  const flat = areas.flatMap(([l, b, r, t]) => [[l, b], [r, b], [r, t], [l, t]] as const);
  const normal = !lying ? [0, 0, 1] : as === 'floor' ? [0, 1, 0] : [0, -1, 0];
  return { positions: flat.flatMap(([a, b]) => (!lying ? [a - 0.5, b, 0] : as === 'floor' ? [a - 0.5, 0, 0.5 - b] : [a - 0.5, 0, b - 0.5])),
    normals: flat.flatMap(() => normal), uvs: flat.flatMap(([a, b]) => [a * u, (1 - b) * v]), order: areas.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((n) => n + i * 4)) };
}
/** A model with the picture on it. */
function pictureModel(picture: Uint8Array, type: string, as: PlacePicture['as'], look: Pick<PlacePicture, 'lit' | 'pixels' | 'drawings'>, mesh: Mesh): Uint8Array {
  const { positions } = mesh, numbers = new Float32Array([...positions, ...mesh.normals, ...mesh.uvs]), order = new Uint16Array(mesh.order);
  const side = (axis: number) => positions.filter((_, i) => i % 3 === axis).map(Math.fround), cut = as === 'piece' || as === 'room', wrap = as === 'piece' ? 33071 : as === 'room' ? 33648 : 10497;
  const n = positions.length / 3, at = [0, n * 12, n * 24, n * 32, n * 32 + order.byteLength] as const;
  const bin = new Uint8Array(Math.ceil((numbers.byteLength + order.byteLength + picture.length) / 4) * 4);
  bin.set(new Uint8Array(numbers.buffer), 0); bin.set(new Uint8Array(order.buffer), at[3]); bin.set(picture, at[4]);
  const extensions = [...(look.lit ? [] : ['KHR_materials_unlit']), ...(type === 'image/webp' ? ['EXT_texture_webp'] : [])];
  const json = {
    asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
    ...(extensions.length ? { extensionsUsed: extensions } : {}), ...(type === 'image/webp' ? { extensionsRequired: ['EXT_texture_webp'] } : {}),
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 }] }],
    materials: [{ ...(look.drawings ? { extras: { genvrDrawings: look.drawings } } : {}), pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 1 },
      // Cut out at the drawing's edge (in a room: its window): never sorted, so many pieces behind each other stay right.
      ...(cut ? { alphaMode: 'MASK', alphaCutoff: 0.5, doubleSided: true } : {}),
      ...(look.lit ? {} : { extensions: { KHR_materials_unlit: {} } }) }],
    textures: [type === 'image/webp' ? { sampler: 0, extensions: { EXT_texture_webp: { source: 0 } } } : { sampler: 0, source: 0 }],
    samplers: [look.pixels ? { magFilter: 9728, minFilter: 9984, wrapS: 10497, wrapT: 10497 } : { magFilter: 9729, minFilter: 9987, wrapS: wrap, wrapT: wrap }],
    images: [{ bufferView: 4, mimeType: type }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: n, type: 'VEC3', min: [0, 1, 2].map((i) => Math.min(...side(i))), max: [0, 1, 2].map((i) => Math.max(...side(i))) },
      { bufferView: 1, componentType: 5126, count: n, type: 'VEC3' }, { bufferView: 2, componentType: 5126, count: n, type: 'VEC2' }, { bufferView: 3, componentType: 5123, count: order.length, type: 'SCALAR' }],
    bufferViews: at.map((byteOffset, i) => ({ buffer: 0, byteOffset, byteLength: (at[i + 1] ?? byteOffset + picture.length) - byteOffset })),
    buffers: [{ byteLength: bin.length }],
  };
  const text = new TextEncoder().encode(JSON.stringify(json)), head = new Uint8Array(Math.ceil(text.length / 4) * 4).fill(32); head.set(text);
  const out = new Uint8Array(28 + head.length + bin.length), view = new DataView(out.buffer);
  view.setUint32(0, 0x46546c67, true); view.setUint32(4, 2, true); view.setUint32(8, out.length, true);
  view.setUint32(12, head.length, true); view.setUint32(16, 0x4e4f534a, true); out.set(head, 20);
  view.setUint32(20 + head.length, bin.length, true); view.setUint32(24 + head.length, 0x004e4942, true); out.set(bin, 28 + head.length);
  return out;
}

export const tooLarge = (sheet: boolean) => `A ${sheet ? 'sheet of drawings may be at most 4' : 'picture may be at most 1.5'} MB. Make it smaller first.`;

export interface PictureHost {
  world: WorldDocument;
  assets: readonly PictureAsset[];
  heightAt(x: number, z: number): number;
  /** Floors under a roof, as `VoxelData.roofedFloors` gives them: there the highest block is the roof. */
  /** Takes away the empty white room of a new wallpaper; empty when it is gone or was changed. */
  whiteRoom?(): CommandPayload[];
  roofedFloors(): ReadonlyArray<{ minX: number; maxX: number; minZ: number; maxZ: number; floor: number }>;
}
const TURNS = { south: 0, east: 90, north: 180, west: 270 } as const;
const round = (n: number) => Math.round(n * 1000) / 1000;

/** Checks a picture and works out its item: a new file for the world (null when it is there already) and the commands that place it, one step of Undo. */
export async function planPicture(input: unknown, host: PictureHost): Promise<{ asset: PictureAsset | null; commands: CommandPayload[]; instanceId: string; size: [number, number]; at: [number, number, number] }> {
  const { width: asked, ...given } = PlacePicture.parse(input), room = given.inRoom ? paintedRoom(host.world) : null;
  if (given.inRoom && given.as !== 'piece') throw new Error('Only a piece can stand in the room picture.');
  if (given.inRoom && !room) throw new Error('There is no room picture in this world yet. Place it first (as "room").');
  const inside = room && given.inRoom ? pieceInRoom(room, given.inRoom.box, given.inRoom.depth) : null;
  if (!inside && asked === undefined && given.as !== 'room') throw new Error('Give the real width in metres.');
  const args = { ...given, ...(inside ? { x: inside.position[0], y: inside.position[1], z: inside.position[2], height: inside.height } : {}), width: inside?.width ?? asked ?? PAINTED_ROOM.width }, bytes = fromBase64(args.picture);
  const large = Boolean(args.drawings) || args.as === 'room';
  if (bytes.length > (large ? SHEET_BYTES : PICTURE_BYTES)) throw new Error(tooLarge(large));
  const info = pictureInfo(bytes), half = SIZE_TIERS[host.world.sizeTier].sideMeters / 2;
  if (Math.abs(args.x) > half || Math.abs(args.z) > half) throw new Error(`(${args.x}, ${args.z}) is outside the place.`);
  if (args.as === 'ceiling' && args.y === undefined) throw new Error('Give y for a ceiling: the height of its underside.');
  if (args.as === 'piece' && args.repeat !== undefined) throw new Error('A piece shows its picture once; repeat is for a wall, floor or ceiling.');
  const sheet = args.drawings, whole = args.as === 'room';
  if (whole && (args.repeat !== undefined || args.opening || args.height !== undefined)) throw new Error('A room picture needs only its width; its window is where the picture is transparent.');
  if (whole && Math.abs(info.width / info.height - 16 / 9) > 0.03) throw new Error('A room picture must be 16:9.');
  if (sheet) {
    if (args.as !== 'piece') throw new Error('Only a piece can have drawings that move.');
    if (info.width % sheet.columns || info.height % sheet.rows) throw new Error(`${info.width} x ${info.height} pixels do not divide evenly into ${sheet.columns} columns and ${sheet.rows} rows.`);
    if (sheet.pause[1] < sheet.pause[0]) throw new Error('pause needs the shortest rest first, then the longest.');
    const last = sheet.columns * sheet.rows - 1, wrong = [sheet.rest, ...sheet.plays.map((p) => p.order)].flat().find((n) => n > last);
    if (wrong !== undefined) throw new Error(`There is no drawing ${wrong}; the last one of this sheet is ${last}.`);
  }
  // The shape of one drawing, not of the whole sheet.
  const shape = (info.height / (sheet?.rows ?? 1)) / (info.width / (sheet?.columns ?? 1));
  const height = whole ? round(args.width * PAINTED_ROOM.height / PAINTED_ROOM.width) : args.height ?? round(Math.max(0.05, Math.min(100, args.width * shape)));
  const tileHeight = args.repeat === undefined ? 0 : args.repeat * info.height / info.width;
  const repeat: [number, number] = sheet ? [1 / sheet.columns, 1 / sheet.rows] : args.repeat === undefined ? [1, 1] : [round(args.width / args.repeat), round(height / tileHeight)];
  if (args.opening && args.as !== 'wall') throw new Error('Only a wall can have an opening.');
  const areas = args.opening ? around(args.opening, args.width, height) : [[0, 0, 1, 1] as const];
  if (!areas.length) throw new Error('The opening covers the whole wall.');
  const model = pictureModel(bytes, info.type, args.as, args, whole ? roomMesh() : flatMesh(args.as, repeat, areas));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', model as BufferSource));
  const id = (whole ? ROOM_PICTURE_PREFIX : PICTURE_PREFIX) + [...digest.subarray(0, 12)].map((b) => b.toString(16).padStart(2, '0')).join('');
  let asset: PictureAsset | null = null;
  if (!host.assets.some((a) => a.id === id)) {
    if (host.assets.length >= PICTURES_MAX) throw new Error(`This world has ${PICTURES_MAX} own files already, the most it can hold. Pictures that no longer stand in it are cleared when it is opened again.`);
    const used = host.assets.filter((a) => a.id.startsWith(PICTURE_PREFIX)).reduce((sum, a) => sum + a.files.reduce((n, f) => n + f.data.length * 0.75, 0), 0);
    if (used + model.length > PICTURES_TOTAL_BYTES) throw new Error('The pictures of this world would be larger than 16 MB together. Use smaller ones.');
    asset = { id, manifest: GenvrManifest.parse({
      schemaVersion: 1, id, name: args.name, version: '1.0.0', type: 'model', category: '3d-models', subcategory: 'pictures', styles: [...AVAILABLE_WORLD_STYLES],
      author: { id: 'local.owner', name: 'Owner' }, source: 'user', license: 'private', price: { type: 'free' }, entry: { model: 'picture.glb' },
      physics: { collider: 'none', floats: true }, budget: { triangles: whole ? 5122 : areas.length * 2, textureMB: round(info.width * info.height * 4 * 1.34 / 1048576), mobileReady: true }, trainingConsent: false,
    }), files: [{ path: 'picture.glb', contentType: 'model/gltf-binary', data: toBase64(model) }] };
  }
  const under = host.roofedFloors().find((r) => args.x >= r.minX && args.x <= r.maxX && args.z >= r.minZ && args.z <= r.maxZ);
  const ground = args.y ?? under?.floor ?? host.heightAt(args.x, args.z);
  // A surface lies a centimetre before what it covers; otherwise the two flicker through each other.
  const yaw = inside ? room!.yaw : TURNS[args.faces] * Math.PI / 180, off = args.as === 'wall' ? 0.01 : 0;
  const at: [number, number, number] = [round(args.x + Math.sin(yaw) * off), round(ground + (args.as === 'floor' || whole ? 0.01 : args.as === 'ceiling' ? -0.01 : 0)), round(args.z + Math.cos(yaw) * off)];
  const instanceId = `item.${crypto.randomUUID().slice(0, 13)}`;
  const command: CommandPayload = { type: 'place_item', params: { instanceId, itemId: id, name: args.name, position: at, rotation: [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)],
    scale: whole ? [args.width / PAINTED_ROOM.width, args.width / PAINTED_ROOM.width, args.width / PAINTED_ROOM.width] : args.as === 'floor' || args.as === 'ceiling' ? [args.width, 1, height] : [round(args.width), round(height), 1], floats: true } };
  // The picture is the room now: the white one it was planned in and an older picture make room for it.
  const cleared: CommandPayload[] = whole ? [...(host.whiteRoom?.() ?? []), ...host.world.instances.filter((i) => i.itemId.startsWith(ROOM_PICTURE_PREFIX)).map((i) => ({ type: 'remove_item' as const, params: { instanceId: i.instanceId } }))] : [];
  return { asset, commands: [...cleared, command], instanceId, size: [round(args.width), round(height)], at };
}
export const pictureAnswer = (name: string, plan: Awaited<ReturnType<typeof planPicture>>) =>
  `Placed the picture "${name}" as ${plan.instanceId}, ${plan.size[0]} m wide and ${plan.size[1]} m high, at (${plan.at.join(', ')}). move_item and remove_items work on it.`;

/** Pictures that stand nowhere any more. Only for a world that was just opened: before that, Undo may still need them. */
export function withoutUnusedPictures<T extends { assets: PictureAsset[]; world: { instances: ReadonlyArray<{ itemId: string }> }; worlds?: { list: ReadonlyArray<{ world?: { instances: ReadonlyArray<{ itemId: string }> } | undefined }> } | undefined }>(project: T): T {
  const used = new Set([project.world, ...(project.worlds?.list ?? []).map((row) => row.world)].flatMap((w) => w?.instances ?? []).map((i) => i.itemId));
  const assets = project.assets.filter((a) => !a.id.startsWith(PICTURE_PREFIX) || used.has(a.id));
  return assets.length === project.assets.length ? project : { ...project, assets };
}
