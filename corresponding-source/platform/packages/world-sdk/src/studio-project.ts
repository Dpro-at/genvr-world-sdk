import { FILM_LOOKS } from '@genvr/film';
import { z } from 'zod';
import { AVAILABLE_WORLD_STYLES, FILM_WORLD_LIMIT, FilmStart, type SizeTier, WorkKind, GameMadeMoves, LabProjectData, PlaySettings, WorldDocument, WorldPackage, SIZE_TIERS, WORLD_GENERATOR, supportsWorldStarter, defaultPlaySettings, type Style, type WorldSeed } from '@genvr/contracts';
import { getCoreItem, getGround, groundRef, itemBoundsForStyle, itemFootprint, starterGroundMaterials } from '@genvr/core-library';
import { applyCommand, buildingCommands, BUILDING_SHAPES, companyBuilding, PLACE_ITEMS, ROOM_STYLES, createWorldState, decodeChunk, encodeTerrain, smallStarterCommands, starterWorldCommands, BLOCKS, VOXEL_CHUNK, VOXEL_LAYERS, WHITE_ROOM, whiteRoomCommands, type WorldState } from '@genvr/world';
import { replayWorldPackage } from './session.js';
import { FIRST_WORLD, addFilmWorlds } from './film-worlds.js';

export const STUDIO_PROJECT_BYTES = 64 * 1024 * 1024;
export const StudioProject = z.object({
  format: z.literal('genvr-studio'), version: z.literal(1),
  id: z.string().uuid(), title: z.string().trim().min(1).max(120),
  play: PlaySettings, world: WorldDocument,
  avatarBodies: z.record(z.string().min(1).max(120), z.enum(['robot', 'human', 'classic', 'simple', 'starter'])).optional(),
  terrainChunks: z.array(z.string().max(16 * 1024 * 1024)).max(4096),
  assets: WorldPackage.shape.assets,
  /** A motion lab project (MOTION-LAB): its course, run settings, last runs and motion versions. */
  lab: LabProjectData.optional(),
  /** Board M19: motions made in the Lab used in this project (keys 1–8, or instead of a base move of its avatar), with their keys. */
  madeMoves: GameMadeMoves.optional(),
  /** A game, a film or a series; absent in projects saved before kinds existed (the Studio adds it when it opens one). */
  kind: WorkKind.optional(),
  /** The building of the host's company, which grows with its agents: how many people it knew last by department ('' for none; never who), and its floors. */
  company: z.object({ people: z.record(z.string().max(64), z.number().int().min(0).max(10_000)), floors: z.number().int().min(0).max(1000) }).strict().optional(),
  /** The choices a film or series starts with; the Studio prepares the film from them once. */
  film: FilmStart.optional(),
  /** What a host's list shows of the film without reading it: its look, length and number of episodes. */
  filmInfo: z.object({ look: z.string().max(40), seconds: z.number().int().min(0).max(720_000), episodes: z.number().int().min(0).max(1000) }).strict().optional(),
  /**
   * The worlds of a film, in order. `world` and `terrainChunks` of the project are always the open one, so its row
   * holds only the name; the others wait here complete. Absent: one world. The files of items are shared in `assets`.
   */
  worlds: z.object({ current: z.string().min(1).max(64), list: z.array(z.object({ id: z.string().min(1).max(64), title: z.string().trim().min(1).max(120),
    world: WorldDocument.optional(), terrainChunks: z.array(z.string().max(16 * 1024 * 1024)).max(4096).optional() }).strict()).min(1).max(FILM_WORLD_LIMIT) }).strict().optional(),
}).strict();
export type StudioProject = z.infer<typeof StudioProject>;

/**
 * An empty place shows light squares, not a green field. Works made before that open with them
 * too, as long as nobody built, painted or shaped anything there.
 */
export function withEmptyGround(project: StudioProject): StudioProject {
  const { world } = project, ground = getGround('baseplate');
  if (!ground || world.voxels || world.style.base === 'realistic' || world.instances.length || world.roads.length || world.environment.water.length || world.environment.rivers.length || world.terrain.world || Object.keys(world.terrain.materials ?? {}).length || project.terrainChunks.length) return project;
  return { ...project, world: { ...world, terrain: { ...world.terrain, materials: { '0': groundRef(ground) } } } };
}

