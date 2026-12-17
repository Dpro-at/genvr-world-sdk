import type { StudioHost } from '../../../apps/web/lib/studio-host';
import type { LiveStudioOptions } from './live-studio';

type Library = NonNullable<StudioHost['characterLibrary']>;

/** Board A25/A25b: the Avatar editor saves characters as files in a folder on this computer, through the local Studio server. */
export function characterFolderLibrary(bridge: LiveStudioOptions): Library {
  const call = async <T,>(op: string, body: Record<string, unknown> = {}): Promise<T> => {
    const response = await fetch(new URL('/studio-bridge/characters', bridge.url), {
      method: 'POST', headers: { Authorization: `Bearer ${bridge.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, op }),
    });
    const data = await response.json().catch(() => ({})) as { result?: T; error?: string };
    if (!response.ok) throw new Error(data.error ?? 'Saving characters failed.');
    return data.result as T;
  };
  return {
    source: 'Saved in your Characters folder on this computer',
    list: () => call('list'),
    save: entry => call('save', entry),
    undo: avatar => call('undo', { avatar }),
    folder: { state: () => call('state'), choose: folder => call('choose', { folder }) },
    versions: avatar => call('versions', { avatar }),
    version: (avatar, version) => call('version', { avatar, version }),
    cover: (avatar, cover) => call('cover', { avatar, cover }),
    keep: (avatar, kind, name, data, part) => call('keep', { avatar, kind, name, data, ...(part ? { part: part.part, parts: part.parts } : {}) }),
    pack: avatar => call('pack', { avatar }),
    reveal: avatar => call('reveal', avatar ? { avatar } : {}),
    forget: avatar => call('forget', { avatar }),
    restore: kept => call('restore', { kept }),
  };
}
