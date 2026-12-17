import { expect, it } from 'vitest';
import { UserAvatarSession } from '../studio/user-avatar-session.ts';

it('resolves only imported bodies from the local library, and null when they are missing', async () => {
  const asked = [];
  const session = new UserAvatarSession({ get: async (id) => { asked.push(id); return null; } });
  expect(await session.body('robot')).toBeNull();
  expect(await session.body('user.mixamo.abc.character')).toBeNull();
  expect(asked).toEqual(['user.mixamo.abc.character']);
  session.dispose();
});
