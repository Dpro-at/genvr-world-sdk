'use client';

import {
  CHARACTER_RECIPE_VERSION,
  DEFAULT_CHARACTER_RECIPE,
  parseCharacterRecipe,
  readCharacterRecipe,
  type CharacterRecipe,
} from '@genvr/contracts';
import type {
  CharacterShading,
  CharacterStage,
  CharacterStageInfo,
  CharacterViewMode,
} from '@genvr/runtime/character';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { api } from '../../../lib/api';
import { useStudioHost } from '../../../lib/studio-host';

/** A recipe kept in this browser (phase 1; the account and look items come in phase 2). */
export interface SavedRecipe {
  id: string;
  savedAt: number;
  recipe: CharacterRecipe;
  /** Board A25: the picture taken on Save, and how many versions the folder keeps (folder libraries). */
  cover?: string;
  versions?: number;
}

/** One saved state of a character (board A25b Versions). */
export interface CharacterVersion {
  version: string;
  savedAt: number;
  kind: 'saved' | 'autosave';
  current: boolean;
}

/** Changes to a saved character are kept this long after the last edit before an automatic version is written. */
const AUTOSAVE_MS = 4000;

const DRAFT_KEY = 'genvr-character-draft-v1';
const SAVED_KEY = 'genvr-character-recipes-v1';
const MAX_SAVED = 24;

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private windows and full storage: the editor still works, it just does not remember.
  }
}

/** The character editor's shared state: the stage view, the dock panels and the simple layout all use it. */
export interface CharacterEditor {
  recipe: CharacterRecipe;
  change: (update: (current: CharacterRecipe) => CharacterRecipe) => void;
  load: (recipe: CharacterRecipe) => void;
  view: CharacterViewMode;
  setView: (view: CharacterViewMode) => void;
  shading: CharacterShading;
  setShading: (shading: CharacterShading) => void;
  grid: boolean;
  setGrid: (on: boolean) => void;
  handsUp: boolean;
  setHandsUp: (on: boolean) => void;
  clip: string;
  play: (clip: string) => void;
  info: CharacterStageInfo | null;
  setInfo: (info: CharacterStageInfo | null) => void;
  /** The live stage (null until the 3D view is up). */
  stage: RefObject<CharacterStage | null>;
  saved: SavedRecipe[];
  /** Saves the character: in this browser, or in the host's avatar library when it has one (a new version each time). */
  save: () => Promise<{ name: string; created: boolean } | null>;
  remove: (id: string) => void;
  /** Where Save keeps characters: a host library's line (AV19), or null for this browser. */
  savedIn: string | null;
  /** Undo of the last Save into a host library; false when there is nothing to undo. */
  undoSave: () => Promise<boolean>;
  /** Board A25b: the characters folder (null without a folder library; `folder` null until the owner chooses one). */
  folder: { folder: string | null; suggested: string } | null;
  /** True while the first-save question (where characters live) is open. */
  folderQuestion: boolean;
  /** The owner's answer to the first-save question; the waiting Save then runs. Cancel with null. */
  chooseFolder: (folder: string | null) => Promise<void>;
  /** When the last automatic version was written (folder libraries), for "Saved automatically". */
  autosavedAt: number | null;
  /** Board A25b: every saved state of a character, newest first (empty without a folder library). */
  versions: (id: string) => Promise<CharacterVersion[]>;
  /** Opens one version on the stage; as a copy it gets a new name and saves as a new character. */
  openVersion: (id: string, version: string, asCopy: boolean) => Promise<void>;
  /** Reads a recipe file; returns an error message, or null when it was loaded. */
  importText: (text: string) => string | null;
  exportJson: () => string;
  /** The creator's own uploaded bodies (signed in), shown after Genvr's bodies. */
  myBodies: Array<{ id: `user.${string}`; name: string }>;
  /** Character edits step back and forward (AV-UNDO): a slider drag is one step. */
  undo: () => boolean;
  redo: () => boolean;
}

/** Changes closer together than this (a slider drag, typing a name) are one undo step. */
const STEP_GAP_MS = 700;
const MAX_STEPS = 100;

