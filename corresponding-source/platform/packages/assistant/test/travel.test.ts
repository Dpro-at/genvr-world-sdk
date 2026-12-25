import { travelFromParams, WorldDocument, type CommandPayload } from '@genvr/contracts';
import { applyCommand, createWorldState } from '@genvr/world';
import { describe, expect, it } from 'vitest';
import { executeTool, worldSummary, type AssistantHost } from '../src/index.js';

function setup() {
  const state = createWorldState(WorldDocument.parse({
    schemaVersion: 1, experienceId: 'exp-travel', version: 0, style: { base: 'blocky' }, sizeTier: 'small', access: { mode: 'private' },
    environment: { sky: { preset: 'day' }, weather: { preset: 'clear' } }, terrain: {}, spawn: { position: [0, 1, 0] },
    instances: ['a', 'b', 'c'].map((instanceId, i) => ({ instanceId, itemId: 'genvr.core.barrel', transform: { position: [i * 4, 0, 4], rotation: [0, 0, 0, 1], scale: [1, 1, 1] }, params: {} })),
  }));
  const applied: CommandPayload[][] = [];
  const host: AssistantHost = { world: () => state.doc, heightAt: (x, z) => state.terrain.heightAt(x, z), apply: (commands) => { applied.push(commands); for (const c of commands) applyCommand(state, c); return null; }, addWater: () => null, focus: () => ({ x: 0, z: 0 }) };
  return { host, applied, state };
}

describe('set_travel', () => {
  it('makes places and a board in one change, and the summary tells', () => {
    const { host, applied, state } = setup();
    const done = executeTool('set_travel', { items: [{ instance_id: 'a', use: 'place', name: 'Sales', icon: 'chart' }, { instance_id: 'b', use: 'board' }] }, host);
    expect(done).toMatchObject({ ok: true }); expect(applied).toHaveLength(1);
    expect(travelFromParams(state.doc.instances[0]!.params)).toEqual({ use: 'place', name: 'Sales', icon: 'chart' });
    expect(worldSummary(state.doc, 20)).toContain('travel place "Sales"');
    executeTool('set_travel', { items: [{ instance_id: 'a', use: null }] }, host);
    expect(travelFromParams(state.doc.instances[0]!.params)).toBeNull();
  });
  it('changes nothing for a name used twice, a slide without a path or an unknown item', () => {
    const { host, applied } = setup();
    for (const items of [[{ instance_id: 'a', use: 'place', name: 'X' }, { instance_id: 'b', use: 'place', name: 'X' }], [{ instance_id: 'a', use: 'slide' }], [{ instance_id: 'z', use: 'board' }]])
      expect(executeTool('set_travel', { items }, host).ok).toBe(false);
    expect(applied).toHaveLength(0);
  });
});
