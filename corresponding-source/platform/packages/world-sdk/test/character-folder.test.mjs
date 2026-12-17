import { mkdtemp, readdir, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createCharacterFolder } from '../character-folder.mjs';
import { createLiveStudioBridge } from '../live-studio-bridge.mjs';

let dir, store;
const recipe = (name, height = 1) => ({ version: 1, name, body: 'robot', shape: { height } });
beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'genvr-characters-')); store = createCharacterFolder({ configPath: join(dir, 'config.json'), suggested: join(dir, 'Characters') }); });
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

it('asks for the folder first, then keeps one folder per character with versions and a picture (A25)', async () => {
  expect(await store.state()).toEqual({ folder: null, suggested: join(dir, 'Characters') });
  await expect(store.save({ name: 'Nilo', recipe: recipe('Nilo') })).rejects.toThrow(/Choose where your characters live/);
  expect(await store.list()).toEqual([]);
  await store.choose({ folder: join(dir, 'Characters') });
  const first = await store.save({ name: 'Nilo', recipe: recipe('Nilo'), cover: 'data:image/png;base64,iVBORw0KGgo=' });
  expect(first.created).toBe(true);
  expect(first.avatar).toMatch(/^nilo-[a-f0-9]{6}$/);
  const again = await store.save({ name: 'Nilo', recipe: recipe('Nilo', 1.1) });
  expect(again).toEqual({ avatar: first.avatar, created: false });
  const [row] = await store.list();
  expect(row).toMatchObject({ avatar: first.avatar, name: 'Nilo', versions: 2, cover: 'data:image/png;base64,iVBORw0KGgo=' });
  expect(row.recipe.shape.height).toBe(1.1);
  expect((await readdir(join(dir, 'Characters', first.avatar))).sort()).toEqual(['character.json', 'cover.png', 'versions']);
});

it('autosave writes only changes; versions open; Undo goes back and a first save moves out of the list', async () => {
  await store.choose({ folder: join(dir, 'Characters') });
  const { avatar } = await store.save({ name: 'Amina', recipe: recipe('Amina') });
  expect(await store.save({ avatar, name: 'Amina', recipe: recipe('Amina'), kind: 'autosave' })).toMatchObject({ unchanged: true });
  await new Promise(resolve => setTimeout(resolve, 3));
  await store.save({ avatar, name: 'Amina', recipe: recipe('Amina', 0.9), kind: 'autosave' });
  const versions = await store.versions({ avatar });
  expect(versions.map(row => [row.kind, row.current])).toEqual([['autosave', true], ['saved', false]]);
  expect((await store.version({ avatar, version: versions[1].version })).recipe.shape.height).toBe(1);
  expect(await store.undo({ avatar })).toEqual({ avatar, forgotten: false });
  expect((await store.list())[0].recipe.shape.height).toBe(1);
  expect(await store.undo({ avatar })).toEqual({ avatar, forgotten: true });
  expect(await store.list()).toEqual([]);
  expect((await readdir(join(dir, 'Characters', '.forgotten'))).length).toBe(1);
});

it('refuses ids, versions and paths outside the folder', async () => {
  await store.choose({ folder: join(dir, 'Characters') });
  await expect(store.versions({ avatar: '../x' })).rejects.toThrow(/Unknown character/);
  await expect(store.version({ avatar: 'nilo-abcdef', version: '../../config' })).rejects.toThrow(/Unknown version/);
  await expect(store.save({ avatar: 'nobody-123456', name: 'X', recipe: recipe('X') })).rejects.toThrow(/Unknown character/);
  await expect(store.save({ name: ' ', recipe: recipe('X') })).rejects.toThrow(/needs a name/);
  await expect(store.choose({ folder: 'relative/path' })).rejects.toThrow(/full folder path/);
  // A hand-made folder whose file names another id is ignored.
  await mkdir(join(dir, 'Characters', 'fake-000000'), { recursive: true });
  await writeFile(join(dir, 'Characters', 'fake-000000', 'character.json'), JSON.stringify({ id: 'other', name: 'Fake', savedAt: 1, recipe: {} }));
  expect(await store.list()).toEqual([]);
});

it('only the Studio page chooses the folder through the bridge', async () => {
  const bridge = createLiveStudioBridge({ token: 't'.repeat(64), characters: store });
  const answer = (headers, body) => new Promise(resolve => {
    const req = (async function* () { yield Buffer.from(JSON.stringify(body)); })();
    Object.assign(req, { url: '/studio-bridge/characters', method: 'POST', headers: { host: '127.0.0.1:41529', authorization: 'Bearer ' + 't'.repeat(64), ...headers } });
    const res = { headersSent: false, status: 0, writeHead(status) { this.status = status; this.headersSent = true; }, end(text) { resolve({ status: this.status, body: JSON.parse(text) }); } };
    bridge.handle(req, res);
  });
  expect(await answer({}, { op: 'choose', folder: join(dir, 'Characters') })).toMatchObject({ status: 403 });
  expect(await answer({ origin: 'http://127.0.0.1:41529' }, { op: 'choose', folder: join(dir, 'Characters') })).toMatchObject({ status: 200 });
  expect(await answer({}, { op: 'state' })).toMatchObject({ status: 200, body: { result: { folder: join(dir, 'Characters') } } });
  expect(await answer({}, { op: 'reveal' })).toMatchObject({ status: 403 });
  expect(await answer({}, { op: 'remove' })).toMatchObject({ status: 400 });
  bridge.close();
});

it('cover picture, show in folder, forget and restore (A25b, A30)', async () => {
  const shown = [];
  store = createCharacterFolder({ configPath: join(dir, 'config.json'), suggested: join(dir, 'Characters'), reveal: async (path, isFile) => { shown.push([path, isFile]); } });
  await store.choose({ folder: join(dir, 'Characters') });
  const { avatar } = await store.save({ name: 'Nilo', recipe: recipe('Nilo'), cover: 'not a picture' });
  expect((await store.list())[0].cover).toBeUndefined();
  await store.cover({ avatar, cover: 'data:image/png;base64,iVBORw0KGgo=' });
  const [row] = await store.list();
  expect(row).toMatchObject({ cover: 'data:image/png;base64,iVBORw0KGgo=', versions: 1 });
  await expect(store.cover({ avatar, cover: 'data:text/html;base64,AAAA' })).rejects.toThrow(/small PNG or WebP/);
  await expect(store.cover({ avatar: 'nobody-123456', cover: 'data:image/png;base64,iVBORw0KGgo=' })).rejects.toThrow(/Unknown character/);
  await store.reveal({ avatar });
  await store.reveal();
  expect(shown).toEqual([[join(dir, 'Characters', avatar, 'character.json'), true], [join(dir, 'Characters'), false]]);
  const { kept } = await store.forget({ avatar });
  expect(await store.list()).toEqual([]);
  await expect(store.restore({ kept: '../evil-1234567890123' })).rejects.toThrow(/Nothing to restore/);
  expect(await store.restore({ kept })).toEqual({ avatar });
  expect((await store.list()).map(one => one.name)).toEqual(['Nilo']);
});
