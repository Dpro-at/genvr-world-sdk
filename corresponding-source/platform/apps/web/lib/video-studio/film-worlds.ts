import { useSyncExternalStore } from 'react';
import type { StyleId } from '../styles';
import type { SizeTier } from '@genvr/contracts';

/** A world of the open film, as the menus show it. */
export interface FilmWorld { id: string; title: string; style: StyleId; current: boolean }
export interface MyWorld { id: string; title: string; style?: StyleId }
/** What to do in the world once it is open: film a scene, or film a shot again. */
export interface AfterWorld { scene?: string; again?: string }
/** The worlds of the open film. The Studio that holds the project gives them; a game or the website has none. */
export interface FilmWorldsHost {
  list: FilmWorld[]; limit: number;
  /** Saves everything, then opens the other world; the film, its cast and its shots stay. */
  open(id: string, then?: AfterWorld): Promise<void>;
  /** Adds a new, empty world; gives its id. */
  create(input: { title: string; style: StyleId; sizeTier: SizeTier }): Promise<string>;
  /** The owner's own worlds that can be copied into the film, and the copying. */
  mine(): Promise<MyWorld[]>;
  addMine(ids: string[]): Promise<string[]>;
  rename(id: string, title: string): void;
  remove(id: string): void;
}
let host: FilmWorldsHost | null = null;
const listeners = new Set<() => void>();
export const filmWorlds = {
  get: () => host,
  set: (next: FilmWorldsHost | null) => { host = next; listeners.forEach((l) => l()); },
  subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
  current: () => host?.list.find((w) => w.current) ?? null,
  /** The world a scene was given, or null when it has none yet (it is filmed in the open one). */
  of: (scene: { world?: string }) => host?.list.find((w) => w.id === scene.world) ?? null,
};
export const useFilmWorlds = () => useSyncExternalStore(filmWorlds.subscribe, filmWorlds.get, () => null);

/** Opens the scene's own world when another one is open. True: the Studio goes there first and `then` follows. */
export function goToSceneWorld(scene: { world?: string } | undefined, then: AfterWorld, say: (text: string) => void): boolean {
  const world = scene && filmWorlds.of(scene);
  if (!world || world.current) return false;
  say(`Opening ${world.title}…`);
  void host!.open(world.id, then).catch((e) => say(e instanceof Error ? e.message : 'The world could not be opened.'));
  return true;
}
