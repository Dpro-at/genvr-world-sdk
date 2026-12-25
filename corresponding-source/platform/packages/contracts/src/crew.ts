import { z } from 'zod';

/**
 * Spots for the agents of a company: a desk they work at, and places to talk, play or rest when there is no work.
 * Stored flat in the params of a placed item, like travel and zones, so any item can be one and undo, co-building and
 * saving work as for every other setting. A `sign` is a board that shows its name and who has a desk near it. A `ball` is an item players at the `play` spots around it kick to each other.
 */
export const CREW_PARAMS = { use: 'crew', room: 'crewRoom', seat: 'crewSeat', name: 'crewName' } as const;
export const CREW_LIMITS = { room: 64, seat: 3, agents: 200 } as const;

export const CrewUse = z.enum(['desk', 'talk', 'play', 'rest', 'ball', 'sign']);
export type CrewUse = z.infer<typeof CrewUse>;

export interface CrewSpot {
  use: CrewUse;
  /** The department a desk belongs to; absent: a desk for anyone. */
  room?: string;
  /** What a sign says above the people, such as the name of the room. */
  name?: string;
  /** Height of the seat above the item's own base, in metres; absent: they stand. */
  seat?: number;
}

export function crewFromParams(params: Readonly<Record<string, unknown>>): CrewSpot | null {
  const use = CrewUse.safeParse(params[CREW_PARAMS.use]);
  if (!use.success) return null;
  const room = typeof params[CREW_PARAMS.room] === 'string' ? (params[CREW_PARAMS.room] as string).trim().slice(0, CREW_LIMITS.room) : '';
  const seat = params[CREW_PARAMS.seat], name = typeof params[CREW_PARAMS.name] === 'string' ? (params[CREW_PARAMS.name] as string).trim().slice(0, CREW_LIMITS.room) : '';
  return { use: use.data, ...(room ? { room } : {}), ...(name ? { name } : {}), ...(typeof seat === 'number' && seat >= 0 && seat <= CREW_LIMITS.seat ? { seat } : {}) };
}

/** The params to store; null clears every crew setting. */
export function crewToParams(spot: CrewSpot | null): Record<string, string | number | null> {
  return { [CREW_PARAMS.use]: spot?.use ?? null, [CREW_PARAMS.room]: spot?.room || null, [CREW_PARAMS.seat]: spot?.seat ?? null, [CREW_PARAMS.name]: spot?.name || null };
}

/** One agent of the company as the host tells it. */
export interface CrewAgent {
  id: string;
  name: string;
  /** JSON AvatarLook. */
  look: string;
  room?: string;
  /** Leads get the first desk of their room. */
  lead?: boolean;
  /** Something runs for them right now: they stay at their desk. */
  working?: boolean;
}
