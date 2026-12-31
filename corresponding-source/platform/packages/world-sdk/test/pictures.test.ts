import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { WorldSession } from '../src/session.js';
import { PICTURE_PREFIX, pictureInfo, planPicture, toBase64, withoutUnusedPictures } from '../src/pictures.js';
import { createWork } from '../src/studio-project.js';
import { paintedView, roomMesh } from '../src/room-picture.js';
import { applyCommand, createWorldState, removeWhiteRoom } from '@genvr/world';

const crc = (b: Uint8Array) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return ~c >>> 0; };
const chunk = (name: string, data: Uint8Array) => { const body = Buffer.concat([Buffer.from(name), data]), out = Buffer.alloc(body.length + 8); out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc(body), out.length - 4); return out; };
const png = (w: number, h: number, shade = 200) => { const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8);
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 4, shade)]); return new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(Buffer.concat(Array(h).fill(row)))), chunk('IEND', Buffer.alloc(0))])); };
const shelf = { picture: toBase64(png(20, 40)), name: 'Shelf', as: 'piece', width: 1, x: 1, z: 2 };
const model = (data: string) => { const b = Buffer.from(data, 'base64'), length = b.readUInt32LE(12); expect(b.readUInt32LE(8)).toBe(b.length); return JSON.parse(b.subarray(20, 20 + length).toString()); };

