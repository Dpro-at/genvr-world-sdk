import { expect, it } from 'vitest';
import { LONG_TIMEOUT, longOperation } from '../live-studio-bridge.mjs';

it('gives only an avatar_studio batch the long time limit (plan P9)', () => {
  expect(longOperation('avatar_studio', { action: 'batch' })).toBe(true);
  expect(longOperation('avatar_studio', { action: 'save' })).toBe(false);
  expect(longOperation('studio_action', { action: 'batch' })).toBe(false);
  expect(longOperation('avatar_studio', undefined)).toBe(false);
  expect(LONG_TIMEOUT).toBe(15 * 60000);
});
