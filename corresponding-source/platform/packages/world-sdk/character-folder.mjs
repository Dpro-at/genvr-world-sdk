import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join, relative, resolve, isAbsolute } from 'node:path';
import { randomBytes } from 'node:crypto';
import { execFile } from 'node:child_process';

/**
 * Characters saved in the Avatar editor, kept as files on this computer (board A25/A25b).
 *
 * <folder>/<id>/character.json   the newest version: { id, name, savedAt, recipe }
 * <folder>/<id>/cover.webp|png   the picture shown in My characters (optional)
 * <folder>/<id>/versions/<time>-<kind>.json   every saved state, kind = saved | autosave
 *
 * The folder is chosen once by the owner (`choose`, only from the Studio page). Undo of a first save moves the
 * character into <folder>/.forgotten instead of deleting it.
 */
const ID = /^[a-z0-9-]{1,80}$/;
const VERSION = /^\d{13}-(saved|autosave)\.json$/;
const MAX_RECIPE = 256 * 1024, MAX_COVER = 270_000, MAX_VERSIONS = 60, MAX_CHARACTERS = 500;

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
