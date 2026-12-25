import { z } from 'zod';

export const USER_AVATAR_BYTES = 64 * 1024 * 1024;
export const UserAvatarMetadata = z.object({
  /** `mixamo` for Mixamo-named skeletons, `file` for other rigged files such as VRM (their humanoid bones mapped). */
  id: z.string().regex(/^user\.(mixamo|file)\.[a-f0-9]{64}\.(character|motion)$/),
  kind: z.enum(['character', 'motion']),
  name: z.string().min(1).max(150),
  originalFile: z.string().min(1).max(300),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  importedAt: z.string().datetime(),
  source: z.literal('user-import'),
  provider: z.enum(['mixamo', 'file']),
  sourcePage: z.literal('https://www.mixamo.com/').optional(),
  bundled: z.literal(false),
  thumbnail: z.string().max(150000).regex(/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/).optional(),
  height: z.number().min(.3).max(4).optional(),
  joints: z.array(z.object({ name: z.string().min(1).max(64), parent: z.string().nullable(), at: z.tuple([z.number(), z.number(), z.number()]), /** The turn from the T-pose into the pose the mesh was made in. */ bind: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional() })).max(128).optional(),
  duration: z.number().positive().max(120).optional(),
  /** Set when the import turned A-pose arms out to the T-pose the native clips start from. */
  restPose: z.literal('t-from-a').optional(),
  /** A host library item this character was made from (Girru: an avatar uploaded in Settings › Avatar). */
  avatar: z.string().regex(/^own-[a-f0-9]{10}$/).optional(),
}).strict().refine(row => row.id.split('.')[1] === row.provider && (row.provider === 'file' || row.sourcePage !== undefined), 'The id, provider and source page do not match.');
export type UserAvatarMetadata = z.infer<typeof UserAvatarMetadata>;
export interface UserAvatarAsset { metadata: UserAvatarMetadata; data: ArrayBuffer; }
export interface UserAvatarStorage {
  list(): Promise<UserAvatarMetadata[]>;
  get(id: string): Promise<UserAvatarAsset | null>;
  put(asset: UserAvatarAsset): Promise<void>;
  /** Deletes the asset and its metadata and clears every assignment that points to it (board A14). */
  remove(id: string): Promise<void>;
  /** Every project target assigned to this asset. */
  usage(id: string): Promise<Array<{ projectId: string; target: string }>>;
  assignment(projectId: string, target: string): Promise<string | null>;
  assign(projectId: string, target: string, assetId: string | null): Promise<void>;
  subscribe?(listener: () => void): () => void;
  close(): void;
  /** Host libraries (Girru): one line saying where the files live, shown instead of "Private on this device". */
  source?: string;
  /** Host libraries: Remove forgets (kept by the host, no confirm) and restore() is its Undo. */
  restore?(id: string): Promise<void>;
  /** Host libraries: 2D avatars of the same library, shown as face cards (they appear in chat, not in 3D worlds). */
  faces?(): Promise<Array<{ id: string; name: string; picture?: string }>>;
  /** Host libraries: every 3D character that can move, for the cast of a film: picture, set, and its GenVR id once converted. */
  people?(): Promise<Array<{ id: string; name: string; format?: string; body?: string; picture?: string; set?: { id: string; name: string } }>>;
  /** Host libraries: opens the place where more characters are downloaded. */
  store?(): void;
  /** Host libraries: 3D files added elsewhere (Girru Settings) that GenVR has not converted yet. */
  waiting?(): Promise<Array<{ avatar: string; name: string; format: 'GLB' | 'VRM' }>>;
  waitingFile?(avatar: string): Promise<ArrayBuffer>;
  /**
   * Host libraries: Change opens the host's own avatar picker (Girru: the same window as Settings › Avatar) for one
   * target. Resolves to a character id of this library, or the host id of a 3D file not converted yet (see `waiting`),
   * or null when the picker was closed. With it, My characters shows only the character in use and a Change button.
   */
  choose?(request: { target: string; name: string; /** The character in use, so the picker can mark it. */ current?: string }): Promise<string | null>;
  /** Host libraries: characters saved in the avatar editor (recipes), newest first. */
  recipes?(): Promise<Array<{ avatar: string; name: string; recipe: unknown; savedAt: number }>>;
  /** Host libraries: Save in the avatar editor. The same character (`avatar`, else the same name) gets a new version. */
  saveRecipe?(entry: { avatar?: string; name: string; recipe: unknown; cover?: string }): Promise<{ avatar: string; created: boolean }>;
  /** Host libraries: Undo of a Save; the previous version comes back (a first save's Undo forgets the item). */
  undoRecipe?(avatar: string): Promise<{ avatar: string; forgotten: boolean }>;
}

