import { z } from 'zod';

/**
 * Travel inside a place: a board (or a slide) the player stands at, picks a named place from a list and is taken
 * there. Stored flat in the params of a placed item, like zones and rides, so any item can be one and undo,
 * co-building and saving work as for every other setting.
 */
export const TRAVEL_PARAMS = { use: 'travel', name: 'travelName', icon: 'travelIcon', note: 'travelNote', path: 'travelPath' } as const;
export const TRAVEL_LIMITS = { name: 48, note: 48, path: 16, places: 200, reach: 2 } as const;

/** place: somewhere to go. board: moves the player at once. slide: they slide down its path first. */
export const TravelUse = z.enum(['place', 'board', 'slide']);
export type TravelUse = z.infer<typeof TravelUse>;
/** Pictures the list can show beside a place. */
export const TRAVEL_ICONS = ['pin', 'code', 'megaphone', 'chart', 'headset', 'coins', 'shield', 'gear', 'people', 'flask', 'palette', 'scale', 'server', 'database', 'book', 'film', 'heart', 'food', 'crown', 'table', 'bell'] as const;
export const TravelIcon = z.enum(TRAVEL_ICONS);
export type TravelIcon = z.infer<typeof TravelIcon>;
/** Points of a slide, in metres from the item's own spot and in its own turn. */
export const TravelPath = z.array(z.tuple([z.number().finite(), z.number().finite(), z.number().finite()])).min(2).max(TRAVEL_LIMITS.path);
export type TravelPath = z.infer<typeof TravelPath>;

export interface Travel { use: TravelUse; name: string; icon: TravelIcon; note?: string; path?: TravelPath }

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

/** What an item's params make of it, or null: a place needs a name, a slide a path. */
export function travelFromParams(params: Readonly<Record<string, unknown>>): Travel | null {
  const use = TravelUse.safeParse(params[TRAVEL_PARAMS.use]);
  if (!use.success) return null;
  const name = text(params[TRAVEL_PARAMS.name], TRAVEL_LIMITS.name), note = text(params[TRAVEL_PARAMS.note], TRAVEL_LIMITS.note);
  if (use.data === 'place' && !name) return null;
  const icon = TravelIcon.safeParse(params[TRAVEL_PARAMS.icon]);
  const raw = params[TRAVEL_PARAMS.path];
  const path = typeof raw === 'string' ? TravelPath.safeParse(raw.split(';').map((point) => point.trim().split(/\s+/).map(Number))) : null;
  if (use.data === 'slide' && !path?.success) return null;
  return { use: use.data, name, icon: icon.success ? icon.data : 'pin', ...(note ? { note } : {}), ...(path?.success ? { path: path.data } : {}) };
}

/** The params to store; null clears every travel setting. */
export function travelToParams(travel: Travel | null): Record<string, string | null> {
  return {
    [TRAVEL_PARAMS.use]: travel?.use ?? null,
    [TRAVEL_PARAMS.name]: travel?.name || null,
    [TRAVEL_PARAMS.icon]: travel && travel.icon !== 'pin' ? travel.icon : null,
    [TRAVEL_PARAMS.note]: travel?.note || null,
    [TRAVEL_PARAMS.path]: travel?.path ? travel.path.map((p) => p.map((n) => Math.round(n * 1000) / 1000).join(' ')).join(';') : null,
  };
}