/** Local snapshots never enter the platform's format-1 command-journal import API. */
export function readStudioProject(input: unknown, { otherWorldsChecked = false }: { /** A save of the open world: the film's other worlds were checked when they were read or added. */ otherWorldsChecked?: boolean } = {}): StudioProject {
  const text = typeof input === 'string' ? input : JSON.stringify(input);
  if (new TextEncoder().encode(text).length > STUDIO_PROJECT_BYTES) throw new Error((input as Partial<StudioProject> | null)?.worlds ? 'The worlds of this film are larger than 64 MB together. Use fewer or smaller worlds.' : 'Studio project exceeds 64 MB.');
  const project = StudioProject.parse(JSON.parse(text));
  const assets = new Set<string>();
  for (const asset of project.assets) {
    if (assets.has(asset.id) || getCoreItem(asset.id) || asset.id !== asset.manifest.id || new Set(asset.files.map(f => f.path)).size !== asset.files.length) throw new Error('Invalid local asset IDs or files.');
    assets.add(asset.id);
  }
  checkWorld(project, assets);
  if (project.worlds) {
    const { current, list } = project.worlds;
    if (project.kind !== 'film' && project.kind !== 'series') throw new Error('Only a film or a series can have several worlds.');
    if (new Set(list.map(row => row.id)).size !== list.length || !list.some(row => row.id === current)
      || list.some(row => (row.id === current) === Boolean(row.world) || (!row.world && row.terrainChunks))) throw new Error('The worlds of this film are not valid.');
    if (!otherWorldsChecked) for (const row of list) if (row.world) checkWorld({ world: row.world, terrainChunks: row.terrainChunks ?? [] }, assets);
  }
  return project;
}

/** One world with its ground and items; throws when something does not fit. */
function checkWorld(project: Pick<StudioProject, 'world' | 'terrainChunks'>, assets: ReadonlySet<string>): void {
  if (project.world.instances.length > PLACE_ITEMS) throw new Error(`Studio project exceeds ${PLACE_ITEMS} items.`);
  if (project.world.access.mode !== 'private') throw new Error('Local Studio projects must remain private.');
  const seen = new Set<string>();
  const half = SIZE_TIERS[project.world.sizeTier].sideMeters / 2;
  for (const encoded of project.terrainChunks) {
    const row = JSON.parse(encoded);
    const size = row.kind === 'voxel-edits' ? VOXEL_CHUNK : project.world.terrain.chunkSizeMeters;
    const field = row.kind === 'terrain-fields-v1';
    if (!field && (!Number.isInteger(row.cx) || !Number.isInteger(row.cz) || row.cx < Math.floor(-half / size) || row.cx >= Math.ceil(half / size) || row.cz < Math.floor(-half / size) || row.cz >= Math.ceil(half / size))) throw new Error('Terrain chunk lies outside the world.');
    const key = field ? `f:${row.setId}:${row.tx},${row.tz}` : `${row.kind ?? 'height'}:${row.cx},${row.cz}`;
    if (seen.has(key)) throw new Error('Duplicate terrain chunk.');
    seen.add(key);
    if (field) continue; // The canonical field loader validates metadata, encoded channels and completeness.
    if (row.kind === 'voxel-edits') {
      if (!project.world.voxels || row.v !== 1 || typeof row.e !== 'string' || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(row.e)) throw new Error('Invalid voxel chunk.');
      const bytes = Uint8Array.from(atob(row.e), c => c.charCodeAt(0));
      if (bytes.length % 4 || bytes.length > VOXEL_CHUNK * VOXEL_CHUNK * VOXEL_LAYERS * 4) throw new Error('Invalid voxel edit length.');
      const view = new DataView(bytes.buffer), indices = new Set<number>();
      for (let i = 0; i < bytes.length; i += 4) {
        const value = view.getUint32(i, true), index = value >>> 8;
        if (indices.has(index) || index >= VOXEL_CHUNK * VOXEL_CHUNK * VOXEL_LAYERS || (value & 255) >= BLOCKS.length) throw new Error('Invalid voxel edit.');
        indices.add(index);
      }
    } else {
      if (row.kind !== undefined) throw new Error('Unknown terrain chunk type.');
      const chunk = decodeChunk(encoded);
      if (chunk.heights.length !== 1089 || chunk.soils.length !== 1089 || chunk.cover.length !== 1089 || !chunk.heights.every(n => Number.isFinite(n) && n >= -150 && n <= 450) || !chunk.soils.every(n => n < 16) || !chunk.cover.every(n => n < 4)) throw new Error('Invalid terrain chunk.');
    }
  }
  for (const instance of project.world.instances) {
    if (!getCoreItem(instance.itemId) && !assets.has(instance.itemId)) throw new Error(`Local asset is missing: ${instance.itemId}`);
  }
  const state = createWorldState(structuredClone(project.world), project.terrainChunks);
  for (const [id, metadata] of Object.entries(state.doc.terrain.fieldSets ?? {})) {
    for (const coord of metadata.tiles) {
      const [tx, tz] = coord.split(',').map(Number);
      if (!state.terrain.fieldSets.get(id)?.getTile(tx!, tz!)) throw new Error('Referenced terrain field page is missing.');
    }
  }
}

