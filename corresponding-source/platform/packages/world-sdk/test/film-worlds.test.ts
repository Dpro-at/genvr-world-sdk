import { expect, it } from 'vitest';
import { addFilmWorlds, filmWorlds, newFilmWorld, openFilmWorld, renameFilmWorld } from '../src/film-worlds.js';
import { createStudioProject, createWork, readStudioProject } from '../src/studio-project.js';

const film = {};
const game = (title: string, style: 'blocky' | 'voxel' = 'blocky') => createWork({ kind: 'game', title, style, starter: 'small' });

it('starts a film in a new empty world of the chosen look and size', () => {
  const made = createWork({ kind: 'film', title: 'Rima', film, world: { style: 'realistic', sizeTier: 'medium' } });
  expect(filmWorlds(made)).toEqual([{ id: 'world-1', title: 'World 1', style: 'realistic', sizeTier: 'medium', items: 0, current: true }]);
  expect(createWork({ kind: 'film', title: 'Clay', film: { look: 'clay' } }).worlds).toBeUndefined();
  expect(() => createWork({ kind: 'film', title: 'Both', film: { look: 'clay' }, world: { style: 'voxel' } })).toThrow('from pictures');
});

it('an empty voxel world is flat, dry ground; a small one keeps its hills', () => {
  const empty = createStudioProject('voxel', 'empty');
  expect(empty.world.voxels?.generator).toBe(2);
  expect(empty.world.spawn.position[1]).toBe(4);
  expect(createStudioProject('voxel', 'small').world.voxels?.generator).toBe(1);
});

it('puts copies of several games in a film and leaves the games alone', () => {
  const valley = game('Cube Valley', 'voxel'), town = game('Quiet Town'), before = JSON.stringify([valley, town]);
  const made = createWork({ kind: 'series', title: 'Two worlds', film, worlds: [valley.id, town.id] }, [town, valley]);
  expect(filmWorlds(made).map(w => [w.title, w.style, w.current])).toEqual([['Cube Valley', 'voxel', true], ['Quiet Town', 'blocky', false]]);
  expect(JSON.stringify([valley, town])).toBe(before);
  expect(() => createWork({ kind: 'film', title: 'x', film, worlds: [valley.id] })).toThrow('not found');
  const other = filmWorlds(made)[1]!.id, opened = openFilmWorld(made, other);
  expect(opened.world.style.base).toBe('blocky');
  expect(opened.world.instances).toEqual(town.world.instances);
  expect(filmWorlds(opened).map(w => w.title)).toEqual(['Cube Valley', 'Quiet Town']);
  const back = openFilmWorld(opened, 'world-1');
  expect(back.world).toEqual(made.world);
  expect(back.terrainChunks).toEqual(made.terrainChunks);
  expect(readStudioProject(JSON.stringify(back))).toEqual(back);
});

it('gives an older film more worlds and keeps its own', () => {
  const old = createWork({ kind: 'film', title: 'Old', film });
  const { project, added } = newFilmWorld(old, { style: 'voxel' });
  expect(filmWorlds(project).map(w => w.title)).toEqual(['World 1', 'World 2']);
  expect(openFilmWorld(project, added[0]!).world.voxels?.generator).toBe(2);
  expect(filmWorlds(renameFilmWorld(project, added[0]!, 'Harbor'))[1]!.title).toBe('Harbor');
  expect(() => renameFilmWorld(project, added[0]!, 'world 1')).toThrow('Another world');
  expect(() => openFilmWorld(project, 'gone')).toThrow('not in the film');
});

it('refuses worlds in a game, broken lists and too many', () => {
  expect(() => addFilmWorlds(game('Game'), [game('Two')])).toThrow('Only a film');
  const made = createWork({ kind: 'film', title: 'F', film, world: { style: 'blocky' } });
  expect(() => readStudioProject({ ...made, worlds: { current: 'x', list: made.worlds!.list } })).toThrow('not valid');
  expect(() => readStudioProject({ ...made, worlds: { current: 'world-1', list: [{ id: 'world-1', title: 'A' }, { id: 'b', title: 'B' }] } })).toThrow('not valid');
  expect(() => addFilmWorlds(made, Array.from({ length: 12 }, () => made))).toThrow('at most 12');
});
