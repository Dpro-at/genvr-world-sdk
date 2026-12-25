import { travelFromParams, TRAVEL_LIMITS, type Travel, type TravelIcon, type WorldDocument } from '@genvr/contracts';

export interface TravelPlace { id: string; name: string; icon: TravelIcon; note?: string }
export interface TravelStation { id: string; use: 'board' | 'slide'; name: string }
interface Point { x: number; y: number; z: number }
interface Found extends Point { id: string; yaw: number; travel: Travel }

/** Every item of the place that takes part in travel, with where it stands. */
export function travelItems(world: Pick<WorldDocument, 'instances'>): Found[] {
  const found: Found[] = [];
  for (const { instanceId, params, transform } of world.instances) {
    const travel = params.travel ? travelFromParams(params) : null;
    if (!travel) continue;
    const [x, y, z] = transform.position, q = transform.rotation;
    // The heading of a leaned item too: where its own +z points, seen from above.
    const yaw = Math.atan2(2 * (q[0] * q[2] + q[1] * q[3]), 1 - 2 * (q[0] * q[0] + q[1] * q[1]));
    found.push({ id: instanceId, x, y, z, yaw, travel });
  }
  return found;
}

/** Places in the order they were placed, one per name. */
export function travelPlaces(items: readonly Found[]): TravelPlace[] {
  const seen = new Set<string>(), places: TravelPlace[] = [];
  for (const { id, travel } of items) {
    if (travel.use !== 'place' || seen.has(travel.name) || places.length >= TRAVEL_LIMITS.places) continue;
    seen.add(travel.name);
    places.push({ id, name: travel.name, icon: travel.icon, ...(travel.note ? { note: travel.note } : {}) });
  }
  return places;
}

/** The nearest board or slide in reach, on the player's own floor. */
export function travelStationNear(items: readonly Found[], feet: Point): TravelStation | null {
  let best: { d: number; item: Found } | null = null;
  for (const item of items) {
    if (item.travel.use === 'place' || feet.y - item.y > 1.5 || item.y - feet.y > 2.2) continue;
    const d = Math.hypot(item.x - feet.x, item.z - feet.z);
    if (d <= TRAVEL_LIMITS.reach && (!best || d < best.d)) best = { d, item };
  }
  return best ? { id: best.item.id, use: best.item.travel.use as 'board' | 'slide', name: best.item.travel.name } : null;
}

/** A slide's path in the world. */
export function travelPath(item: Found): Point[] {
  const c = Math.cos(item.yaw), s = Math.sin(item.yaw);
  return (item.travel.path ?? []).map(([x, y, z]) => ({ x: item.x + x * c + z * s, y: item.y + y, z: item.z - x * s + z * c }));
}

/** Where a slider is `metres` down the path, and which way they face; null past the end. */
export function alongPath(path: readonly Point[], metres: number): (Point & { yaw: number }) | null {
  let left = Math.max(0, metres);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!, b = path[i]!, length = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    if (left <= length && length > 0) {
      const t = left / length;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
    }
    left -= length;
  }
  return null;
}

/** Metres slid after `seconds`: a quick start, then a steady fast slide. */
export const slideDistance = (seconds: number) => (seconds < 0.6 ? 5 * seconds * seconds : 1.8 + 6 * (seconds - 0.6));