function fromState(state: WorldState, title: string, play = defaultPlaySettings(), assets: StudioProject['assets'] = []): StudioProject {
  return readStudioProject({ format: 'genvr-studio', version: 1, id: crypto.randomUUID(), title, play,
    world: state.doc, terrainChunks: encodeTerrain(state).map(r => r.data).filter(Boolean), assets });
}

export function createStudioProject(style: Style, kind: WorldSeed['kind'] | 'empty' | 'small', play = defaultPlaySettings(), sizeTier: SizeTier = 'small'): StudioProject {
  // Valleys, islands and mountains need room; an empty place or a small garden can be as small as a room.
  if (kind !== 'empty' && kind !== 'small' && (sizeTier === 'tiny' || sizeTier === 'compact')) sizeTier = 'small';
  if (!supportsWorldStarter(style, kind)) throw new Error(`The ${kind} starter is not available for ${style}. Choose a supported world type.`);
  const seed = crypto.getRandomValues(new Uint32Array(1))[0]! & 0x7fffffff;
  const world = style === 'realistic' && kind !== 'empty' && kind !== 'small' ? { seed, kind, generator: WORLD_GENERATOR } : undefined;
  const baseplate = style !== 'voxel' && kind === 'empty', ground = getGround('baseplate');
  const doc = WorldDocument.parse({ schemaVersion: 1, experienceId: `local-${crypto.randomUUID()}`, version: 0,
    style: baseplate ? { base: style, grass: { on: false, density: 1 }, snowLine: null, autoRock: false } : { base: style },
    sizeTier, access: { mode: 'private' }, environment: { sky: { preset: 'day' }, weather: { preset: 'clear' } },
    terrain: world ? { world, materials: starterGroundMaterials(world.kind) } : baseplate && ground ? { materials: { '0': groundRef(ground) } } : {},
    ...(style === 'voxel' ? { voxels: { seed, generator: kind === 'empty' ? 2 : 1 } } : {}), spawn: { position: [0, 1, 0] },
  });
  const state = createWorldState(doc);
  if (state.voxels) state.doc.spawn.position = [0.5, state.voxels.surfaceHeight(0.5, 0.5) + 1, 0.5];
  if (kind === 'small') for (const command of smallStarterCommands(state, id => {
    const item = getCoreItem(id);
    if (!item) throw new Error(`Missing starter item ${id}`);
    return itemBoundsForStyle(item, style);
  })) applyCommand(state, command);
  else if (world) {
    for (const command of starterWorldCommands(doc, world, (x, z) => state.terrain.heightAt(x, z), id => { const item = getCoreItem(id); return item ? itemFootprint(item, style) : null; })) applyCommand(state, command);
  }
  return fromState(state, 'My place', play);
}

const CompanyWish = z.object({ title: z.string().trim().min(1).max(120), people: z.record(z.string().trim().max(64), z.number().int().min(0).max(10_000)),
  shape: z.enum(BUILDING_SHAPES).optional(), rooms: z.enum(ROOM_STYLES).optional() }).strict();