/** User files stay in a separate database and never enter world snapshots or package assets. */
export function browserUserAvatarStorage(scope: string, factory: IDBFactory = indexedDB): UserAvatarStorage {
  if (!/^[A-Za-z0-9._-]{1,100}$/.test(scope)) throw new Error('Invalid user library scope.');
  let opening: Promise<IDBDatabase> | null = null;
  const listeners = new Set<() => void>();
  const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(`genvr-user-avatars-v1:${scope}`);
  const publish = () => { for (const listener of listeners) listener(); };
  if (channel) channel.onmessage = () => publish();
  const open = () => opening ??= new Promise((resolve, reject) => {
    const request = factory.open(`genvr-user-avatars-v1:${scope}`, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('assets', { keyPath: 'metadata.id' });
      request.result.createObjectStore('metadata', { keyPath: 'id' });
      request.result.createObjectStore('assignments');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => { opening = null; reject(request.error); };
    request.onblocked = () => { opening = null; reject(new Error('Close another tab using this avatar library.')); };
  });
  const run = async <T>(store: string, mode: IDBTransactionMode, task: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
    const db = await open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(store, mode), request = task(transaction.objectStore(store));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = transaction.onerror = () => reject(transaction.error ?? request.error ?? new Error('User library storage failed.'));
    });
  };
  const key = (project: string, target: string) => JSON.stringify([project, target]);
  const changeAsset = async (id: string, asset?: UserAvatarAsset) => {
    const db = await open();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(['assets', 'metadata', 'assignments'], 'readwrite');
      if (asset) { tx.objectStore('assets').put(asset); tx.objectStore('metadata').put(asset.metadata); }
      else {
        tx.objectStore('assets').delete(id); tx.objectStore('metadata').delete(id);
        // Targets that used the deleted asset fall back to the default body.
        const assignments = tx.objectStore('assignments'), keys = assignments.getAllKeys(), values = assignments.getAll();
        values.onsuccess = () => { values.result.forEach((value, i) => { if (value === id) assignments.delete(keys.result[i]!); }); };
      }
      tx.oncomplete = () => resolve(); tx.onerror = tx.onabort = () => reject(tx.error ?? new Error('Library write failed.'));
    });
    publish(); channel?.postMessage('changed');
  };
  return {
    async list() { return (await run<unknown[]>('metadata', 'readonly', store => store.getAll())).map(row => UserAvatarMetadata.parse(row)).sort((a, b) => a.name.localeCompare(b.name)); },
    async get(id) { const row = await run<UserAvatarAsset | undefined>('assets', 'readonly', store => store.get(id)); return row ? { ...row, metadata: UserAvatarMetadata.parse(row.metadata) } : null; },
    async put(asset) {
      const metadata = UserAvatarMetadata.parse(asset.metadata);
      if (!(asset.data instanceof ArrayBuffer) || asset.data.byteLength < 24 || asset.data.byteLength > USER_AVATAR_BYTES || new DataView(asset.data).getUint32(0, true) !== 0x46546c67) throw new Error('Invalid local avatar GLB.');
      await changeAsset(metadata.id, { metadata, data: asset.data });
    },
    async remove(id) { await changeAsset(id); },
    async usage(id) {
      const db = await open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction('assignments', 'readonly'), store = tx.objectStore('assignments'), keys = store.getAllKeys(), values = store.getAll();
        tx.oncomplete = () => resolve(values.result.flatMap((value, i) => { if (value !== id) return []; const [projectId, target] = JSON.parse(String(keys.result[i])) as [string, string]; return [{ projectId, target }]; }));
        tx.onerror = tx.onabort = () => reject(tx.error ?? new Error('User library storage failed.'));
      });
    },
    async assignment(project, target) { return await run<string | undefined>('assignments', 'readonly', store => store.get(key(project, target))) ?? null; },
    async assign(project, target, id) {
      if (id) { const asset = await run<UserAvatarAsset | undefined>('assets', 'readonly', store => store.get(id)); if (asset?.metadata.kind !== 'character') throw new Error('Choose a character from your library.'); }
      if (id) await run('assignments', 'readwrite', store => store.put(id, key(project, target)));
      else await run('assignments', 'readwrite', store => store.delete(key(project, target)));
    },
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    close() { channel?.close(); listeners.clear(); void opening?.then(db => db.close()); opening = null; },
  };
}

export async function avatarDigest(bytes: ArrayBuffer): Promise<string> {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), value => value.toString(16).padStart(2, '0')).join('');
}
