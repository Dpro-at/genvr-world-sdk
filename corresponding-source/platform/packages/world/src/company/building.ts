import { crewToParams, SIZE_TIERS, travelFromParams, travelToParams, type CommandPayload, type CrewSpot, type ItemInstance, type Travel, type WorldDocument } from '@genvr/contracts';
import * as shapes from './shapes.js';

/**
 * The building of a company: a room of six desks per department and shared rooms, inside one of eight shapes. Every
 * item carries where it belongs in its id (`building-r<room>-<look>-<n>`, `building-s-<shape>-<n>`), so the shape can
 * change at any time: rooms move as they are, with all the owner changed or put there, and only the shell is new.
 */
export const BUILDING_SHAPES = ['round', 'rectangle', 'hexagon', 'pentagon', 'twins', 'corner', 'tower', 'mix'] as const;
export type BuildingShape = (typeof BUILDING_SHAPES)[number];
export const BUILDING_NAMES: Record<BuildingShape, string> = { round: 'Round', rectangle: 'Rectangle', hexagon: 'Hexagon', pentagon: 'Pentagon', twins: 'Two buildings', corner: 'L shape', tower: 'Tower', mix: 'Round and long' };

/** How many people work in each department, by the id their agents carry. */
export type DepartmentCounts = Readonly<Record<string, number>>;
export interface CompanyBuilding { shape: BuildingShape; /** The look of each room, in order; 0 where a room was taken away. */ rooms: number[]; floors: number }
export interface BuildingChange {
  commands: CommandPayload[];
  shape: BuildingShape;
  floors: number;
  /** The owner's own things that went along with their room. */
  moved: string[];
  /** The owner's own things that stayed and now stand inside the building, outside every room. */
  inside: string[];
}

interface Slot { x: number; z: number; deg: number }
interface Part {
  itemId: string; x: number; y: number; z: number; turn: number; lean: number; stretch: [number, number, number]; room?: number;
  params: Record<string, string>; travel?: Partial<Travel> & Pick<Travel, 'use'>; crew?: CrewSpot;
}
interface Plan { slots: Slot[]; floors: number; per: number; walls: [number, number][][]; floor: [number, number][][]; groups: unknown[] }
const plan = shapes.building as (shape: BuildingShape, rooms: readonly number[]) => Plan;
const partsOf = shapes.parts as (groups: unknown[], x: number, z: number, look: number) => Part[];
const spin = shapes.turn as (x: number, z: number, deg: number) => [number, number];
const FLOOR: number = shapes.FLOOR_HEIGHT, WIDE: number = shapes.ROOM_WIDTH, DEEP: number = shapes.ROOM_DEPTH;

const PREFIX = 'building-', AT = 'buildingAt';
/** A file can come from anybody: room numbers and looks that no building has are the owner's own items. */
const ROOMS_LIMIT = 600, LOOKS: number = shapes.ROOM_LOOKS;
const ROOM_ID = /^building-r(\d{1,3})-(\d{1,3})-/, SHELL_ID = /^building-s-([a-z]+)-/;
/** The entrance looks at the start of the place: everything is turned half round. */
const LOOK = 180;
interface Spot { x: number; y: number; front: number }

/** The building of a place, read from its items; null when there is none. */
export function companyBuilding(doc: Pick<WorldDocument, 'instances'>): CompanyBuilding | null {
  let shape: BuildingShape | undefined;
  const rooms: number[] = [];
  for (const { instanceId: id } of doc.instances) {
    if (!id.startsWith(PREFIX)) continue;
    const room = roomOf(id), shell = room ? null : SHELL_ID.exec(id);
    if (room) rooms[room.room] = room.look;
    else if (shell) shape ??= BUILDING_SHAPES.find((s) => s === shell[1]);
  }
  if (!shape || !rooms.length) return null;
  const all = Array.from(rooms, (n) => n ?? 0);
  return { shape, rooms: all, floors: Math.ceil(all.length / slotsOf(shape)) };
}
const perFloor = new Map<BuildingShape, number>();
function slotsOf(shape: BuildingShape): number {
  let n = perFloor.get(shape);
  if (!n) perFloor.set(shape, (n = ((shapes.SHAPES as Record<string, () => { slots: Slot[] }>)[shape]!()).slots.length));
  return n;
}

/** The room an item belongs to, by its id. */
function roomOf(id: string): { room: number; look: number } | null {
  const found = ROOM_ID.exec(id), room = Number(found?.[1]), look = Number(found?.[2]);
  return found && room < ROOMS_LIMIT && look >= 1 && look <= LOOKS ? { room, look } : null;
}

