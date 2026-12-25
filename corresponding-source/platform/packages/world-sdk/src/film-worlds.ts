import { AVAILABLE_WORLD_STYLES, FILM_WORLD_LIMIT, SIZE_TIERS, type SizeTier, type Style } from '@genvr/contracts';
import { z } from 'zod';
import { createStudioProject, readStudioProject, type StudioProject } from './studio-project.js';

/** One world of a film as a list shows it; `current` is the one that is open. */
export interface FilmWorldRow { id: string; title: string; style: Style; sizeTier: SizeTier; items: number; current: boolean }
export const FIRST_WORLD = 'world-1';
type Worlds = NonNullable<StudioProject['worlds']>;

/** The worlds of a film. A film made before films had several worlds has one: its own. */
const worldsOf = (project: StudioProject): Worlds => project.worlds ?? { current: FIRST_WORLD, list: [{ id: FIRST_WORLD, title: 'World 1' }] };
const mustBeFilm = (project: StudioProject) => { if (project.kind !== 'film' && project.kind !== 'series') throw new Error('Only a film or a series can have several worlds.'); };

export function filmWorlds(project: StudioProject): FilmWorldRow[] {
  const { current, list } = worldsOf(project);
  return list.map((row) => { const world = row.world ?? project.world; return { id: row.id, title: row.title, style: world.style.base, sizeTier: world.sizeTier, items: world.instances.length, current: row.id === current }; });
}

/** Opens another world of the film. The open one goes back into the list as it is; nothing of the film changes. */
export function openFilmWorld(project: StudioProject, id: string): StudioProject {
  mustBeFilm(project);
  const { current, list } = worldsOf(project), next = list.find((row) => row.id === id);
  if (!next) throw new Error('This world is not in the film.');
  if (id === current) return project;
  return readStudioProject({ ...project, world: next.world, terrainChunks: next.terrainChunks ?? [], worlds: { current: id, list: list.map((row) => row.id === id ? { id, title: row.title }
    : row.id === current ? { id: row.id, title: row.title, world: project.world, terrainChunks: project.terrainChunks } : row) } });
}

const freeTitle = (list: Worlds['list'], wanted: string) => {
  const base = wanted.trim().slice(0, 110) || 'World'; let title = base;
  for (let n = 2; list.some((row) => row.title.toLowerCase() === title.toLowerCase()); n++) title = `${base} ${n}`;
  return title;
};

/** Puts copies of other projects' worlds into the film; the projects they come from stay as they are. */
export function addFilmWorlds(project: StudioProject, sources: ReadonlyArray<StudioProject>): { project: StudioProject; added: string[] } {
  mustBeFilm(project);
  const worlds = worldsOf(project), list = [...worlds.list], assets = [...project.assets], added: string[] = [];
  if (list.length + sources.length > FILM_WORLD_LIMIT) throw new Error(`A film has at most ${FILM_WORLD_LIMIT} worlds.`);
  for (const source of sources) {
    if (source.lab) throw new Error('A motion lab is not a world for a film.');
    for (const asset of source.assets) {
      const same = assets.find((row) => row.id === asset.id);
      if (!same) assets.push(asset);
      else if (JSON.stringify(same) !== JSON.stringify(asset)) throw new Error(`“${source.title}” uses another version of the item ${asset.id} than this film.`);
    }
    const id = crypto.randomUUID(); added.push(id);
    list.push({ id, title: freeTitle(list, source.title), world: { ...source.world, experienceId: `local-${id}` }, terrainChunks: source.terrainChunks });
  }
  return { project: readStudioProject({ ...project, assets, worlds: { current: worlds.current, list } }), added };
}

export const NewFilmWorld = z.object({ title: z.string().trim().min(1).max(120).optional(), style: z.enum(AVAILABLE_WORLD_STYLES as [Style, ...Style[]]).default('blocky'),
  sizeTier: z.enum(Object.keys(SIZE_TIERS) as [SizeTier, ...SizeTier[]]).default('compact') }).strict();
/** A new, empty world in the film. */
export function newFilmWorld(project: StudioProject, input: z.input<typeof NewFilmWorld>): { project: StudioProject; added: string[] } {
  const { title, style, sizeTier } = NewFilmWorld.parse(input);
  return addFilmWorlds(project, [{ ...createStudioProject(style, 'empty', undefined, sizeTier), title: title ?? `World ${worldsOf(project).list.length + 1}` }]);
}

export function renameFilmWorld(project: StudioProject, id: string, title: string): StudioProject {
  mustBeFilm(project);
  const worlds = worldsOf(project), name = title.trim().slice(0, 120);
  if (!name) throw new Error('Give the world a name.');
  if (!worlds.list.some((row) => row.id === id)) throw new Error('This world is not in the film.');
  if (worlds.list.some((row) => row.id !== id && row.title.toLowerCase() === name.toLowerCase())) throw new Error('Another world of this film has that name.');
  return { ...project, worlds: { ...worlds, list: worlds.list.map((row) => row.id === id ? { ...row, title: name } : row) } };
}

/** Takes a world out of the film; the open one stays. The copy is gone, the project it came from is not touched. */
export function removeFilmWorld(project: StudioProject, id: string): StudioProject {
  mustBeFilm(project);
  const worlds = worldsOf(project);
  if (id === worlds.current) throw new Error('This world is open. Open another one first.');
  if (!worlds.list.some((row) => row.id === id)) throw new Error('This world is not in the film.');
  return { ...project, worlds: { ...worlds, list: worlds.list.filter((row) => row.id !== id) } };
}

/** What an agent can do with the worlds of the open film (the film_worlds live tool); the same steps as the world menu. */
export const FilmWorldsArgs = z.discriminatedUnion('operation', [
  z.object({ operation: z.literal('list') }).strict(),
  z.object({ operation: z.literal('open'), world: z.string().min(1).max(64) }).strict(),
  z.object({ operation: z.literal('new'), title: z.string().trim().min(1).max(120).optional(), style: NewFilmWorld.shape.style, size: NewFilmWorld.shape.sizeTier }).strict(),
  z.object({ operation: z.literal('add_mine'), projects: z.array(z.string().uuid()).min(1).max(FILM_WORLD_LIMIT) }).strict(),
  z.object({ operation: z.literal('rename'), world: z.string().min(1).max(64), title: z.string().trim().min(1).max(120) }).strict(),
  z.object({ operation: z.literal('remove'), world: z.string().min(1).max(64) }).strict(),
  z.object({ operation: z.literal('scene'), scene: z.string().min(1).max(120), world: z.string().min(1).max(64) }).strict(),
]);
