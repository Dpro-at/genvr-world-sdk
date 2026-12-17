import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createCharacterFolder, zipFiles } from '../character-folder.mjs';

let dir, store, avatar;
const PNG = 'data:image/png;base64,iVBORw0KGgo=';
/** A tiny GLB: the magic, version 2, the length. */
const glb = (size) => { const b = Buffer.alloc(size); b.writeUInt32LE(0x46546c67, 0); b.writeUInt32LE(2, 4); b.writeUInt32LE(size, 8); return b; };
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'genvr-export-'));
  store = createCharacterFolder({ configPath: join(dir, 'config.json'), suggested: join(dir, 'Characters') });
  await store.choose({ folder: join(dir, 'Characters') });
  ({ avatar } = await store.save({ name: 'Nilo', recipe: { version: 1, name: 'Nilo', body: 'robot', shape: { height: 1 } }, cover: PNG }));
});
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

it('keeps a model sent in parts and a view picture in the character folder (A25)', async () => {
  const bytes = glb(3000), text = bytes.toString('base64'), cut = 2000; // a whole number of 4-letter groups
  expect(await store.keep({ avatar, kind: 'model', name: 'nilo-full', data: text.slice(0, cut), part: 0, parts: 2 })).toEqual({ received: 1, parts: 2 });
  expect(await store.keep({ avatar, kind: 'model', name: 'nilo-full', data: text.slice(cut), part: 1, parts: 2 })).toEqual({ file: `${avatar}/export/nilo-full.glb`, bytes: 3000 });
  expect(Buffer.compare(await readFile(join(dir, 'Characters', avatar, 'export', 'nilo-full.glb')), bytes)).toBe(0);
  expect(await readdir(join(dir, 'Characters', avatar, 'export'))).toEqual(['nilo-full.glb']);
  expect(await store.keep({ avatar, kind: 'view', name: 'front-full', data: PNG })).toMatchObject({ file: `${avatar}/views/front-full.png` });
});

it('refuses what is not a model, a bad name, an unknown character and parts out of order', async () => {
  const text = glb(100).toString('base64');
  await expect(store.keep({ avatar, kind: 'model', name: 'x', data: Buffer.from('not a model at all!!!').toString('base64') })).rejects.toThrow(/not a GLB/);
  await expect(store.keep({ avatar, kind: 'model', name: '../up', data: text })).rejects.toThrow(/a-z, 0-9/);
  await expect(store.keep({ avatar: 'nobody-abcdef', kind: 'model', name: 'x', data: text })).rejects.toThrow(/Unknown character/);
  await expect(store.keep({ avatar, kind: 'model', name: 'late', data: text, part: 1, parts: 2 })).rejects.toThrow(/out of order/);
  await expect(store.keep({ avatar, kind: 'view', name: 'x', data: 'data:image/jpeg;base64,AAAA' })).rejects.toThrow(/PNG/);
  await expect(store.keep({ avatar, kind: 'script', name: 'x', data: text })).rejects.toThrow(/Unknown kind/);
});

it('packs the recipe, cover, views and models into one ZIP that unzip reads', async () => {
  await store.keep({ avatar, kind: 'model', name: 'nilo-light', data: glb(500).toString('base64') });
  await store.keep({ avatar, kind: 'view', name: 'side-full', data: PNG });
  const packed = await store.pack({ avatar });
  expect(packed.file).toBe(`${avatar}/export/nilo.zip`);
  expect(packed.files).toEqual(['nilo.character.json', 'cover.png', 'views/side-full.png', 'export/nilo-light.glb']);
  const zip = join(dir, 'Characters', avatar, 'export', 'nilo.zip');
  expect(execFileSync('unzip', ['-t', zip]).toString()).toMatch(/No errors detected/);
  expect(JSON.parse(execFileSync('unzip', ['-p', zip, 'nilo.character.json']).toString())).toMatchObject({ name: 'Nilo' });
});

it('writes a ZIP of its own: stored or deflated, names in UTF-8', async () => {
  const zip = zipFiles([{ name: 'a.txt', data: Buffer.from('x'.repeat(5000)) }, { name: 'ö.bin', data: Buffer.from([1, 2, 3]) }], new Date(2026, 11, 17));
  const path = join(dir, 'own.zip');
  await writeFile(path, zip);
  expect(execFileSync('unzip', ['-t', path]).toString()).toMatch(/No errors detected/);
  expect(zip.length).toBeLessThan(5000);
});
