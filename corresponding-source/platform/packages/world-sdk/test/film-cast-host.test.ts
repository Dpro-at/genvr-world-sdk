import { beforeEach, expect, it, vi } from 'vitest';

const converted = vi.hoisted(() => ({ run: vi.fn() }));
vi.mock('../studio/user-avatar-import', () => ({ importUserAvatar: converted.run }));
import { chosenCharacter } from '../studio/film-cast-host';

const AVATAR = 'own-a0d14b0cd4';
function storage(over: Record<string, unknown> = {}) {
  const rows: unknown[] = [];
  return { list: async () => rows, put: async (asset: unknown) => { rows.push(asset); }, waiting: async () => [], waitingFile: vi.fn(async () => new ArrayBuffer(4)),
    people: async () => [{ id: AVATAR, name: 'Suit', format: 'GLB' }], ...over } as never;
}
beforeEach(() => { converted.run.mockReset(); converted.run.mockResolvedValue([{ kind: 'character', id: 'user.file.x.character', avatar: AVATAR, sha256: 'a'.repeat(64) }]); });

it('converts a chosen character again when an earlier try was cut off', async () => {
  expect((await chosenCharacter(storage(), AVATAR)).found.id).toBe('user.file.x.character');
  expect(converted.run).toHaveBeenCalledTimes(1);
});
it('does not convert something that is not in the library', async () => {
  await expect(chosenCharacter(storage(), 'own-0000000000')).rejects.toThrow(/cannot move/);
  expect(converted.run).not.toHaveBeenCalled();
});
it('says why when the file really cannot be converted', async () => {
  converted.run.mockRejectedValue(new Error('No skeleton.'));
  await expect(chosenCharacter(storage(), AVATAR)).rejects.toThrow('No skeleton.');
});