/** The inside of a place's building: everything between its outer walls and under its roof. */
export interface BuildingInside { contains: (x: number, y: number, z: number) => boolean; size: { minX: number; maxX: number; minZ: number; maxZ: number; bottom: number; top: number } }
export function buildingInside(doc: Pick<WorldDocument, 'instances'>): BuildingInside | null {
  const now = companyBuilding(doc);
  if (!now) return null;
  const spot = spotOf(doc) ?? { x: 0, y: 0, front: 8 }, { contains, outer, floors } = standing(now.shape, now.rooms, spot), x = outer.flat().map((q) => q[0]), z = outer.flat().map((q) => q[1]);
  return { contains, size: { minX: Math.min(...x), maxX: Math.max(...x), minZ: Math.min(...z), maxZ: Math.max(...z), bottom: spot.y - 0.5, top: spot.y + floors * FLOOR } };
}
/** Where the building was put, as its first part tells. */
function spotOf(doc: Pick<WorldDocument, 'instances'>): Spot | null {
  const at = doc.instances.find((i) => typeof i.params[AT] === 'string')?.params[AT], [x, y, front] = typeof at === 'string' ? at.split(' ').map(Number) : [];
  return [x, y, front].every(Number.isFinite) ? { x: x!, y: y!, front: front! } : null;
}

const quat = (turnDeg: number, leanDeg: number): [number, number, number, number] => {
  const y = (turnDeg * Math.PI) / 360, x = (leanDeg * Math.PI) / 360, r = (v: number) => Math.round(v * 1e6) / 1e6;
  return [r(Math.cos(y) * Math.sin(x)), r(Math.sin(y) * Math.cos(x)), r(-Math.sin(y) * Math.sin(x)), r(Math.cos(y) * Math.cos(x))];
};
const turned = ([x, y, z, w]: readonly number[], deg: number): [number, number, number, number] => {
  const s = Math.sin((deg * Math.PI) / 360), c = Math.cos((deg * Math.PI) / 360), r = (v: number) => Math.round(v * 1e6) / 1e6;
  return [r(c * x! + s * z!), r(c * y! + s * w!), r(c * z! - s * x!), r(c * w! - s * y!)];
};
const near = (v: number) => Math.round(v * 1000) / 1000;

/** A plan where it stands: its middle lies behind the front line. */
function standing(shape: BuildingShape, rooms: readonly number[], spot: Spot) {
  const p = plan(shape, rooms), z = spot.front + Math.max(...p.walls.flat().map((q) => q[1]));
  const outer = p.floor.map((poly) => poly.map(([a, b]) => { const [x, c] = spin(a, b, LOOK); return [x + spot.x, c + z] as const; }));
  const all = outer.flat(), out = p.slots[0]!, start = { x: near(spot.x - out.x), z: near(z - out.z - DEEP / 2 - 5) };
  return {
    ...p, middle: { x: spot.x, z }, outer, start,
    size: { minX: Math.min(...all.map((q) => q[0])) - 1, maxX: Math.max(...all.map((q) => q[0])) + 1, minZ: Math.min(start.z - 4, ...all.map((q) => q[1])), maxZ: Math.max(...all.map((q) => q[1])) + 1 },
    /** Where a room is: its middle on its floor, and its turn. */
    room: (i: number) => { const s = p.slots[i % p.per]!, [x, c] = spin(s.x, s.z, LOOK); return { x: x + spot.x, z: c + z, y: spot.y + Math.floor(i / p.per) * FLOOR, deg: s.deg + LOOK }; },
    contains: (x: number, y: number, c: number) => y < spot.y + p.floors * FLOOR && y > spot.y - 1 && outer.some((poly) => poly.reduce((odd, a, i) => { const b = poly[(i + 1) % poly.length]!; return (a[1] <= c) !== (b[1] <= c) && x < a[0] + ((c - a[1]) / (b[1] - a[1])) * (b[0] - a[0]) ? !odd : odd; }, false)),
  };
}

function place(instanceId: string, part: Part, spot: Spot, extra: Record<string, string> = {}): CommandPayload {
  const set = { ...(part.travel ? travelToParams({ name: '', icon: 'pin', ...part.travel }) : {}), ...(part.crew ? crewToParams(part.crew) : {}) };
  const own = Object.fromEntries(Object.entries(set).filter((row): row is [string, string | number] => row[1] !== null));
  return { type: 'place_item', params: { instanceId, itemId: part.itemId, position: [part.x, near(part.y + spot.y), part.z], rotation: quat(part.turn, part.lean), scale: part.stretch.map((v) => Math.round(v * 100) / 100) as [number, number, number], itemParams: { ...part.params, ...own, ...extra } } };
}

