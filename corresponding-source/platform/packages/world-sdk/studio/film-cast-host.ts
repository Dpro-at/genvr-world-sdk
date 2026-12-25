import type { UserAvatarMetadata, UserAvatarStorage } from '../src/user-avatar-library';
import { importUserAvatar } from './user-avatar-import';
import type { FilmCastHost, LibraryPerson } from '../../../apps/web/lib/video-studio/film-cast';

const clean = (name: string) => name.split('__')[0]!.replace(/_/g, ' ').trim() || 'Character';
/**
 * The library character a host's window or card names (`picked`: its id here or in the host). A 3D file the host added
 * but GenVR has not converted yet is converted once now, as the waiting list does.
 */
export async function chosenCharacter(storage: UserAvatarStorage, picked: string, preparing: (name: string) => void = () => {}): Promise<{ found: UserAvatarMetadata; list: UserAvatarMetadata[] }> {
  let list = await storage.list();
  const match = () => list.find(item => item.kind === 'character' && (item.id === picked || item.avatar === picked || (item.avatar === undefined && `own-${item.sha256.slice(0, 10)}` === picked)));
  let found = match();
  if (!found && storage.waitingFile) {
    // The host leaves a file out of the waiting list after one try, also when that try was cut off; choosing it tries again.
    const again = async () => { const person = (await storage.people?.())?.find(item => item.id === picked && !item.body); return person && { avatar: person.id, name: person.name, format: person.format }; };
    const wait = (await storage.waiting?.())?.find(item => item.avatar === picked) ?? await again();
    if (wait) {
      preparing(wait.name);
      const file = new File([await storage.waitingFile(wait.avatar)], `${wait.name.replace(/[\\/]/g, ' ').slice(0, 140)}.${wait.format === 'VRM' ? 'vrm' : 'glb'}`);
      for (const asset of await importUserAvatar(file, 'character', [], false, wait.avatar)) await storage.put(asset);
      list = await storage.list(); found = match();
    }
  }
  if (!found) throw new Error('This avatar cannot move in GenVR yet. Choose another one.');
  return { found, list };
}

/** The cast of a film from the Studio's own character library. */
export function filmCastHost(storage: UserAvatarStorage, load: (id: string) => Promise<unknown>): FilmCastHost {
  const body = async (id: string) => (await chosenCharacter(storage, id)).found.id;
  return {
    async people(): Promise<LibraryPerson[]> {
      if (storage.people) return storage.people();
      return (await storage.list()).filter(row => row.kind === 'character' && row.joints && row.height).map(row => ({ id: row.id, name: clean(row.name), body: row.id, ...(row.thumbnail ? { picture: row.thumbnail } : {}) }));
    },
    body,
    ...(storage.choose ? { choose: async (name: string, current?: string) => {
      const picked = await storage.choose!({ target: 'self', name, ...(current ? { current: current.startsWith('user.') ? current : `builtin:${current}` } : {}) });
      return !picked ? null : picked.startsWith('builtin:') ? picked.slice(8) : body(picked);
    } } : {}),
    load: async id => { if (id.startsWith('user.')) await load(id); },
    ...(storage.store ? { store: () => storage.store!() } : {}),
    ...(storage.subscribe ? { subscribe: listener => storage.subscribe!(listener) } : {}),
  };
}
