import { useEffect, useSyncExternalStore } from 'react';
import { recipeLook, type AvatarLook, type CharacterRecipe } from '@genvr/contracts';

/** A character of the library that can stand in a world: its own card in Items and in the Avatar tab. */
export interface LibraryPerson { id: string; name: string; /** What a film saves; absent until it was used in a world once. */ body?: string; picture?: string; /** The set it was downloaded with. */ set?: { id: string; name: string } }
/** Where the people and animals of a film come from. The Studio that holds the character library gives it. */
export interface FilmCastHost {
  people(): Promise<LibraryPerson[]>;
  /** The body to save in the film for a card; a file that was never used in a world is prepared first. */
  body(id: string): Promise<string>;
  /** Characters came or went. */
  subscribe?(listener: () => void): () => void;
  /** Opens the library window for one character; the body to use, or null when it was closed. */
  choose?(name: string, current?: string): Promise<string | null>;
  /** Loads the body, so it can be drawn. */
  load(body: string): Promise<void>;
  /** The host's Store, where more characters are. */
  store?(): void;
}
let host: FilmCastHost | null = null;
const listeners = new Set<() => void>();
export const filmCast = {
  get: () => host,
  set: (next: FilmCastHost | null) => { host = next; listeners.forEach((l) => l()); },
  subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
};
export const useFilmCast = () => useSyncExternalStore(filmCast.subscribe, filmCast.get, () => null);

const BIRD = /\b(birds?|crows?|ravens?|owls?|sparrows?|eagles?|ducks?|chickens?|hens?|doves?|pigeons?|parrots?|penguins?|gulls?|swans?)\b/i;
const SEA = /\b(fish(es)?|sharks?|dolphins?|whales?|turtles?|crabs?|octopus|seals?|jellyfish)\b/i;
const LAND = /\b(animals?|fox(es)?|cats?|kittens?|dogs?|pupp(y|ies)|wol(f|ves)|bears?|horses?|cows?|sheep|goats?|pigs?|rabbits?|bunn(y|ies)|mouse|mice|lions?|tigers?|deer|monkeys?|elephants?|frogs?|camels?|donkeys?)\b/i;
export type AnimalKind = 'birds' | 'land' | 'sea';
/** The animals among our own sets, which have names of their own. */
const IN_SETS: Record<string, Record<string, AnimalKind>> = { midnight: { corvus: 'birds', noct: 'birds', nyx: 'land' } };
/** Which animal a character is; null for people. Outside our sets its name tells. */
export function animalKind(person: { name: string; set?: { id: string } }): AnimalKind | null {
  const name = person.name.replace(/_/g, ' ').trim();
  if (person.set) return IN_SETS[person.set.id]?.[name.toLowerCase()] ?? null;
  return BIRD.test(name) ? 'birds' : SEA.test(name) ? 'sea' : LAND.test(name) ? 'land' : null;
}

// One reading for everything that shows the people of the film; it stays fresh while somebody looks.
interface Reading { from: FilmCastHost; rows: LibraryPerson[] | null; stop: (() => void) | undefined }
let shared: Reading | null = null;
const readers = new Set<() => void>();
const watchPeople = (changed: () => void) => {
  readers.add(changed);
  return () => { readers.delete(changed); if (!readers.size) { shared?.stop?.(); shared = null; } };
};
function sharePeople(from: FilmCastHost | null) {
  if (shared?.from === from || (!shared && !from)) return;
  shared?.stop?.(); shared = null;
  if (from) {
    const mine: Reading = { from, rows: null, stop: undefined }; shared = mine;
    const keep = (rows: LibraryPerson[]) => { if (shared !== mine) return; mine.rows = rows; readers.forEach((l) => l()); };
    const read = () => void from.people().then(keep, () => keep(mine.rows ?? []));
    read(); mine.stop = from.subscribe?.(read);
  }
  readers.forEach((l) => l());
}
/** The library's characters while a film is open; `null` until they are read. */
export function useFilmPeople(): LibraryPerson[] | null {
  const from = useFilmCast(), rows = useSyncExternalStore(watchPeople, () => shared?.rows ?? null, () => null);
  useEffect(() => sharePeople(from), [from]);
  return from ? rows : null;
}

/** The look of a body with a recipe's colours and shape, ready to draw. */
export const lookOf = (recipe: CharacterRecipe): AvatarLook => recipeLook(recipe);

/** Opens Items › People or Items › Animals; the Studio's frame says how. */
export type PeopleKind = 'people' | 'animals';
let opener: ((kind: PeopleKind) => void) | null = null, wanted: PeopleKind | null = null;
const wanting = new Set<(kind: PeopleKind) => void>();
export const peopleItems = {
  register: (open: (kind: PeopleKind) => void) => { opener = open; return () => { if (opener === open) opener = null; }; },
  open: (kind: PeopleKind) => { wanted = kind; wanting.forEach((l) => l(kind)); opener?.(kind); },
  /** The library panel asks once when it opens, and listens while it is open. */
  take: () => { const kind = wanted; wanted = null; return kind; },
  listen: (l: (kind: PeopleKind) => void) => { wanting.add(l); return () => { wanting.delete(l); }; },
};

/** The group chosen in the Avatar tab, in Items or in the world; its card and its ring show. */
let chosen: string | null = null;
const choosers = new Set<() => void>();
export const groupSelection = {
  get: () => chosen,
  set: (id: string | null) => { if (id === chosen) return; chosen = id; choosers.forEach((l) => l()); },
  subscribe: (l: () => void) => { choosers.add(l); return () => { choosers.delete(l); }; },
};
export const useGroupSelection = () => useSyncExternalStore(groupSelection.subscribe, groupSelection.get, () => null);