export type CompanyWish = z.input<typeof CompanyWish>;
/** The place of a company: a building with a desk for everybody, on flat squares. Without a shape it takes the one that fits its size, also when it grows. */
export function createCompany(input: CompanyWish): StudioProject {
  const wish = CompanyWish.parse(input), place = createStudioProject('voxel', 'empty');
  const state = createWorldState(structuredClone(place.world), place.terrainChunks);
  const made = buildingCommands(state.doc, { shape: wish.shape, style: wish.rooms, people: wish.people }, (x, z) => state.voxels!.surfaceHeight(x, z));
  for (const command of made.commands) applyCommand(state, command);
  return readStudioProject({ ...fromState(state, wish.title), kind: 'game', company: { people: wish.people, floors: made.floors } });
}
/** What a host needs to draw the building without opening the Studio: its boxes as numbers, and what is in it. */
export function companyPicture(project: Pick<StudioProject, 'world'>) {
  const building = companyBuilding(project.world), materials = ['', 'glass', 'neon'], round = (n: number) => Math.round(n * 100) / 100;
  if (!building) return null;
  const rows = project.world.instances.filter((i) => i.instanceId.startsWith('building-'));
  return { shape: building.shape, rooms: building.style, floors: building.floors, roomCount: building.rooms.filter(Boolean).length,
    /** x, y, z of the foot, the turn (4), the size (3), the colour, the material (1 glass, 2 light). */
    boxes: rows.map(({ transform: { position, rotation, scale }, params }) => [...position.map(round), ...rotation.map((n) => Math.round(n * 1000) / 1000), ...scale.map(round), parseInt(String(params.color ?? '#ffffff').slice(1), 16), Math.max(0, materials.indexOf(String(params.material ?? '')))]),
    /** Where people sit. */
    seats: rows.filter((i) => i.params.crew === 'desk').map(({ transform: { position, rotation } }) => [...position.map(round), ...rotation.map((n) => Math.round(n * 1000) / 1000)]) };
}

function withRoom(place: StudioProject, size: number): StudioProject {
  const state = createWorldState(structuredClone(place.world), place.terrainChunks);
  // One starts in front of the open side and looks in: a start in the middle would end up on the ceiling.
  const start = place.world.spawn.position;
  applyCommand(state, { type: 'set_spawn', params: { spawn: { ...state.doc.spawn, position: [start[0], start[1], start[2] - size / 2 - 1.5] } } });
  for (const command of whiteRoomCommands(state, size)) applyCommand(state, command);
  return fromState(state, place.title, place.play);
}

export { FILM_LOOKS };
const StyleChoice = z.enum(AVAILABLE_WORLD_STYLES as [Style, ...Style[]]), SizeChoice = z.enum(Object.keys(SIZE_TIERS) as [SizeTier, ...SizeTier[]]);
const FilmWork = { title: z.string().trim().min(1).max(120), film: FilmStart,
  /** Made in a 3D world: a new, empty one … */
  world: z.object({ style: StyleChoice, sizeTier: SizeChoice.default('compact') }).strict().optional(),
  /** … or copies of the maker's own worlds (project ids); the first one opens first. Neither: a film from pictures. */
  worlds: z.array(z.string().uuid()).min(1).max(FILM_WORLD_LIMIT).refine(ids => new Set(ids).size === ids.length, 'Each world only once.').optional() };
/** Everything a new work is made from: New game, New film and New series in a host, and the same choices for agents. */
export const NewWork = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('game'), title: z.string().trim().min(1).max(120), style: StyleChoice,
    starter: z.enum(['small', 'valley', 'island', 'plain', 'mountains', 'empty']).default('empty'), sizeTier: SizeChoice.default('small'), play: PlaySettings.optional(),
    /** A white square room with a ceiling and one window stands in the middle of an empty world, and nothing else; its side in metres. */
    room: z.object({ size: z.number().int().min(WHITE_ROOM.minSize).max(WHITE_ROOM.maxSize) }).strict().optional() }).strict(),
  z.object({ kind: z.literal('film'), ...FilmWork }).strict(),
  z.object({ kind: z.literal('series'), ...FilmWork }).strict(),
]);
export type NewWork = z.input<typeof NewWork>;
/**
 * Makes the project of a new work. A film or series starts in a new empty world, in copies of the maker's worlds
 * (`sources`: the projects named in `worlds`), or as a film from pictures; its film is prepared when it first opens.
 */
