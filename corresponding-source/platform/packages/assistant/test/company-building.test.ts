import { WorldDocument } from '@genvr/contracts';
import { applyCommand, companyBuilding, createWorldState } from '@genvr/world';
import { expect, it } from 'vitest';
import { executeTool, type AssistantHost } from '../src/index.js';

it('change_building makes the first building for the departments, then only changes its shape', () => {
  const state = createWorldState(WorldDocument.parse({
    schemaVersion: 1, experienceId: 'exp-building', version: 0, style: { base: 'blocky' }, sizeTier: 'small', access: { mode: 'private' },
    environment: { sky: { preset: 'day' }, weather: { preset: 'clear' } }, terrain: {}, spawn: { position: [0, 1, 0] },
  }));
  let steps = 0;
  const host: AssistantHost = { world: () => state.doc, heightAt: () => 0, apply: (commands) => { steps++; for (const c of commands) applyCommand(state, c); return null; }, addWater: () => null, focus: () => ({ x: 0, z: 0 }) };
  expect(executeTool('change_building', { shape: 'tower' }, host)).toMatchObject({ ok: false });
  expect(executeTool('change_building', { shape: 'castle' }, host)).toMatchObject({ ok: false });
  expect(steps).toBe(0);
  expect(executeTool('change_building', { shape: 'tower', departments: { sales: 8, support: 5 } }, host)).toMatchObject({ ok: true });
  const rooms = companyBuilding(state.doc)!.rooms;
  const done = executeTool('change_building', { shape: 'round' }, host);
  expect(done.result).toContain('One undo');
  expect(companyBuilding(state.doc)).toMatchObject({ shape: 'round', rooms });
  expect(executeTool('change_building', { shape: 'round' }, host).result).toContain('Nothing was changed');
  expect(steps).toBe(2);
  expect(executeTool('change_building', { shape: 'tower', rooms: 'scary' }, host).result).toContain('scary rooms');
  expect(companyBuilding(state.doc)).toMatchObject({ shape: 'tower', style: 'scary' });
  expect(executeTool('change_building', { departments: { sales: 14, support: 5 } }, host).result).toContain('New rooms: Sales 3');
  expect(executeTool('change_building', {}, host)).toMatchObject({ ok: false });
  expect(steps).toBe(4);
});
