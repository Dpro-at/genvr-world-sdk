import { crewFromParams, crewToParams, type CrewAgent, type CrewSpot } from '@genvr/contracts';
import { describe, expect, it } from 'vitest';
import { assignDesks, Crew, crewPlaces, crewSigns, type CrewPlace } from '../src/crew.js';
import { WalkField, WalkMap, type Solid } from '../src/walk-map.js';

const area = { minX: -12, maxX: 12, minZ: -12, maxZ: 12 };
const box = (x: number, y: number, z: number, w: number, h: number, d: number): Solid => ({ x, y, z, qx: 0, qy: 0, qz: 0, qw: 1, min: [-w / 2, 0, -d / 2], max: [w / 2, h, d / 2] });
const stairs = Array.from({ length: 14 }, (_, i) => box(-2.1 + i * 0.3, (i + 1) * 0.2 - 0.2, 5, 0.32, 0.2, 1.4));
const place = (id: string, x: number, y: number, z: number, spot: CrewSpot): CrewPlace => ({ id, x, y, z, yaw: 0, spot });
const agent = (id: string, more: Partial<CrewAgent> = {}): CrewAgent => ({ id, name: id, look: '', ...more });

describe('walk map', () => {
  it('goes round a wall, not through it, and only through a gap a person fits in', () => {
    const map = new WalkMap([box(0, 0, -6.5, 0.3, 3, 11), box(0, 0, 6.5, 0.3, 3, 11)], area, () => 0);
    const field = new WalkField(map, map.near({ x: 6, y: 0, z: 9 }, 1));
    expect(field.advance(10)).toBe(false); field.advance(1e9);
    const way = field.from(map.near({ x: -6, y: 0, z: 9 }, 1))!;
    expect(way.some((p) => Math.abs(p.x) < 0.6 && Math.abs(p.z) < 1)).toBe(true);
    const shut = new WalkMap([box(0, 0, 0, 0.3, 3, 24)], area, () => 0), side = new WalkField(shut, shut.near({ x: 6, y: 0, z: 9 }, 1));
    side.advance(1e9); expect(shut.near({ x: -6, y: 0, z: 9 }, 1, (n) => side.reached(n))).toBe(-1);
  });
  it('climbs stairs to a floor above and never steps up a table', () => {
    const map = new WalkMap([...stairs, box(6.2, 2.6, 5, 8, 0.2, 6), box(-6, 0, 0, 1, 0.8, 1)], area, () => 0);
    const field = new WalkField(map, map.near({ x: 6, y: 2.8, z: 5 }, 1)); field.advance(1e9);
    const way = field.from(map.near({ x: -8, y: 0, z: 0 }, 1))!;
    expect(way.at(-1)!.y).toBeCloseTo(2.8);
    for (let i = 1; i < way.length; i++) if (Math.abs(way[i]!.y - way[i - 1]!.y) > 0.05) expect(Math.abs(way[i]!.z - 5)).toBeLessThan(1);
    expect(way.some((p) => p.y > 0.5 && p.x < -3)).toBe(false);
  });
  it('spreads people over the width of a wide flight, and lets them past a turned rail', () => {
    const wide = Array.from({ length: 14 }, (_, i) => box(-2.1 + i * 0.3, (i + 1) * 0.2 - 0.2, 0, 0.32, 0.2, 8)), turn = Math.SQRT1_2;
    // A leaning rail along the flight, turned by its yaw, as the building places it.
    const lean = -0.29, c = Math.cos(lean), n = Math.sin(lean), rail = (z: number): Solid => ({ x: 0, y: 1.6, z, qx: turn * n, qy: turn * c, qz: -turn * n, qw: turn * c, min: [-0.05, 0, -2.4], max: [0.05, 0.8, 2.4] });
    const map = new WalkMap([...wide, rail(-3.9), rail(3.9), box(6.2, 2.6, 0, 8, 0.2, 10)], area, () => 0), field = new WalkField(map, map.near({ x: 6, y: 2.8, z: 0 }, 1)); field.advance(1e9);
    const way = field.from(map.near({ x: -8, y: 0, z: 0 }, 1))!, middle = (lane: number) => map.lanes(way, lane).find((p) => p.y > 1.2 && p.y < 1.6)!.z;
    expect(Math.abs(middle(0.05) - middle(0.95))).toBeGreaterThan(5);
    expect(map.lanes(way, 0.9).at(-1)).toEqual(way.at(-1));
  });
});

