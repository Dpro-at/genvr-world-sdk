import { appendFile, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join, relative, resolve, isAbsolute } from 'node:path';
import { randomBytes } from 'node:crypto';
import { deflateRawSync } from 'node:zlib';
import { execFile } from 'node:child_process';

/**
 * Characters saved in the Avatar editor, kept as files on this computer (board A25/A25b).
 *
 * <folder>/<id>/character.json   the newest version: { id, name, savedAt, recipe }
 * <folder>/<id>/cover.webp|png   the picture shown in My characters (optional)
 * <folder>/<id>/versions/<time>-<kind>.json   every saved state, kind = saved | autosave
 * <folder>/<id>/views/<view>.png         pictures from fixed cameras (Take pictures, board A25b)
 * <folder>/<id>/export/<name>.glb|zip    Export character and the project ZIP (board A25); they stay on this computer
 *
 * The folder is chosen once by the owner (`choose`, only from the Studio page). Undo of a first save moves the
 * character into <folder>/.forgotten instead of deleting it.
 */
const ID = /^[a-z0-9-]{1,80}$/;
const VERSION = /^\d{13}-(saved|autosave)\.json$/;
const MAX_RECIPE = 256 * 1024, MAX_COVER = 270_000, MAX_VERSIONS = 60, MAX_CHARACTERS = 500;
const FILE_NAME = /^[a-z0-9][a-z0-9-]{0,59}$/;
/** A model comes as base64 in parts (one Studio message carries 16 MB); the whole model, like an imported body, 64 MB. */
const MAX_MODEL = 64 * 1024 * 1024, MAX_PART = 8 * 1024 * 1024, MAX_PARTS = 12, MAX_VIEW = 3 * 1024 * 1024, MAX_PACK = 256 * 1024 * 1024;

const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = bytes => { let c = 0xffffffff; for (const b of bytes) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

/**
 * A ZIP file of named entries (our own small writer: deflate when it is smaller, else stored; UTF-8 names).
 * @param {Array<{ name: string, data: Buffer }>} entries
 */
export function zipFiles(entries, when = new Date()) {
  const time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1);
  const date = ((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
  const parts = [], central = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const packed = deflateRawSync(data, { level: 6 });
    const deflate = packed.length < data.length;
    const body = deflate ? packed : data, nameBytes = Buffer.from(name, 'utf8'), crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(deflate ? 8 : 0, 8);
    local.writeUInt16LE(time, 10); local.writeUInt16LE(date, 12); local.writeUInt32LE(crc, 14); local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(data.length, 22); local.writeUInt16LE(nameBytes.length, 26); local.writeUInt16LE(0, 28);
    const head = Buffer.alloc(46);
    head.writeUInt32LE(0x02014b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(20, 6); head.writeUInt16LE(0x0800, 8); head.writeUInt16LE(deflate ? 8 : 0, 10);
    head.writeUInt16LE(time, 12); head.writeUInt16LE(date, 14); head.writeUInt32LE(crc, 16); head.writeUInt32LE(body.length, 20); head.writeUInt32LE(data.length, 24);
    head.writeUInt16LE(nameBytes.length, 28); head.writeUInt32LE(offset, 42);
    parts.push(local, nameBytes, body);
    central.push(head, nameBytes);
    offset += 30 + nameBytes.length + body.length;
  }
  const directory = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, directory, end]);
}

/** Shows a file or folder in Finder / Explorer / the file manager (Show in folder). */
function showInFileManager(path, isFile) {
  const [command, args] = process.platform === 'darwin' ? ['open', isFile ? ['-R', path] : [path]]
    : process.platform === 'win32' ? ['explorer.exe', isFile ? [`/select,${path}`] : [path]]
    : ['xdg-open', [isFile ? dirname(path) : path]];
  return new Promise(done => { execFile(command, args, () => done()); });
}

