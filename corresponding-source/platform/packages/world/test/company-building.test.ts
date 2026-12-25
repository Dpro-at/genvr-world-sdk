import { crewFromParams, travelFromParams, WorldDocument, type CommandPayload } from '@genvr/contracts';
import { describe, expect, it } from 'vitest';
import { BUILDING_SHAPES, buildingCommands, buildingInside, CommandHistory, companyBuilding, createWorldState, PLACE_ITEMS, ROOM_STYLES, type BuildingShape } from '../src/index.js';

const crew = { marketing: 19, sales: 20, support: 27, development: 34 };
const place = () => {
  const state = createWorldState(WorldDocument.parse({ schemaVersion: 1, experienceId: 'exp-test', version: 0, style: { base: 'blocky' }, sizeTier: 'small', access: { mode: 'private' }, environment: { sky: { preset: 'day' }, weather: { preset: 'clear' } }, terrain: {}, spawn: { position: [0, 1, 0] } }));
  const history = new CommandHistory(state, 5);
  const run = (commands: CommandPayload[]) => { history.beginGroup(); for (const c of commands) history.execute(c); history.endGroup(); };
  const change = (shape: BuildingShape, counts?: Record<string, number>) => { const made = buildingCommands(state.doc, { shape, people: counts }, () => 0); run(made.commands); return made; };
  return { state, history, run, change };
};
const desks = (doc: WorldDocument) => doc.instances.filter((i) => crewFromParams(i.params)?.use === 'desk');