describe('crew', () => {
  const places = [place('d1', -8, 0, 0, { use: 'desk', room: 'Sales', seat: 0.5 }), place('d2', -8, 0, 3, { use: 'desk', room: 'sales', seat: 0.5 }), place('d3', -8, 0, 6, { use: 'desk', seat: 0.5 }),
    place('t1', 6, 0, 0, { use: 'talk' }), place('t2', 6, 0, 1.6, { use: 'talk' })];
  it('stores its settings', () => {
    const spot = { use: 'desk' as const, room: 'sales', seat: 0.5 };
    expect(crewFromParams(crewToParams(spot))).toEqual(spot);
    expect(crewFromParams({ crew: 'sleep' })).toBeNull();
    expect(crewPlaces({ instances: [{ instanceId: 'a', params: { crew: 'talk' }, transform: { position: [1, 2, 3], rotation: [0, 1, 0, 0], scale: [1, 1, 1] } }] } as never)[0]).toMatchObject({ x: 1, yaw: Math.PI, spot: { use: 'talk' } });
  });
  it('gives the lead the first desk of the department and others a desk for anyone', () => {
    const desks = assignDesks([agent('a', { room: 'sales' }), agent('b', { room: 'Sales', lead: true }), agent('c', { room: 'legal' }), agent('d', { room: 'legal' })], places);
    expect([...desks].map(([id, p]) => [id, p.id])).toEqual([['b', 'd1'], ['a', 'd2'], ['c', 'd3']]);
  });
  it('lists on a sign who has a desk of its department near it', () => {
    const signs = [place('s1', -8, 1, -3, { use: 'sign', room: 'sales', name: 'Sales' }), place('s2', 20, 1, 0, { use: 'sign', room: 'sales', name: 'Sales 2' }), place('s3', -8, 1, 8, { use: 'sign', name: 'Reception' })], all = [...places, place('far', 20, 0, 3, { use: 'desk', room: 'sales', seat: 0.5 }), ...signs];
    const team = [agent('a', { room: 'sales' }), agent('b', { room: 'sales', lead: true }), agent('c', { room: 'sales' }), agent('d')];
    expect(crewSigns(all, assignDesks(team, all), team).map(({ place: p, people }) => [p.spot.name, people.map((q) => q.agent.id)])).toEqual([['Sales', ['b', 'a']], ['Sales 2', ['c']], ['Reception', ['d']]]);
  });
  it('keeps who works at the desk, lets the others meet, and calls them back for work', () => {
    const crew = new Crew(); crew.setPlace(places, new WalkMap([], area, () => 0));
    const people = [agent('a', { room: 'sales', working: true }), agent('b', { room: 'sales' }), agent('c')];
    expect(crew.setAgents(people).size).toBe(3);
    const clips = new Map<string, Set<string>>(), at = new Map<string, { x: number; z: number }>(); let jump = 0;
    const run = (seconds: number) => { for (let i = 0; i < seconds * 10; i++) crew.update(0.1, (id, s) => { const old = at.get(id); if (old && Math.hypot(s.x - old.x, s.z - old.z) > 1.5) jump++; at.set(id, s); if (!clips.has(id)) clips.set(id, new Set()); clips.get(id)!.add(s.clip); }); };
    run(400);
    expect([...clips.get('a')!]).toEqual(['Type']);
    for (const id of ['b', 'c']) for (const clip of ['Walk', 'Sit', 'Idle']) expect(clips.get(id)).toContain(clip);
    expect(clips.get('b')).toContain('Talk');
    crew.setAgents(people.map((p) => ({ ...p, working: true }))); run(60); clips.clear(); run(5);
    for (const id of ['a', 'b', 'c']) expect([...clips.get(id)!]).toEqual(['Type']);
    expect(jump).toBe(0);
  });
  it('sits everybody at the moved desk when the building took another shape around them', () => {
    const crew = new Crew(), at = new Map<string, { x: number; z: number }>(), run = (n: number) => { for (let i = 0; i < n; i++) crew.update(0.1, (id, s) => at.set(id, { x: s.x, z: s.z })); };
    crew.setPlace(places, new WalkMap([], area, () => 0)); crew.setAgents([agent('a', { room: 'sales' }), agent('b', { room: 'sales' })]);
    crew.letGo('a'); let walking = false;
    for (let i = 0; i < 3000 && !walking; i++) { run(1); walking = [...at.values()].some((p) => p.x > -7 && p.x < 5); }
    expect(walking).toBe(true);
    crew.setPlace(places.map((p) => ({ ...p, x: p.x + 40 })), null); run(1);
    for (const p of at.values()) expect([32, 46]).toContain(p.x);
  });
  it('goes where the person walks as them, and finds the way back to the desk', () => {
    const crew = new Crew(); crew.setPlace(places, new WalkMap([], area, () => 0));
    crew.setAgents([agent('a', { room: 'sales', working: true })]);
    const at = { x: 0, z: 0, clip: '' }, step = (dt = 0.1) => crew.update(dt, (_, s) => Object.assign(at, s));
    const floor = crew.floorAt('a')!; expect(Math.hypot(floor.x + 8, floor.z)).toBeLessThan(2.2); expect(crew.floorAt('nobody')).toBeNull();
    expect(crew.lead('a', { x: 5, y: 0, z: 5, yaw: 1, clip: 'Run' })).toBe(true);
    for (let i = 0; i < 300; i++) step();
    expect(at).toMatchObject({ x: 5, z: 5, clip: 'Run' });
    crew.letGo('a'); let jump = 0, walked = false;
    for (let i = 0; i < 300; i++) { const { x, z } = at; step(); jump = Math.max(jump, Math.hypot(at.x - x, at.z - z)); walked ||= at.clip === 'Walk'; }
    expect(walked).toBe(true); expect(jump).toBeLessThan(1.5); expect(at).toMatchObject({ x: -8, z: 0, clip: 'Type' });
    crew.lead('a', { x: 90, y: 0, z: 90, yaw: 0, clip: 'Walk' }); crew.letGo('a'); for (let i = 0; i < 20; i++) step();
    expect(at).toMatchObject({ x: -8, z: 0, clip: 'Type' });
  });
});
