import { z } from 'zod';
import { AvatarLook, DEFAULT_AVATAR_LOOK } from '@genvr/contracts';
import { findWearable } from '@genvr/core-library';
import type { GenvrRuntime } from '@genvr/runtime';

export const StudioAgent = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,100}$/),
  name: z.string().trim().min(1).max(200),
  avatar: z.number().int().min(0).max(7),
  /** The department, for a desk in its room; the lead of a department gets its first desk. */
  department: z.string().trim().min(1).max(64).optional(),
  lead: z.boolean().optional(),
  /** Something runs for this agent now: it stays at its desk and works. */
  working: z.boolean().optional(),
  /** False: nobody chose a look for it, so it gets its own colours. */
  chosen: z.boolean().optional(),
}).strict();
export type StudioAgent = z.infer<typeof StudioAgent>;
export const StudioAgents = z.array(StudioAgent).max(200).superRefine((rows, context) => {
  if (new Set(rows.map(row => row.id)).size !== rows.length) context.addIssue({ code: 'custom', message: 'Duplicate agent ID.' });
});
const colors = ['#4263eb', '#2b8a3e', '#d48806', '#8950c6'];
/** Stable host preset IDs use actual Core Library clothing, not a copied mesh. */
export function studioAgentLook(preset: number): AvatarLook {
  if (!Number.isInteger(preset) || preset < 0 || preset > 7) throw new Error('Unknown agent avatar.');
  const wear = [`genvr.core.clothing.${preset < 4 ? 'hoodie' : 'jacket'}`, 'genvr.core.clothing.boots'];
  if (!wear.every(id => findWearable(id))) throw new Error('Agent clothing is unavailable.');
  return AvatarLook.parse({ ...DEFAULT_AVATAR_LOOK, body: 'classic', shirt: colors[preset % 4], wear });
}
const skins = ['#f2c49b', '#e0a878', '#c68a5e', '#8d5a3c', '#5f3b27', '#f7d9bd'], hairs = ['#2a1c16', '#5a3a22', '#a8672f', '#d9b36a', '#1a1a22', '#8b8b94', '#7a2f22'];
const shirts = ['#4263eb', '#2b8a3e', '#d48806', '#8950c6', '#e0503a', '#0b9aa8', '#d6457f', '#5c677d', '#f0c040', '#3b4a9c'], pants = ['#2b2d42', '#39425c', '#4a3b32', '#20303a', '#5b5f6b'];
/** Agents without a chosen look: always the same one for the same agent, and seldom the same as a neighbour's. */
export function ownAgentLook(id: string): AvatarLook {
  let h = 2166136261;
  const pick = (list: readonly string[], salt: string) => { for (const c of salt + id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return list[((h ^ (h >>> 15)) >>> 0) % list.length]!; };
  const wear = ['genvr.core.clothing.boots', pick(['genvr.core.clothing.hoodie', 'genvr.core.clothing.jacket', ''], 'wear')].filter((item) => item && findWearable(item));
  return AvatarLook.parse({ ...DEFAULT_AVATAR_LOOK, body: 'classic', skin: pick(skins, 'skin'), hair: pick(hairs, 'hair'), shirt: pick(shirts, 'shirt'), pants: pick(pants, 'pants'), wear });
}
/** An agent's player id in the runtime. */
export const AGENT_PLAYER = 'host-agent:';
const prefix = AGENT_PLAYER;
export const agentLookOf = (row: StudioAgent, localLooks: ReadonlyMap<string, AvatarLook> = new Map()): AvatarLook => localLooks.get(row.id) ?? (row.chosen === false ? ownAgentLook(row.id) : studioAgentLook(row.avatar));
type AgentRuntime = Pick<GenvrRuntime, 'upsertRemotePlayer' | 'removeRemotePlayer' | 'remotePlayerIds' | 'terrainHeightAt' | 'localPlayer'> & Partial<Pick<GenvrRuntime, 'setCrew'>>;
/** Rendering changes no agent authority and never writes host identities into portable world files. */
export function syncStudioAgents(runtime: AgentRuntime, input: unknown, localLooks: ReadonlyMap<string, AvatarLook> = new Map()): number {
  const rows = StudioAgents.parse(input).sort((a, b) => a.id.localeCompare(b.id));
  const wanted = new Set(rows.map(row => prefix + row.id));
  const look = (row: StudioAgent) => JSON.stringify(agentLookOf(row, localLooks));
  // In a company building everyone has a desk and a routine; whoever has none stands in front of the player as before.
  const seated = runtime.setCrew?.(rows.map(row => ({ id: prefix + row.id, name: row.name, look: look(row), ...(row.department ? { room: row.department } : {}), lead: row.lead ?? false, working: row.working ?? false }))) ?? new Set<string>();
  const placed = rows.filter(row => !seated.has(prefix + row.id)).map((row, index) => {
    const x = runtime.localPlayer.x + (index % 5 - Math.min(rows.length - seated.size - 1, 4) / 2) * 2;
    const z = runtime.localPlayer.z + 4 + Math.floor(index / 5) * 2;
    const y = runtime.terrainHeightAt(x, z);
    if (!Number.isFinite(y)) throw new Error('Agent ground is unavailable.');
    return { id: prefix + row.id, state: { name: row.name, x, y, z, yaw: Math.PI, clip: 'Idle', look: look(row) } };
  });
  for (const id of runtime.remotePlayerIds()) if (id.startsWith(prefix) && !wanted.has(id)) runtime.removeRemotePlayer(id);
  for (const row of placed) runtime.upsertRemotePlayer(row.id, row.state);
  return rows.length;
}