export function useCharacterEditor(): CharacterEditor {
  const [recipe, setRecipe] = useState<CharacterRecipe>(DEFAULT_CHARACTER_RECIPE);
  const [view, setView] = useState<CharacterViewMode>('normal');
  const [shading, setShading] = useState<CharacterShading>('smooth');
  const [grid, setGrid] = useState(true);
  const [handsUp, setHandsUp] = useState(true);
  const [clip, setClip] = useState('Idle');
  const [info, setInfo] = useState<CharacterStageInfo | null>(null);
  const [saved, setSaved] = useState<SavedRecipe[]>([]);
  const [myBodies, setMyBodies] = useState<CharacterEditor['myBodies']>([]);
  const stage = useRef<CharacterStage | null>(null);
  const library = useStudioHost().characterLibrary ?? null;
  const lastSaved = useRef<string | null>(null);

  // AV19: with a host library (Girru), the saved list is the library's characters made here.
  const reloadLibrary = useCallback(async () => {
    if (!library) return;
    const rows = await library.list();
    setSaved(rows.map((row) => ({ id: row.avatar, savedAt: row.savedAt, recipe: readCharacterRecipe(row.recipe), ...(row.cover ? { cover: row.cover } : {}), ...(row.versions !== undefined ? { versions: row.versions } : {}) })).slice(0, MAX_SAVED));
  }, [library]);
  const [folder, setFolder] = useState<CharacterEditor['folder']>(null);
  const [folderQuestion, setFolderQuestion] = useState(false);
  const [autosavedAt, setAutosavedAt] = useState<number | null>(null);
  const waitingSave = useRef<((saved: boolean) => void) | null>(null);
  useEffect(() => {
    if (!library?.folder) { setFolder(null); return; }
    library.folder.state().then(setFolder).catch(() => setFolder(null));
  }, [library]);

  // The draft and the saved list from this browser (or the host library).
  useEffect(() => {
    setRecipe(readCharacterRecipe(readStorage<unknown>(DRAFT_KEY, null)));
    if (library) { reloadLibrary().catch(() => {}); return; }
    const list = readStorage<unknown>(SAVED_KEY, []);
    setSaved(
      (Array.isArray(list) ? list : [])
        .filter(
          (entry): entry is SavedRecipe => typeof entry === 'object' && entry !== null && 'recipe' in entry,
        )
        .map((entry) => ({
          id: String(entry.id),
          savedAt: Number(entry.savedAt) || 0,
          recipe: readCharacterRecipe(entry.recipe),
        }))
        .slice(0, MAX_SAVED),
    );
  }, [library, reloadLibrary]);

  // Uploaded bodies the signed-in creator may use (failures leave Genvr's bodies only).
  useEffect(() => {
    let cancelled = false;
    api
      .GET('/v1/me/bodies')
      .then(({ data }) => {
        if (cancelled || !data) return;
        setMyBodies(
          data.bodies
            .filter(
              (body) =>
                body.status !== 'rejected' && body.status !== 'removed' && body.id.startsWith('user.'),
            )
            .map((body) => ({ id: body.id as `user.${string}`, name: body.name })),
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const latest = useRef(recipe);
  latest.current = recipe;
  const past = useRef<CharacterRecipe[]>([]);
  const future = useRef<CharacterRecipe[]>([]);
  const lastStep = useRef(0);
  const change = useCallback((update: (current: CharacterRecipe) => CharacterRecipe) => {
    setRecipe((current) => {
      const next = readCharacterRecipe(update(current));
      if (JSON.stringify(next) === JSON.stringify(current)) return current;
      const now = Date.now();
      if (now - lastStep.current > STEP_GAP_MS) {
        past.current = [...past.current, current].slice(-MAX_STEPS);
        future.current = [];
      }
      lastStep.current = now;
      writeStorage(DRAFT_KEY, next);
      return next;
    });
  }, []);
  const step = useCallback((from: RefObject<CharacterRecipe[]>, to: RefObject<CharacterRecipe[]>) => {
    const target = from.current.at(-1);
    if (!target) return false;
    from.current = from.current.slice(0, -1);
    // Read outside the state updater, which React may run twice.
    to.current = [...to.current, latest.current].slice(-MAX_STEPS);
    writeStorage(DRAFT_KEY, target);
    setRecipe(target);
    lastStep.current = 0;
    return true;
  }, []);
  const undo = useCallback(() => step(past, future), [step]);
  const redo = useCallback(() => step(future, past), [step]);
  const load = useCallback((next: CharacterRecipe) => change(() => next), [change]);

  const play = useCallback((name: string) => {
    setClip(name);
    stage.current?.play(name);
  }, []);

  const save = useCallback(async (): Promise<{ name: string; created: boolean } | null> => {
    // Board A25b: the first Save asks where characters live (once); Save continues after the answer.
    if (library?.folder && !folder?.folder) {
      setFolderQuestion(true);
      const answered = await new Promise<boolean>((resolve) => { waitingSave.current = resolve; });
      if (!answered) return null;
    }
    if (library) {
      const same = saved.find((entry) => entry.recipe.name === recipe.name);
      let cover: string | undefined;
      try {
        const picture = await stage.current?.capturePreview({ width: 256, height: 256, framing: 'full' });
        if (picture && /^data:image\/(webp|png);base64,/.test(picture) && picture.length < 270_000) cover = picture;
      } catch { /* the character is saved without a picture */ }
      const result = await library.save({ ...(same ? { avatar: same.id } : {}), name: recipe.name, recipe, ...(cover ? { cover } : {}), ...(library.folder ? { kind: 'saved' as const } : {}) });
      lastSaved.current = result.avatar;
      await reloadLibrary().catch(() => {});
      return { name: recipe.name, created: result.created };
    }
    setSaved((list) => {
      const same = list.find((entry) => entry.recipe.name === recipe.name);
      const entry: SavedRecipe = {
        id: same?.id ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        savedAt: Date.now(),
        recipe,
      };
      const next = [entry, ...list.filter((one) => one.id !== entry.id)].slice(0, MAX_SAVED);
      writeStorage(SAVED_KEY, next);
      return next;
    });
    return { name: recipe.name, created: !saved.some((entry) => entry.recipe.name === recipe.name) };
  }, [recipe, library, saved, reloadLibrary, folder]);

  const chooseFolder = useCallback(async (path: string | null) => {
    const resolve = waitingSave.current;
    waitingSave.current = null;
    if (path === null || !library?.folder) { setFolderQuestion(false); resolve?.(false); return; }
    const chosen = await library.folder.choose(path);
    setFolder((current) => ({ suggested: current?.suggested ?? chosen.folder, folder: chosen.folder }));
    setFolderQuestion(false);
    await reloadLibrary().catch(() => {});
    resolve?.(true);
  }, [library, reloadLibrary]);

  // Board A25: a character already saved in the folder keeps every change as an automatic version.
  useEffect(() => {
    if (!library?.folder || !folder?.folder) return;
    const same = saved.find((entry) => entry.recipe.name === recipe.name);
    if (!same || JSON.stringify(same.recipe) === JSON.stringify(recipe)) return;
    const timer = window.setTimeout(() => {
      library.save({ avatar: same.id, name: recipe.name, recipe, kind: 'autosave' })
        .then(() => { setAutosavedAt(Date.now()); return reloadLibrary(); })
        .catch(() => { /* the next Save or change tries again */ });
    }, AUTOSAVE_MS);
    return () => window.clearTimeout(timer);
  }, [recipe, saved, library, folder, reloadLibrary]);

  const versions = useCallback(async (id: string) => (library?.versions ? library.versions(id) : []), [library]);

  const undoSave = useCallback(async () => {
    const avatar = lastSaved.current;
    if (!library || !avatar) return false;
    lastSaved.current = null;
    await library.undo(avatar);
    await reloadLibrary().catch(() => {});
    return true;
  }, [library, reloadLibrary]);

  const remove = useCallback((id: string) => {
    setSaved((list) => {
      const next = list.filter((entry) => entry.id !== id);
      writeStorage(SAVED_KEY, next);
      return next;
    });
  }, []);

  const importText = useCallback(
    (text: string) => {
      const result = parseCharacterRecipe(text);
      if (!result.ok) return result.error;
      load(result.recipe);
      return null;
    },
    [load],
  );

  const openVersion = useCallback(async (id: string, version: string, asCopy: boolean) => {
    if (!library?.version) throw new Error('Versions need the characters folder.');
    const row = await library.version(id, version);
    const opened = readCharacterRecipe(row.recipe);
    if (!asCopy) { load(opened); return; }
    const names = new Set(saved.map((entry) => entry.recipe.name));
    let name = `${opened.name} copy`.slice(0, 60);
    for (let n = 2; names.has(name); n += 1) name = `${opened.name} copy ${n}`.slice(0, 60);
    load({ ...opened, name });
  }, [library, load, saved]);

  const exportJson = useCallback(
    () => JSON.stringify({ ...recipe, version: CHARACTER_RECIPE_VERSION }, null, 2),
    [recipe],
  );

  return {
    recipe,
    change,
    load,
    view,
    setView,
    shading,
    setShading,
    grid,
    setGrid,
    handsUp,
    setHandsUp,
    clip,
    play,
    info,
    setInfo,
    stage,
    saved,
    save,
    remove,
    savedIn: library?.source ?? null,
    undoSave,
    folder,
    folderQuestion,
    chooseFolder,
    autosavedAt,
    versions,
    openVersion,
    importText,
    exportJson,
    undo,
    redo,
    myBodies,
  };
}