export function createCharacterFolder({ configPath = resolve(homedir(), '.genvr', 'characters-folder.json'), suggested = resolve(homedir(), 'Documents', 'GenVR', 'Characters'), reveal = showInFileManager } = {}) {
  const folder = async () => {
    try { const value = JSON.parse(await readFile(configPath, 'utf8')).folder; return typeof value === 'string' && isAbsolute(value) ? value : null; }
    catch { return null; }
  };
  const need = async () => { const root = await folder(); if (!root) throw new Error('Choose where your characters live first (asked once, in the Studio).'); return root; };
  const inside = (root, ...parts) => {
    const path = resolve(root, ...parts), rel = relative(root, path);
    if (rel.startsWith('..') || isAbsolute(rel)) throw new Error('Path outside the characters folder.');
    return path;
  };
  const json = async path => JSON.parse(await readFile(path, 'utf8'));
  const write = async (path, value) => { const temporary = `${path}.${process.pid}.tmp`; await writeFile(temporary, typeof value === 'string' || Buffer.isBuffer(value) ? value : JSON.stringify(value, null, 2)); await rename(temporary, path); };
  const checkId = id => { if (typeof id !== 'string' || !ID.test(id)) throw new Error('Unknown character.'); return id; };
  const cleanName = name => { const value = String(name ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 80); if (!value) throw new Error('A character needs a name.'); return value; };
  const checkRecipe = recipe => { const text = JSON.stringify(recipe ?? null); if (!recipe || typeof recipe !== 'object' || Array.isArray(recipe) || text.length > MAX_RECIPE) throw new Error('The recipe is missing or too large.'); return recipe; };
  const coverOf = async dir => {
    for (const [file, type] of [['cover.webp', 'webp'], ['cover.png', 'png']]) {
      const data = await readFile(join(dir, file)).catch(() => null);
      if (data) return `data:image/${type};base64,${data.toString('base64')}`;
    }
    return undefined;
  };
  const writeCover = async (dir, cover) => {
    const match = /^data:image\/(webp|png);base64,([A-Za-z0-9+/=]+)$/.exec(cover);
    if (!match || cover.length > MAX_COVER) throw new Error('The cover picture must be a small PNG or WebP.');
    await write(join(dir, `cover.${match[1]}`), Buffer.from(match[2], 'base64'));
    // Only one picture per character: a new PNG replaces an older WebP and the other way round.
    await rename(join(dir, `cover.${match[1] === 'png' ? 'webp' : 'png'}`), join(dir, '.old-cover')).catch(() => {});
  };
  const versionsOf = async dir => (await readdir(join(dir, 'versions')).catch(() => [])).filter(name => VERSION.test(name)).sort().reverse();
  const all = async root => {
    const rows = [];
    for (const entry of await readdir(root, { withFileTypes: true }).catch(() => [])) {
      if (!entry.isDirectory() || !ID.test(entry.name)) continue;
      const head = await json(join(root, entry.name, 'character.json')).catch(() => null);
      if (head && head.id === entry.name) rows.push(head);
    }
    return rows.sort((a, b) => b.savedAt - a.savedAt);
  };

  return {
    /** Where characters are saved; `folder` is null until the owner chooses one. */
    async state() { return { folder: await folder(), suggested }; },
    /** The owner's choice (asked once). An agent cannot call this: the MCP tools never reach it. */
    async choose({ folder: wanted }) {
      if (typeof wanted !== 'string' || !isAbsolute(wanted) || wanted.length > 1000) throw new Error('Choose a full folder path.');
      const path = resolve(wanted);
      await mkdir(path, { recursive: true });
      await mkdir(dirname(configPath), { recursive: true });
      await write(configPath, { folder: path });
      return { folder: path };
    },
    async list() {
      const root = await folder();
      if (!root) return [];
      return Promise.all((await all(root)).map(async head => {
        const dir = inside(root, head.id);
        const versions = await versionsOf(dir), cover = await coverOf(dir);
        return { avatar: head.id, name: head.name, recipe: head.recipe, savedAt: head.savedAt, versions: versions.length, ...(cover ? { cover } : {}) };
      }));
    },
    /** A new version of the same character (`avatar`, else the same name), or a new character. */
    async save({ avatar, name, recipe, cover, kind = 'saved' }) {
      const root = await need();
      name = cleanName(name); recipe = checkRecipe(recipe);
      if (kind !== 'saved' && kind !== 'autosave') throw new Error('Unknown save kind.');
      const heads = await all(root);
      const same = avatar ? heads.find(head => head.id === checkId(avatar)) : heads.find(head => head.name === name);
      if (avatar && !same) throw new Error('Unknown character.');
      if (!same && heads.length >= MAX_CHARACTERS) throw new Error(`At most ${MAX_CHARACTERS} characters fit in one folder.`);
      const slug = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'character';
      const id = same?.id ?? `${slug}-${randomBytes(3).toString('hex')}`;
      const dir = inside(root, id), savedAt = Date.now();
      await mkdir(join(dir, 'versions'), { recursive: true });
      // An autosave of an unchanged character writes nothing.
      if (kind === 'autosave' && same && JSON.stringify(same.recipe) === JSON.stringify(recipe)) return { avatar: id, created: false, unchanged: true };
      await write(join(dir, 'versions', `${savedAt}-${kind}.json`), { savedAt, kind, name, recipe });
      await write(join(dir, 'character.json'), { id, name, savedAt, recipe });
      // A picture that is not a small PNG/WebP is left out; the character is still saved.
      if (typeof cover === 'string') await writeCover(dir, cover).catch(() => {});
      // Old autosaves go first when there are too many versions; saved versions are kept longest.
      const versions = await versionsOf(dir);
      const extra = versions.length - MAX_VERSIONS;
      if (extra > 0) {
        const old = [...versions.filter(name => name.endsWith('-autosave.json')).reverse(), ...versions.filter(name => name.endsWith('-saved.json')).reverse()].slice(0, extra);
        await mkdir(join(dir, '.old'), { recursive: true });
        for (const name of old) await rename(join(dir, 'versions', name), join(dir, '.old', name));
      }
      return { avatar: id, created: !same };
    },
    async versions({ avatar }) {
      const dir = inside(await need(), checkId(avatar));
      return Promise.all((await versionsOf(dir)).map(async (file, index) => {
        const row = await json(join(dir, 'versions', file));
        return { version: file.replace(/\.json$/, ''), savedAt: row.savedAt, kind: row.kind, current: index === 0 };
      }));
    },
    async version({ avatar, version }) {
      if (typeof version !== 'string' || !VERSION.test(version + '.json')) throw new Error('Unknown version.');
      const row = await json(join(inside(await need(), checkId(avatar)), 'versions', version + '.json')).catch(() => null);
      if (!row) throw new Error('Unknown version.');
      return { version, savedAt: row.savedAt, kind: row.kind, name: row.name, recipe: row.recipe };
    },
    /** Board A25b Cover picture: a new picture for a saved character (no new version). */
    async cover({ avatar, cover }) {
      const dir = inside(await need(), checkId(avatar));
      if (!(await json(join(dir, 'character.json')).catch(() => null))) throw new Error('Unknown character.');
      if (typeof cover !== 'string') throw new Error('The cover picture must be a small PNG or WebP.');
      await writeCover(dir, cover);
      return { avatar };
    },
    /**
     * Board A25: a file made from the character, kept in its own folder on this computer. kind model = a GLB
     * (base64), kind view = a PNG picture from a fixed camera. Nothing leaves the computer.
     */
    async keep({ avatar, kind, name, data, part = 0, parts = 1 }) {
      const id = checkId(avatar), dir = inside(await need(), id);
      if (!(await json(join(dir, 'character.json')).catch(() => null))) throw new Error('Unknown character.');
      if (typeof name !== 'string' || !FILE_NAME.test(name)) throw new Error('A file name is a-z, 0-9 and dashes.');
      let bytes, file;
      if (kind === 'model') {
        // The model comes in parts (base64, each a whole number of 4-letter groups); the last part checks and places it.
        if (!Number.isInteger(parts) || parts < 1 || parts > MAX_PARTS || !Number.isInteger(part) || part < 0 || part >= parts) throw new Error('Unknown part of the model.');
        if (typeof data !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(data) || data.length % 4 || data.length > Math.ceil(MAX_PART / 3) * 4 + 4) throw new Error('A part of the model is missing or too large.');
        file = join('export', `${name}.glb`);
        const partial = join(dir, 'export', `.${name}.glb.part`);
        await mkdir(join(dir, 'export'), { recursive: true });
        const chunk = Buffer.from(data, 'base64');
        if (part === 0) await writeFile(partial, chunk);
        else {
          const sizeNow = (await readFile(partial).catch(() => null))?.length;
          if (sizeNow === undefined) throw new Error('The model parts came out of order; export again.');
          if (sizeNow + chunk.length > MAX_MODEL) throw new Error('The model is larger than 64 MB.');
          await appendFile(partial, chunk);
        }
        if (part < parts - 1) return { received: part + 1, parts };
        bytes = await readFile(partial);
        if (bytes.length < 20 || bytes.readUInt32LE(0) !== 0x46546c67 || bytes.length > MAX_MODEL) { await rm(partial, { force: true }); throw new Error('The model is not a GLB file of at most 64 MB.'); }
        await rename(partial, join(dir, file));
      } else if (kind === 'view') {
        const match = typeof data === 'string' ? /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(data) : null;
        if (!match || data.length > MAX_VIEW) throw new Error('A view picture must be a PNG up to 3 MB.');
        bytes = Buffer.from(match[1], 'base64');
        file = join('views', `${name}.png`);
        await mkdir(dirname(join(dir, file)), { recursive: true });
        await write(join(dir, file), bytes);
      } else throw new Error('Unknown kind of file.');
      return { file: `${id}/${file.split('\\').join('/')}`, bytes: bytes.length };
    },
    /**
     * Board A25 project ZIP: the recipe, the cover, the views and the exported models of one character in one file,
     * <id>/export/<slug>.zip. Built here from the files already in the folder; it stays on this computer.
     */
    async pack({ avatar }) {
      const id = checkId(avatar), dir = inside(await need(), id);
      const head = await json(join(dir, 'character.json')).catch(() => null);
      if (!head) throw new Error('Unknown character.');
      const slug = id.replace(/-[0-9a-f]{6}$/, '') || 'character';
      const entries = [{ name: `${slug}.character.json`, data: Buffer.from(JSON.stringify({ name: head.name, savedAt: head.savedAt, recipe: head.recipe }, null, 2)) }];
      for (const cover of ['cover.webp', 'cover.png']) {
        const data = await readFile(join(dir, cover)).catch(() => null);
        if (data) entries.push({ name: cover, data });
      }
      for (const [folder, ending] of [['views', '.png'], ['export', '.glb']]) {
        for (const entry of (await readdir(join(dir, folder), { withFileTypes: true }).catch(() => [])).sort((a, b) => a.name.localeCompare(b.name))) {
          if (entry.isFile() && entry.name.endsWith(ending)) entries.push({ name: `${folder}/${entry.name}`, data: await readFile(join(dir, folder, entry.name)) });
        }
      }
      if (entries.reduce((sum, entry) => sum + entry.data.length, 0) > MAX_PACK) throw new Error('The character files are larger than 256 MB.');
      const zip = zipFiles(entries);
      await mkdir(join(dir, 'export'), { recursive: true });
      await write(join(dir, 'export', `${slug}.zip`), zip);
      return { file: `${id}/export/${slug}.zip`, bytes: zip.length, files: entries.map(entry => entry.name) };
    },
    /** Show in folder: the character's folder (or the whole Characters folder) in Finder / Explorer. Owner only. */
    async reveal({ avatar } = {}) {
      const root = await need();
      const path = avatar ? join(inside(root, checkId(avatar)), 'character.json') : root;
      await reveal(path, Boolean(avatar));
      return { shown: true };
    },
    /** Forget: the character leaves the list into <folder>/.forgotten (nothing is deleted); restore brings it back. */
    async forget({ avatar }) {
      const root = await need(), id = checkId(avatar);
      await mkdir(inside(root, '.forgotten'), { recursive: true });
      const kept = `${id}-${Date.now()}`;
      await rename(inside(root, id), inside(root, '.forgotten', kept));
      return { avatar: id, kept };
    },
    async restore({ kept }) {
      if (typeof kept !== 'string' || !/^[a-z0-9-]{1,80}-\d{13}$/.test(kept)) throw new Error('Nothing to restore.');
      const root = await need(), id = kept.replace(/-\d{13}$/, '');
      if (await json(join(inside(root, id), 'character.json')).catch(() => null)) throw new Error('A character with this name is back already.');
      await rename(inside(root, '.forgotten', kept), inside(root, id));
      return { avatar: id };
    },
    /** Undo of a Save: the previous version comes back; a first save's Undo moves the character out of the list. */
    async undo({ avatar }) {
      const root = await need(), id = checkId(avatar), dir = inside(root, id);
      const versions = await versionsOf(dir);
      if (versions.length <= 1) {
        await mkdir(inside(root, '.forgotten'), { recursive: true });
        await rename(dir, inside(root, '.forgotten', `${id}-${Date.now()}`));
        return { avatar: id, forgotten: true };
      }
      await mkdir(join(dir, '.old'), { recursive: true });
      await rename(join(dir, 'versions', versions[0]), join(dir, '.old', versions[0]));
      const previous = await json(join(dir, 'versions', versions[1]));
      await write(join(dir, 'character.json'), { id, name: previous.name, savedAt: previous.savedAt, recipe: previous.recipe });
      return { avatar: id, forgotten: false };
    },
  };
}