describe('own pictures in a world', () => {
  it('stands as a piece in its own shape, in one step of Undo, and is saved with the world', async () => {
    const session = WorldSession.create();
    expect(await session.placePicture(shelf)).toMatch(/1 m wide and 2 m high/);
    const [item] = session.world.instances;
    expect(item!.itemId.startsWith(PICTURE_PREFIX)).toBe(true);
    expect(item!.transform.scale).toEqual([1, 2, 1]);
    const again = new WorldSession(session.serialize());
    expect((await again.itemPackage(item!.itemId))!.files[0]!.url).toMatch(/^data:model\/gltf-binary;base64,/);
    session.undo(); expect(session.world.instances).toHaveLength(0); expect(session.export().assets).toHaveLength(0);
    session.redo(); expect(session.world.instances).toHaveLength(1); expect(session.export().assets).toHaveLength(1);
  });
  it('keeps one file for the same picture and shows its painted light, cut out', async () => {
    const session = WorldSession.create();
    await session.placePicture(shelf); await session.placePicture({ ...shelf, x: -2, width: 0.5 });
    const { assets } = session.export(); expect(assets).toHaveLength(1);
    const made = model(assets[0]!.files[0]!.data);
    expect(made.materials[0]).toMatchObject({ alphaMode: 'MASK', doubleSided: true, extensions: { KHR_materials_unlit: {} } });
    await session.placePicture({ ...shelf, lit: true });
    expect(model(session.export().assets[1]!.files[0]!.data).materials[0].extensions).toBeUndefined();
  });
  it('covers a wall a little before it, a floor lying down and a ceiling at its height', async () => {
    const session = WorldSession.create(), at = async (more: object) => { await session.placePicture({ ...shelf, x: 0, z: 0, width: 6, height: 3, y: 0, ...more }); return session.world.instances.at(-1)!.transform; };
    expect((await at({ as: 'wall', faces: 'north', repeat: 1 })).position[2]).toBeLessThan(0);
    expect((await at({ as: 'wall', faces: 'east', repeat: 1 })).position[0]).toBeGreaterThan(0);
    expect((await at({ as: 'floor', repeat: 1 })).scale).toEqual([6, 1, 3]);
    expect((await at({ as: 'ceiling', y: 3 })).position[1]).toBeLessThan(3);
    await at({ as: 'wall', opening: { from: 2, bottom: 1, width: 2, height: 1 } });
    expect(model(session.export().assets.at(-1)!.files[0]!.data).accessors.map((a: { count: number }) => a.count)).toEqual([16, 16, 16, 24]);
    await expect(at({ as: 'wall', opening: { from: 5, bottom: 1, width: 2, height: 1 } })).rejects.toThrow(/inside/);
    await expect(at({ opening: { from: 2, bottom: 1, width: 2, height: 1 } })).rejects.toThrow(/Only a wall/);
    await expect(session.placePicture({ ...shelf, as: 'ceiling' })).rejects.toThrow(/Give y/);
    await expect(session.placePicture({ ...shelf, repeat: 1 })).rejects.toThrow(/once/);
  });
  it('keeps the drawings of a figure that moves, in the shape of one drawing', async () => {
    const session = WorldSession.create(), sheet = { ...shelf, picture: toBase64(png(80, 60)), name: 'Cat', width: 1, drawings: { columns: 4, rows: 2, plays: [{ name: 'stretch', order: [0, 1, 1, 7, 0] }] } };
    expect(await session.placePicture(sheet)).toMatch(/1 m wide and 1.5 m high/);
    const made = model(session.export().assets[0]!.files[0]!.data);
    expect(made.materials[0].extras.genvrDrawings).toEqual({ columns: 4, rows: 2, rest: [0], plays: sheet.drawings.plays, fps: 12, pause: [8, 20] });
    await expect(session.placePicture({ ...sheet, drawings: { columns: 3, rows: 2 } })).rejects.toThrow(/evenly/);
    await expect(session.placePicture({ ...sheet, drawings: { columns: 4, rows: 2, rest: [8] } })).rejects.toThrow(/no drawing 8/);
    await expect(session.placePicture({ ...sheet, as: 'wall' })).rejects.toThrow(/Only a piece/);
    await expect(session.placePicture({ ...sheet, drawings: { columns: 4, rows: 2, pause: [9, 2] } })).rejects.toThrow(/shortest/);
  });
  it('makes a room from one picture that looks like the picture, in the place of the white room', async () => {
    const wide = { picture: toBase64(png(160, 90)), name: 'Room', as: 'room' };
    for (const style of ['voxel', 'blocky'] as const) {
      const made = createWork({ kind: 'game', title: 'Room', style, starter: 'empty', sizeTier: 'compact', room: { size: 6 } }), state = createWorldState(structuredClone(made.world), made.terrainChunks);
      const host = { world: state.doc, assets: [], heightAt: (x: number, z: number) => state.voxels ? state.voxels.surfaceHeight(x, z) : state.terrain.heightAt(x, z), roofedFloors: () => state.voxels?.roofedFloors() ?? [], whiteRoom: () => removeWhiteRoom(state) };
      const ground = host.roofedFloors()[0]?.floor ?? state.terrain.heightAt(0, 0), plan = await planPicture({ ...wide, width: 6 }, host);
      for (const command of plan.commands) applyCommand(state, command, { isKnownItem: () => true } as never);
      expect(state.doc.walls).toHaveLength(0); expect(state.doc.instances.map(i => i.name)).toEqual(['Room']); expect(removeWhiteRoom(state)).toEqual([]);
      expect(state.voxels?.roofedFloors() ?? []).toEqual([]);
      const view = paintedView(state.doc)!, s = 6 / 5.2; expect(view.position[0]).toBeCloseTo(0, 6); expect(view.position[1]).toBeCloseTo(ground + 0.01 + 1.45 * s, 2); expect(view.position[2]).toBeCloseTo(-(1.9 + 4.4) * s, 3); expect(view.target[2]).toBeCloseTo(1.9 * s, 3); expect(view.fov).toBeCloseTo(36.78, 1);
    }
    // Every point of the shell lies in the picture where the painter saw it.
    const { positions, uvs } = roomMesh(); for (let i = 0; i < positions.length / 3; i++) { const [x, y, z] = positions.slice(i * 3), far = 1.9 + 4.4 - z!; expect(uvs[i * 2]).toBeCloseTo(0.5 + x! / far * 4.4 / 5.2, 9); expect(uvs[i * 2 + 1]).toBeCloseTo(0.5 - (y! - 1.45) / far * 4.4 / 2.925, 9); }
  });
  it('puts a piece on its spot of the room picture, at its own depth', async () => {
    const session = WorldSession.create(), piece = { picture: toBase64(png(40, 40)), name: 'Person', as: 'piece' };
    await expect(session.placePicture({ ...piece, inRoom: {} })).rejects.toThrow(/no room picture/); await expect(session.placePicture(piece)).rejects.toThrow(/real width/);
    await session.placePicture({ picture: toBase64(png(160, 90)), name: 'Room', as: 'room' });
    await expect(session.placePicture({ picture: toBase64(png(90, 90)), name: 'Room', as: 'room' })).rejects.toThrow(/16:9/);
    const view = paintedView(session.world)!, seen = ([x, y, z]: number[]) => { const far = z! - view.position[2]; return [0.5 - (x! - view.position[0]) / far * 4.4 / 5.2, 0.5 - (y! - view.position[1]) / far * 4.4 / 2.925]; };
    for (const inRoom of [{ box: [0.1, 0.4, 0.2, 0.5] }, { box: [0.3, 0.2, 0.4, 0.4], depth: 7 }] as const) {
      await session.placePicture({ ...piece, inRoom }); const { position: [x, y, z], scale } = session.world.instances.at(-1)!.transform, [l, t, w, h] = inRoom.box;
      // East is on the left of the picture.
      const [left, bottom] = seen([x + scale[0] / 2, y, z]), [right, top] = seen([x - scale[0] / 2, y + scale[1], z]);
      expect(left).toBeCloseTo(l, 2); expect(right).toBeCloseTo(l + w, 2); expect(top).toBeCloseTo(t, 2); expect(bottom).toBeCloseTo(t + h, 2);
    }
    await expect(session.placePicture({ ...piece, inRoom: { box: [0.4, 0.1, 0.1, 0.2] } })).rejects.toThrow(/depth/);
    // Painted at the side wall: it comes nearer until it stands inside the room, and still covers its part of the picture.
    await session.placePicture({ ...piece, inRoom: { box: [0.8, 0.5, 0.18, 0.4] } }); const side = session.world.instances.at(-1)!.transform; expect(Math.abs(side.position[0]) + side.scale[0] / 2).toBeLessThanOrEqual(2.6); expect(seen([side.position[0] - side.scale[0] / 2, side.position[1], side.position[2]])[0]).toBeCloseTo(0.98, 2);
    await session.placePicture({ picture: toBase64(png(160, 90, 90)), name: 'Room 2', as: 'room' }); expect(session.world.instances.filter(i => i.itemId.startsWith('local.picture.room.'))).toHaveLength(1);
  });
  it('stands on the floor of a Voxel room, not on its roof', async () => {
    const made = createWork({ kind: 'game', title: 'Room', style: 'voxel', starter: 'empty', sizeTier: 'compact', room: { size: 6 } }), { voxels } = createWorldState(structuredClone(made.world), made.terrainChunks);
    const plan = await planPicture({ ...shelf, x: 0.5, z: 1 }, { world: made.world, assets: [], heightAt: (x, z) => voxels!.surfaceHeight(x, z), roofedFloors: () => voxels!.roofedFloors() });
    expect(plan.at[1]).toBe(voxels!.roofedFloors()[0]!.floor);
  });
  it('believes the file, not its name, and refuses what is not a small picture', async () => {
    expect(pictureInfo(png(20, 40))).toEqual({ type: 'image/png', width: 20, height: 40 });
    const session = WorldSession.create(), text = toBase64(new TextEncoder().encode('<svg onload="x"></svg> long enough to be read'));
    await expect(session.placePicture({ ...shelf, picture: text })).rejects.toThrow(/PNG, JPEG or WebP/);
    const huge = png(20, 40); new DataView(huge.buffer).setUint32(16, 5000);
    expect(() => pictureInfo(huge)).toThrow(/4096/);
    await expect(session.placePicture({ ...shelf, x: 9999 })).rejects.toThrow(/outside/);
    expect(session.export().assets).toHaveLength(0);
  });
  it('holds 32 own files, and clears the ones that stand nowhere when a world is opened', async () => {
    const session = WorldSession.create();
    for (let i = 0; i < 32; i++) await session.placePicture({ ...shelf, picture: toBase64(png(2, 2, i)) });
    await expect(session.placePicture({ ...shelf, picture: toBase64(png(3, 3)) })).rejects.toThrow(/32/);
    const { assets } = session.export(), world = session.world; world.instances = world.instances.slice(0, 3);
    const other = { instances: [{ itemId: assets[9]!.id }] };
    expect(withoutUnusedPictures({ assets, world, worlds: { list: [{ world: other }] } }).assets.map(a => a.id)).toEqual([0, 1, 2, 9].map(i => assets[i]!.id));
  });
});