describe('company building', () => {
  it('needs people for the first one, and fits rooms to the departments', () => {
    const { state, change } = place();
    expect(() => change('round')).toThrow(/number of people/);
    change('round', crew);
    const made = companyBuilding(state.doc)!;
    expect(made).toMatchObject({ shape: 'round', floors: 3 });
    for (const [room, people] of Object.entries(crew)) expect(desks(state.doc).filter((i) => i.params.crewRoom === room).length).toBeGreaterThanOrEqual(people);
    expect(state.doc.spawn.position[2]).toBeLessThan(8);
  });
  it('takes every shape with the same rooms, and one undo brings the old one back', () => {
    const { state, history, change } = place();
    change('round', crew);
    const before = JSON.stringify([...state.doc.instances].sort((a, b) => (a.instanceId < b.instanceId ? -1 : 1))), first = companyBuilding(state.doc)!, spawn = JSON.stringify(state.doc.spawn);
    const names = () => state.doc.instances.map((i) => travelFromParams(i.params)).filter((t) => t?.use === 'place').map((t) => t!.name).sort();
    const rooms = names(), seats = desks(state.doc).length;
    for (const shape of BUILDING_SHAPES) {
      change(shape);
      const now = companyBuilding(state.doc)!;
      expect(now.shape).toBe(shape); expect(now.rooms).toEqual(first.rooms); expect(names()).toEqual(rooms); expect(desks(state.doc).length).toBe(seats);
      const floors = new Set(state.doc.instances.map((i) => travelFromParams(i.params)?.note).filter(Boolean));
      expect(floors.size).toBe(now.floors);
      expect(new Set(state.doc.instances.map((i) => i.instanceId)).size).toBe(state.doc.instances.length);
    }
    change('round'); change('tower'); history.undo();
    expect(JSON.stringify(state.doc.spawn)).toBe(spawn);
    const after = [...state.doc.instances].sort((a, b) => (a.instanceId < b.instanceId ? -1 : 1)), old = JSON.parse(before) as typeof after;
    expect(after.map((i) => i.instanceId)).toEqual(old.map((i) => i.instanceId));
    let far = 0;
    after.forEach((i, n) => i.transform.position.forEach((v, a) => { far = Math.max(far, Math.abs(v - old[n]!.transform.position[a]!)); }));
    expect(far).toBeLessThan(0.03);
  });
  it('takes along what the owner put into a room, leaves the rest, and tells what is inside now', () => {
    const { state, run, change } = place();
    change('tower', crew);
    const desk = desks(state.doc).find((i) => i.transform.position[1] > 10)!, [x, y, z] = desk.transform.position;
    const own = (instanceId: string, position: [number, number, number]): CommandPayload => ({ type: 'place_item', params: { instanceId, itemId: 'genvr.core.part.box', position } });
    run([own('lamp', [x + 0.5, y + 1, z]), own('tree', [18, 0, 20]), own('bench', [-60, 0, -40]), { type: 'set_item_params', params: { instanceId: desk.instanceId, params: { color: '#ff0000' } } }]);
    const made = change('round'), at = (id: string) => state.doc.instances.find((i) => i.instanceId === id)!.transform.position;
    expect(made.moved).toEqual(['lamp']); expect(made.inside).toEqual(['tree']);
    const now = state.doc.instances.find((i) => i.instanceId === desk.instanceId)!, l = at('lamp'), d = now.transform.position;
    expect(Math.hypot(l[0] - d[0], l[2] - d[2])).toBeCloseTo(0.5, 2); expect(l[1] - d[1]).toBeCloseTo(1, 3); expect(now.params.color).toBe('#ff0000');
    expect(at('bench')).toEqual([-60, 0, -40]);
  });
  it('knows what is inside the building, after a change of shape too', () => {
    const { state, change } = place();
    expect(buildingInside(state.doc)).toBeNull();
    change('round', { sales: 12 });
    for (const shape of ['round', 'tower'] as const) {
      change(shape);
      const { contains: inside, size } = buildingInside(state.doc)!, [x, y, z] = state.doc.instances.find((i) => i.params.travelUse === 'place' || i.params.travelName)!.transform.position;
      expect(inside(x, y + 1, z)).toBe(true);
      expect(inside(...state.doc.spawn.position)).toBe(false);
      expect(inside(x, y + 200, z)).toBe(false);
      expect(x > size.minX && x < size.maxX && z > size.minZ && z < size.maxZ && y >= size.bottom && y < size.top).toBe(true);
    }
  });
  it('is not led astray by made-up ids in a file from somebody else', () => {
    const { state, run, change } = place();
    change('round', { sales: 3 });
    const rooms = companyBuilding(state.doc)!.rooms;
    run(['building-r999999999-1-0', 'building-r998-1-0', 'building-r1-999-0', 'building-r1-0-0'].map((instanceId) => ({ type: 'place_item' as const, params: { instanceId, itemId: 'genvr.core.part.box', position: [-60, 0, -40] as [number, number, number] } })));
    expect(companyBuilding(state.doc)!.rooms).toEqual(rooms);
    expect(change('tower').shape).toBe('tower');
    expect(() => buildingCommands({ ...place().state.doc }, { shape: 'round', people: { sales: 1e6 } }, () => 0)).toThrow(/too many|too small/);
  });
  it('grows with the people: a small office first, then a room for each department, and it only ever adds', () => {
    const { state, run } = place(), seats = (room?: string) => desks(state.doc).filter((i) => i.params.crewRoom === room).length;
    const grow = (people: Record<string, number>) => { const made = buildingCommands(state.doc, { people }, () => 0); run(made.commands); return made; };
    expect(grow({ '': 1 })).toMatchObject({ floors: 1, added: ['Office', 'Canteen'] });
    expect(grow({ '': 1, sales: 4 }).commands).toEqual([]);
    expect(grow({ '': 1, sales: 6, 'my-team': 3 }).added).toEqual(expect.arrayContaining(['Sales', 'My team']));
    expect(seats('my-team')).toBe(6);
    const before = companyBuilding(state.doc)!, chair = desks(state.doc).find((i) => i.params.crewRoom === 'sales')!.instanceId;
    run([{ type: 'set_item_params', params: { instanceId: chair, params: { color: '#ff0000' } } }]);
    expect(grow({ '': 1, sales: 7, 'my-team': 3, legal: 1 }).added).toEqual(expect.arrayContaining(['Sales 2', 'Legal']));
    const now = companyBuilding(state.doc)!;
    expect(now.rooms.slice(0, before.rooms.length)).toEqual(before.rooms);
    expect(state.doc.instances.find((i) => i.instanceId === chair)!.params.color).toBe('#ff0000');
    expect(grow({ '': 1 }).commands).toEqual([]);
    for (const n of [40, 100, 200]) { grow({ '': 1, sales: n / 2, support: n / 2 }); expect(seats('sales')).toBeGreaterThanOrEqual(n / 2); expect(state.doc.instances.length).toBeLessThan(PLACE_ITEMS); }
  });
  it('keeps the shape the owner chose, and changes every room to another kind without losing desks or their things', () => {
    const { state, run } = place(), go = (wish: Parameters<typeof buildingCommands>[1]) => { const made = buildingCommands(state.doc, wish, () => 0); run(made.commands); return made; };
    go({ people: { sales: 8, support: 6 }, shape: 'tower' });
    const count = desks(state.doc).length, desk = desks(state.doc).at(-1)!, [x, y, z] = desk.transform.position;
    run([{ type: 'place_item', params: { instanceId: 'lamp', itemId: 'genvr.core.part.box', position: [x + 0.5, y + 1, z] } }]);
    for (const style of ROOM_STYLES) {
      go({ style });
      const now = companyBuilding(state.doc)!;
      expect(now).toMatchObject({ shape: 'tower', style, auto: false }); expect(desks(state.doc).length).toBe(count);
      expect(new Set(state.doc.instances.map((i) => i.instanceId)).size).toBe(state.doc.instances.length);
    }
    expect(state.doc.instances.find((i) => i.instanceId === 'lamp')!.transform.position).toEqual([x + 0.5, y + 1, z]);
    go({ people: { sales: 60, support: 6 } }); expect(companyBuilding(state.doc)!.shape).toBe('tower');
  });
  it('says so when the place is too small', () => {
    const { state } = place();
    expect(() => buildingCommands({ ...state.doc, sizeTier: 'tiny' }, { shape: 'round', people: crew }, () => 0)).toThrow(/too small/);
  });
});
