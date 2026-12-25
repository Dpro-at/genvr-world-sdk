import { describe, expect, it } from 'vitest';
import { companyPicture, createCompany, importStudioProject, readStudioProject } from '../src/studio-project.js';

describe('the place of the host company', () => {
  it('has a building with a desk for everybody, and boxes for a picture', () => {
    const place = createCompany({ title: 'My company', people: { '': 1, sales: 8, support: 7 }, rooms: 'cute' }), picture = companyPicture(place)!;
    expect(place).toMatchObject({ kind: 'game', title: 'My company', company: { people: { '': 1, sales: 8, support: 7 }, floors: picture.floors }, world: { style: { base: 'voxel' } } });
    expect(picture).toMatchObject({ rooms: 'cute' });
    expect(picture.seats.length).toBeGreaterThanOrEqual(16);
    expect(picture.boxes.every((b) => b.length === 12 && b.every(Number.isFinite))).toBe(true);
    expect(readStudioProject(place).company).toEqual(place.company);
  });
  it('is an ordinary place in a file, and refuses wrong choices', () => {
    const place = createCompany({ title: 'Me', people: { '': 2 } });
    expect(importStudioProject(JSON.stringify(place)).company).toBeUndefined();
    expect(() => createCompany({ title: 'Me', people: {} })).toThrow(/people/);
    expect(() => createCompany({ title: 'Me', people: { '': 1 }, shape: 'castle' as never })).toThrow();
    expect(companyPicture({ world: { ...place.world, instances: [] } })).toBeNull();
  });
});