export function createWork(input: NewWork, sources: ReadonlyArray<StudioProject> = []): StudioProject {
  const work = NewWork.parse(input);
  if (work.kind !== 'game' && work.film.look && !FILM_LOOKS.some((look) => look.id === work.film.look)) throw new Error('This film look does not exist.');
  if (work.kind === 'game') {
    if (work.room && work.starter !== 'empty') throw new Error('A room starts in an empty world.');
    const place = createStudioProject(work.style, work.starter, work.play, work.sizeTier);
    return readStudioProject({ ...(work.room ? withRoom(place, work.room.size) : place), title: work.title, kind: 'game' });
  }
  const { world, worlds } = work;
  if (world && worlds) throw new Error('Choose a new world or your own worlds, not both.');
  if ((world || worlds) && work.film.look) throw new Error('A film look is for a film from pictures. A film in a 3D world has the look of its world.');
  const start = createStudioProject(world?.style ?? 'blocky', 'empty', undefined, world?.sizeTier);
  if (!worlds) return readStudioProject({ ...start, title: work.title, kind: work.kind, film: work.film, ...(world ? { worlds: { current: FIRST_WORLD, list: [{ id: FIRST_WORLD, title: 'World 1' }] } } : {}) });
  const [first, ...rest] = worlds.map(id => { const found = sources.find(row => row.id === id); if (!found) throw new Error('One of these worlds was not found.'); return found; });
  if (first!.lab) throw new Error('A motion lab is not a world for a film.');
  const film = readStudioProject({ ...start, title: work.title, kind: work.kind, film: work.film, assets: first!.assets, world: { ...first!.world, experienceId: start.world.experienceId },
    terrainChunks: first!.terrainChunks, worlds: { current: FIRST_WORLD, list: [{ id: FIRST_WORLD, title: first!.title }] } });
  return addFilmWorlds(film, rest).project;
}

/** A motion lab is its own project (Q-LAB-1): an empty flat world and the lab part; it never changes a real world. */
/** My motion lab (Mohamed, 2026-10-20: one lab is enough): the lab project with the most work, or null when there is none. */
export function myLabId(projects: ReadonlyArray<{ id: string; lab?: boolean; labWork?: number }>): string | null {
  const labs = projects.filter(p => p.lab).sort((a, b) => (b.labWork ?? 0) - (a.labWork ?? 0));
  return labs[0]?.id ?? null;
}

export function createLabProject(lab: LabProjectData, play = defaultPlaySettings()): StudioProject {
  const project = createStudioProject('blocky', 'empty', play);
  return readStudioProject({ ...project, title: 'Motion lab', lab });
}

export function importStudioProject(text: string): StudioProject {
  if (new TextEncoder().encode(text).length > STUDIO_PROJECT_BYTES) throw new Error('Studio project exceeds 64 MB.');
  const parsed: unknown = JSON.parse(text);
  if (parsed && typeof parsed === 'object' && 'format' in parsed && parsed.format === 'genvr-studio') {
    // A copy from a file is a place like any other: only the host's own one follows its agents.
    const { company: _, ...copy } = parsed as Partial<StudioProject>;
    return readStudioProject(copy);
  }
  const legacy = replayWorldPackage(parsed);
  const project = fromState(legacy.state, legacy.package.title, defaultPlaySettings(), legacy.package.assets);
  // Board M19: a world's made motions come along into the project.
  return legacy.package.madeMoves?.length ? readStudioProject({ ...project, madeMoves: legacy.package.madeMoves }) : project;
}

/** Board M19: the made motions of a Studio project a world package may carry (only shareable ones travel). */
export function worldMadeMoves(project: Pick<StudioProject, 'madeMoves'>): NonNullable<StudioProject['madeMoves']> {
  return (project.madeMoves ?? []).filter(m => m.rights.shareable);
}

export interface StudioStorage { list(): Promise<Array<{ id: string; title: string; /** A game, film or series, and the look of its world, for the lists that show them. */ kind?: WorkKind; style?: string; /** A motion lab project (MOTION-LAB), and how much work it holds (runs + versions + made motions). */ lab?: boolean; labWork?: number }>>; read(id: string): Promise<StudioProject>; write(project: StudioProject): Promise<void>; }

/** One transaction per project; a failed save leaves the previous complete record intact. */
export function browserStudioStorage(): StudioStorage {
  const transact = async <T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('genvr-local-studio', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('projects', { keyPath: 'id' });
      request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
    });
    try { return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('projects', mode), request = action(tx.objectStore('projects'));
      tx.oncomplete = () => resolve(request.result); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error ?? new Error('Save cancelled.'));
    }); } finally { db.close(); }
  };
  return {
    list: async () => (await transact('readonly', store => store.getAll())).map((p: StudioProject) => ({ id: p.id, title: p.title, style: p.world.style.base, ...(p.kind ? { kind: p.kind } : {}), ...(p.lab ? { lab: true, labWork: p.lab.runs.length + p.lab.versions.length + p.lab.motions.length } : {}) })),
    read: async id => readStudioProject(await transact('readonly', store => store.get(id))),
    write: async project => { const checked = readStudioProject(project, { otherWorldsChecked: true }); await transact('readwrite', store => store.put(checked)); },
  };
}
