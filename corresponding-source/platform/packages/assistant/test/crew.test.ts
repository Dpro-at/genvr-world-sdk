import { crewFromParams, WorldDocument, type CommandPayload } from '@genvr/contracts';
import { applyCommand, createWorldState } from '@genvr/world';
import { expect, it } from 'vitest';
import { executeTool, worldSummary, type AssistantHost } from '../src/index.js';

it('set_agent_spots makes desks and meeting places in one change, or nothing at all', () => {
  const state = createWorldState(WorldDocument.parse({
    schemaVersion: 1, experienceId: 'exp-crew', version: 0, style: { base: 'blocky' }, sizeTier: 'small', access: { mode: 'private' },
    environment: { sky: { preset: 'day' }, weather: { preset: 'clear' } }, terrain: {}, spawn: { position: [0, 1, 0] },
    instances: ['a', 'b'].map((instanceId, i) => ({ instanceId, itemId: 'genvr.core.barrel', transform: { position: [i * 4, 0, 4], rotation: [0, 0, 0, 1], scale: [1, 1, 1] }, params: {} })),
  }));
  const applied: CommandPayload[][] = [];
  const host: AssistantHost = { world: () => state.doc, heightAt: (x, z) => state.terrain.heightAt(x, z), apply: (commands) => { applied.push(commands); for (const c of commands) applyCommand(state, c); return null; }, addWater: () => null, focus: () => ({ x: 0, z: 0 }) };
  expect(executeTool('set_agent_spots', { items: [{ instance_id: 'a', use: 'desk', department: 'sales', seat: 0.5 }, { instance_id: 'z', use: 'talk' }] }, host).ok).toBe(false);
  expect(applied).toHaveLength(0);
  const done = executeTool('set_agent_spots', { items: [{ instance_id: 'a', use: 'desk', department: 'sales', seat: 0.5 }, { instance_id: 'b', use: 'talk' }] }, host);
  expect(done).toMatchObject({ ok: true }); expect(done.result).toContain('1 desk.');
  expect(crewFromParams(state.doc.instances[0]!.params)).toEqual({ use: 'desk', room: 'sales', seat: 0.5 });
  expect(worldSummary(state.doc, 20)).toContain('agent desk of sales');
  executeTool('set_agent_spots', { items: [{ instance_id: 'a', use: null }] }, host);
  expect(crewFromParams(state.doc.instances[0]!.params)).toBeNull();
});
