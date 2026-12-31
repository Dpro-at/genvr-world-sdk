import type { AvatarLook } from '@genvr/contracts';
import type { UserAvatarStorage } from '../src/user-avatar-library';
import { importUserAvatar } from './user-avatar-import';
import { UserAvatarSession } from './user-avatar-session';

/**
 * A character file of the host for a page that shows a world without the Studio (Girru's live wallpapers): it is
 * converted like an import in the Studio, but nothing is stored. The look works in every runtime of this page until `release`.
 */
export async function localCharacter(file: File): Promise<{ look: AvatarLook; release(): void }> {
  const asset = (await importUserAvatar(file, 'character', [], false)).find((row) => row.metadata.kind === 'character');
  if (!asset) throw new Error('This file has no character.');
  const session = new UserAvatarSession({ get: async () => asset } as Pick<UserAvatarStorage, 'get'> as UserAvatarStorage);
  try { return { look: await session.look(asset.metadata.id), release: () => session.dispose() }; }
  catch (error) { session.dispose(); throw error; }
}
