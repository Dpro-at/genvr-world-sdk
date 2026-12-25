import { z } from 'zod';

/**
 * The view_agent live tool: the open place without the tools (Test world), seen by the owner's own figure or by one of
 * the company's agents, like the "You" menu over the world.
 */
export const ViewAgentArgs = z.object({
  operation: z.enum(['list', 'see', 'you', 'edit']),
  agent: z.string().trim().min(1).max(200).optional(),
  from: z.enum(['eyes', 'behind']).optional(),
}).strict();

export interface ViewableAgent { id: string; name: string; department?: string | undefined; working?: boolean | undefined }

/** The agent meant by an id or a name; a name that several carry is refused with their ids. */
export function agentMeant(agents: readonly ViewableAgent[], wanted: string | undefined): ViewableAgent {
  if (!wanted) throw new Error('Give the agent: its id or its name (operation list shows them).');
  const exact = agents.find((a) => a.id === wanted);
  if (exact) return exact;
  const named = agents.filter((a) => a.name.toLowerCase() === wanted.toLowerCase());
  if (named.length === 1) return named[0]!;
  if (named.length) throw new Error(`${named.length} agents are called ${wanted}. Give one id: ${named.slice(0, 20).map((a) => `${a.id}${a.department ? ` (${a.department})` : ''}`).join(', ')}.`);
  throw new Error(`There is no agent "${wanted}" in this place. Use operation list.`);
}
