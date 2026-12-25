import { travelFromParams, travelToParams } from '@genvr/contracts';
import { describe, expect, it } from 'vitest';
import { alongPath, slideDistance, travelItems, travelPath, travelPlaces, travelStationNear } from '../src/travel.js';

const item = (instanceId: string, position: number[], travel: Parameters<typeof travelToParams>[0], turn = 0) =>
  ({ instanceId, itemId: 'genvr.core.part.box', params: Object.fromEntries(Object.entries(travelToParams(travel)).filter(([, v]) => v !== null)), transform: { position, rotation: [0, Math.sin(turn / 2), 0, Math.cos(turn / 2)], scale: [1, 1, 1] } }) as never;
const world = { instances: [
  item('sales', [10, 3.6, 0], { use: 'place', name: 'Sales', icon: 'chart', note: 'Floor 2' }),
  item('again', [11, 3.6, 0], { use: 'place', name: 'Sales', icon: 'pin' }),
  item('board', [0, 0.2, 0], { use: 'board', name: '', icon: 'pin' }),
  item('slide', [1, 7, 0], { use: 'slide', name: '', icon: 'pin', path: [[0, 0, 0], [0, -3, 4]] }, Math.PI / 2),
] };

describe('travel', () => {
  it('stores and reads its settings, and is nothing without a name or a path', () => {
    const slide = { use: 'slide' as const, name: 'Fast', icon: 'food' as const, path: [[0, 0, 0], [1, -2, 3.5]] as [number, number, number][] };
    expect(travelFromParams(travelToParams(slide))).toEqual(slide);
    expect(travelFromParams({ travel: 'place' })).toBeNull();
    expect(travelFromParams({ travel: 'slide', travelPath: 'a b' })).toBeNull();
  });
  it('lists each name once and finds the station on the player\'s own floor', () => {
    const rows = travelItems(world);
    expect(travelPlaces(rows)).toEqual([{ id: 'sales', name: 'Sales', icon: 'chart', note: 'Floor 2' }]);
    expect(travelStationNear(rows, { x: 1, y: 0.2, z: 0.5 })?.id).toBe('board');
    expect(travelStationNear(rows, { x: 1, y: 7, z: 0.5 })?.id).toBe('slide');
    expect(travelStationNear(rows, { x: 5, y: 0.2, z: 0 })).toBeNull();
  });
  it('turns the path with the item and ends after its length', () => {
    const path = travelPath(travelItems(world).find((row) => row.id === 'slide')!);
    expect(path[1]!.x).toBeCloseTo(5); expect(path[1]!.y).toBeCloseTo(4); expect(path[1]!.z).toBeCloseTo(0);
    expect(alongPath(path, 2.5)).toMatchObject({ y: 5.5 });
    expect(alongPath(path, 5.1)).toBeNull();
    expect(slideDistance(1)).toBeGreaterThan(slideDistance(0.6));
  });
});