/**
 * The commands that give the place's building another shape, or make one for `departments` where there is none.
 * They belong into one undo step. Throws an Error with a plain reason when the place has no room for it.
 */
export function buildingCommands(doc: Pick<WorldDocument, 'instances' | 'sizeTier' | 'spawn'>, shape: BuildingShape, heightAt: (x: number, z: number) => number, departments?: DepartmentCounts): BuildingChange {
  const old = companyBuilding(doc);
  if (!old && !Object.values(departments ?? {}).some((n) => n > 0)) throw new Error('There is no building here yet. Give the departments with their number of people to make one.');
  const rooms = old?.rooms ?? (shapes.roomsFor as (counts: DepartmentCounts) => number[])(departments!);
  if (rooms.length > ROOMS_LIMIT) throw new Error('These are too many agents for one building.');
  const spot = spotOf(doc) ?? { x: 0, y: near(heightAt(0, 8)), front: 8 };
  const next = standing(shape, rooms, spot), half = SIZE_TIERS[doc.sizeTier].sideMeters / 2, { size } = next;
  if (Math.max(-size.minX, size.maxX, -size.minZ, size.maxZ) > half) throw new Error('This place is too small for that shape. Make the place larger or choose a smaller shape.');
  const commands: CommandPayload[] = [], moved: string[] = [], inside: string[] = [], was = old ? standing(old.shape, rooms, spot) : null;
  const roomAt = (x: number, y: number, z: number) => {
    if (was) for (let i = 0; i < rooms.length; i++) {
      const r = was.room(i), [dx, dz] = spin(x - r.x, z - r.z, -r.deg);
      if (Math.abs(dx) <= WIDE / 2 && Math.abs(dz) <= DEEP / 2 && y >= r.y - 0.1 && y < r.y + FLOOR - 0.1) return i;
    }
    return -1;
  };
  const carry = (item: ItemInstance, i: number) => {
    const from = was!.room(i), to = next.room(i), { position: p, rotation: q } = item.transform, [lx, lz] = spin(p[0] - from.x, p[2] - from.z, -from.deg), [x, z] = spin(lx, lz, to.deg);
    commands.push({ type: 'transform_item', params: { instanceId: item.instanceId, position: [near(x + to.x), near(p[1] - from.y + to.y), near(z + to.z)], rotation: turned(q, to.deg - from.deg) } });
    const travel = travelFromParams(item.params);
    if (travel?.use === 'place' && /^Floor \d+$/.test(travel.note ?? '')) commands.push({ type: 'set_item_params', params: { instanceId: item.instanceId, params: travelToParams({ ...travel, note: `Floor ${Math.floor(i / next.per) + 1}` }) } });
  };
  // Clearing from the end keeps taking items out of the list cheap.
  const shell = doc.instances.filter((i) => SHELL_ID.test(i.instanceId)).reverse();
  for (const { instanceId } of shell) commands.push({ type: 'remove_item', params: { instanceId } });
  for (const item of doc.instances) {
    const id = item.instanceId, own = roomOf(id), [x, y, z] = item.transform.position;
    if (own) { if (was && old!.shape !== shape) carry(item, own.room); continue; }
    if (SHELL_ID.test(id)) continue;
    const i = roomAt(x, y, z);
    if (i >= 0) { if (old!.shape !== shape) carry(item, i); moved.push(id); } else if (next.contains(x, y, z)) inside.push(id);
  }
  let first = true;
  const counts = new Map<string, number>();
  for (const part of partsOf(next.groups, next.middle.x, next.middle.z, LOOK)) {
    if (part.room !== undefined && old) continue;
    const kind = part.room === undefined ? `s-${shape}` : `r${part.room}-${rooms[part.room]}`, n = counts.get(kind) ?? 0;
    counts.set(kind, n + 1);
    commands.push(place(`${PREFIX}${kind}-${n}`, part, spot, first && part.room === undefined ? { [AT]: `${spot.x} ${spot.y} ${spot.front}` } : {}));
    if (part.room === undefined) first = false;
  }
  // The start stays where the owner put it, unless it was at the old entrance or would be inside.
  const [sx, sy, sz] = doc.spawn.position, atDoor = was && Math.hypot(sx - was.start.x, sz - was.start.z) < 0.5;
  if (!old || atDoor || next.contains(sx, sy, sz)) commands.push({ type: 'set_spawn', params: { spawn: { ...doc.spawn, position: [next.start.x, near(heightAt(next.start.x, next.start.z) + 1), next.start.z], rotation: [0, 0, 0, 1] } } });
  return { commands, shape, floors: next.floors, moved, inside };
}
