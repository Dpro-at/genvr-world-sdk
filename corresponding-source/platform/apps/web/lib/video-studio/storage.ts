import type { Asset } from './model';

/**
 * A film in this browser. The film itself is one record; every recording is kept by itself, so saving a change never
 * writes the recordings again. `ids` lists the recordings the film keeps; `assets` are those that are here right away
 * (all of them in the browser's own storage; with files of the host they are read when they are needed).
 */
export interface StoredProject { project: unknown; assets: Asset[]; plan?: unknown; ids?: string[] }
/** A desktop host that keeps recordings as files in the work's own folder. `project` is the Studio project's id. */
export interface MediaFiles {
  put(project: string, id: string, blob: Blob): Promise<void>;
  /** Null when the file is not there. */
  get(project: string, id: string): Promise<Blob | null>;
  list(project: string): Promise<string[]>;
  remove(project: string, id: string): Promise<void>;
}
let files: MediaFiles | null = null;
export const keepMediaIn = (host: MediaFiles | null) => { files = host; };
const folderOf = (key: string) => files ? /^sdk-studio:([^:]+)/.exec(key)?.[1] ?? null : null;

interface StoredRow { project: unknown; plan?: unknown; ids?: string[]; /** Older saves kept the recordings in the record. */ assets?: Asset[] }

async function open(): Promise<IDBDatabase> {
  return new Promise<IDBDatabase>((ok, fail) => {
    const request = indexedDB.open('genvr-video-studio', 2);
    request.onupgradeneeded = () => { for (const name of ['projects', 'assets']) if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name); };
    request.onsuccess = () => { request.result.onversionchange = () => request.result.close(); ok(request.result); };
    request.onerror = () => fail(request.error); request.onblocked = () => fail(new Error('Another window has this film open; close it first.'));
  });
}
async function within<T>(mode: IDBTransactionMode, work: (projects: IDBObjectStore, assets: IDBObjectStore) => Promise<T>): Promise<T> {
  const db = await open();
  try {
    const tx = db.transaction(['projects', 'assets'], mode);
    const done = new Promise<void>((ok, fail) => { tx.oncomplete = () => ok(); tx.onerror = () => fail(tx.error); tx.onabort = () => fail(tx.error ?? new Error('Storage cancelled.')); });
    done.catch(() => {});
    let value: T;
    try { value = await work(tx.objectStore('projects'), tx.objectStore('assets')); } catch (error) { try { tx.abort(); } catch { /* Already ended. */ } throw error; }
    await done; return value;
  } finally { db.close(); }
}
const ask = <T,>(request: IDBRequest<T>) => new Promise<T>((ok, fail) => { request.onsuccess = () => ok(request.result); request.onerror = () => fail(request.error); });
const idsOf = (row: StoredRow | undefined) => row?.ids ?? row?.assets?.map((a) => a.id) ?? [];

/**
 * Reads a film, or saves one. A save writes only the recordings that are new; `value.ids` are all it keeps (absent: those in
 * `value.assets`). Recordings no film lists any more go. The film is written last, so a failed save loses nothing.
 */
export async function storage(key: string, value?: StoredProject): Promise<StoredProject | undefined> {
  if (!value) return within('readonly', async (projects, assets) => {
    const row = await ask(projects.get(key)) as StoredRow | undefined;
    if (!row) return undefined;
    const ids = idsOf(row), here = row.assets ?? [], blobs = await Promise.all(ids.filter((id) => !here.some((a) => a.id === id)).map(async (id) => ({ id, blob: await ask(assets.get(id)) as Blob | undefined })));
    return { project: row.project, ...(row.plan === undefined ? {} : { plan: row.plan }), ids, assets: [...here, ...blobs.flatMap((a) => a.blob ? [{ id: a.id, blob: a.blob }] : [])] };
  });
  const folder = folderOf(key), ids = value.ids ?? value.assets.map((a) => a.id);
  const stored = await within('readonly', async (projects, assets) => ({ row: await ask(projects.get(key)) as StoredRow | undefined, blobs: new Set(await ask(assets.getAllKeys()) as string[]) }));
  // A recording is saved already when the last record without its own copies lists it, or when its blob is in the store.
  const saved = new Set([...stored.row?.assets ? [] : idsOf(stored.row), ...stored.blobs]);
  const fresh = value.assets.filter((a) => ids.includes(a.id) && !saved.has(a.id)), here: Asset[] = [];
  for (const asset of fresh) {
    if (!folder) { here.push(asset); continue; }
    // When the folder cannot take it (full, moved), the browser keeps it, so a recording is never lost.
    try { await files!.put(folder, asset.id, asset.blob); } catch { here.push(asset); }
  }
  const gone = await within('readwrite', async (projects, assets) => {
    const before = idsOf(await ask(projects.get(key)) as StoredRow | undefined);
    for (const asset of here) await ask(assets.put(asset.blob, asset.id));
    await ask(projects.put({ project: value.project, ...(value.plan === undefined ? {} : { plan: value.plan }), ids } satisfies StoredRow, key));
    const removed = before.filter((id) => !ids.includes(id));
    if (!removed.length) return [];
    const listed = new Set((await ask(projects.getAll()) as StoredRow[]).flatMap(idsOf)), out = removed.filter((id) => !listed.has(id));
    for (const id of out) await ask(assets.delete(id));
    return out;
  });
  if (folder) for (const id of gone) await files!.remove(folder, id).catch(() => {});
  return value;
}

/** One recording of a film, from the browser or from the work's folder. */
export async function recordingOf(key: string, id: string): Promise<Blob | null> {
  const kept = await within('readonly', async (_projects, assets) => await ask(assets.get(id)) as Blob | undefined);
  const folder = folderOf(key);
  return kept ?? (folder ? files!.get(folder, id) : null);
}
/** Recordings of this film that are in the work's folder. */
export async function recordingsInFolder(key: string): Promise<Set<string>> {
  const folder = folderOf(key); return new Set(folder ? await files!.list(folder) : []);
}
/** Moves the recordings of a film from the browser into the work's folder; each one leaves the browser only when its file is there. */
export async function moveToFolder(key: string): Promise<void> {
  const folder = folderOf(key); if (!folder) return;
  const ids = await within('readonly', async (projects, assets) => { const kept = new Set(await ask(assets.getAllKeys()) as string[]); return idsOf(await ask(projects.get(key)) as StoredRow | undefined).filter((id) => kept.has(id)); });
  for (const id of ids) {
    const blob = await within('readonly', async (_projects, assets) => await ask(assets.get(id)) as Blob | undefined);
    if (!blob) continue;
    await files!.put(folder, id, blob);
    if (!(await files!.list(folder)).includes(id)) continue;
    await within('readwrite', async (projects, assets) => {
      // Another film in this browser may keep the same recording.
      const users = (await ask(projects.getAllKeys()) as string[]).filter((k) => folderOf(k) !== folder);
      for (const k of users) if (idsOf(await ask(projects.get(k)) as StoredRow | undefined).includes(id)) return;
      await ask(assets.delete(id));
    });
  }
}

/** Keeps the old record under its own key before the first version 2 save replaces it. */
export async function backupOnce(key: string, value: StoredProject): Promise<void> {
  const backupKey = `${key}:v1-backup`;
  if (!await storage(backupKey)) await storage(backupKey, value);
}
