import { expect, it } from 'vitest';
import { LIVE_TOOLS } from '../src/mcp-live.js';
import { agentMeant, ViewAgentArgs } from '../src/view-agent.js';

const team = [{ id: 'a1', name: 'Mira', department: 'sales' }, { id: 'a2', name: 'Noah' }, { id: 'a3', name: 'mira', department: 'support' }];
it('lists view_agent as a live Studio tool and finds the agent meant', () => {
  expect(LIVE_TOOLS.map((tool) => tool.name)).toContain('view_agent');
  expect(agentMeant(team, 'a3').id).toBe('a3');
  expect(agentMeant(team, 'NOAH').id).toBe('a2');
  expect(() => agentMeant(team, 'Mira')).toThrow(/a1 \(sales\), a3 \(support\)/);
  expect(() => agentMeant(team, 'Zoe')).toThrow(/no agent/);
  expect(() => agentMeant(team, undefined)).toThrow(/Give the agent/);
  expect(() => ViewAgentArgs.parse({ operation: 'see', from: 'above' })).toThrow();
});
