'use client';

import {
  CHARACTER_RECIPE_VERSION,
  DEFAULT_CHARACTER_RECIPE,
  parseCharacterRecipe,
  readCharacterRecipe,
  type BodyBuild,
  type BodySize,
  type CharacterRecipe,
} from '@genvr/contracts';
import { buildShape, fitShape, resetSize } from './body-fit';
import type {
  CharacterShading,
  CharacterStage,
  CharacterStageInfo,
  ExportCount,
  ExportOptions,
  CharacterViewMode,
} from '@genvr/runtime/character';
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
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

/** Board A25b Cover picture: framing, background and pose of the picture. */
/** Board A25b Take pictures: the fixed cameras round the character, in degrees (90 = its left side). */
export const VIEW_TURN = { front: 0, 'three-quarter': 45, side: 90, back: 180 } as const;
export type CharacterView = keyof typeof VIEW_TURN;
export const CHARACTER_VIEWS = Object.keys(VIEW_TURN) as CharacterView[];

export interface CoverOptions {
  framing: 'full' | 'bust' | 'face';
  background: 'studio' | 'clear';
  pose: 'current' | 'relaxed';
}

/** A name not used by any saved character: "Nilo copy", "Nilo copy 2", … */
function freeName(base: string, saved: SavedRecipe[], suffix = ' copy'): string {
  const names = new Set(saved.map((entry) => entry.recipe.name));
  let name = `${base}${suffix}`.slice(0, 60);
  for (let n = 2; names.has(name); n += 1) name = `${base}${suffix} ${n}`.slice(0, 60);
  return name;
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
  /** Saves the character: in this browser, or in the host's avatar library when it has one (a new version each time).
   * With `as`, Save as…: the character gets that name and saves as a new character. */
  save: (as?: string) => Promise<{ name: string; created: boolean } | null>;
  /** Board A25b Cover picture: a new picture of the open, saved character (no new version). */
  takeCover: (options: CoverOptions) => Promise<void>;
  /** Board A25b Take pictures: the views (front, side, back…) at the cover's camera, kept in the character's folder. */
  takeViews: (options: CoverOptions & { views: readonly CharacterView[] }) => Promise<string[]>;
  /** Board A25 Export character: one GLB kept in the character's own folder on this computer. */
  exportModel: (options: ExportOptions) => Promise<{ file: string; bytes: number; count: ExportCount }>;
  /** Board A25 project ZIP: recipe, cover, views and models of the character in one file in its folder. */
  packProject: () => Promise<{ file: string; bytes: number; files: string[] }>;
  /** True when the body is a model imported on this computer (its files never leave it). */
  importedBody: boolean;
  /** Board A25 Show in folder: the character's folder (or the whole folder) in Finder / Explorer; null when not possible. */
  reveal: ((id?: string) => Promise<void>) | null;
  /** Board A30 right-click: Forget keeps the files (returns what Undo needs); Rename keeps the versions. */
  forget: (id: string) => Promise<string | null>;
  restore: (kept: string) => Promise<void>;
  rename: (id: string, name: string) => Promise<void>;
  /** Board A25b Versions: shows a version on the stage without changing anything; endPreview opens it, a copy, or goes back. */
  previewVersion: (id: string, version: string) => Promise<void>;
  endPreview: (keep: 'open' | 'copy' | null) => void;
  previewing: boolean;
  /** Board A30 New: a fresh character with a free name. */
  newCharacter: () => void;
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
  /** Board A31: sizes of the character now (metres; empty while it loads). */
  sizes: Partial<Record<BodySize, number>>;
  /** Board A31: one size to a value in metres; pinned sizes are held. Returns the sizes that hit their limit. */
  setSize: (size: BodySize, metres: number) => BodySize[];
  /** Board A31: keep a size fixed while others change (its value now), or let it go. */
  pinSize: (size: BodySize, on: boolean) => void;
  clearPins: () => void;
  /** Board A31: a size back to the body as made. */
  resetSize: (size: BodySize) => void;
  /** Board A31 ready builds (Slim, Average, Muscular, Heavy); pinned sizes are held. */
  applyBuild: (build: BodyBuild) => void;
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

  /** The stage picture for My characters; "studio" paints a soft backdrop behind the character. */
  const picture = useCallback(async (framing: CoverOptions['framing'], background: CoverOptions['background'], size = 256, turn = 0, limit = 270_000) => {
    const raw = await stage.current?.capturePreview({ width: size, height: size, framing, ...(turn ? { turn } : {}) });
    if (!raw) return undefined;
    let out = raw;
    if (background === 'studio') {
      const image = new Image();
      image.src = raw;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = size; canvas.height = size;
      const paint = canvas.getContext('2d');
      if (paint) {
        const k = size / 256;
        const backdrop = paint.createRadialGradient(128 * k, 110 * k, 20 * k, 128 * k, 128 * k, 190 * k);
        backdrop.addColorStop(0, '#4a4e57'); backdrop.addColorStop(1, '#1c1e23');
        paint.fillStyle = backdrop; paint.fillRect(0, 0, size, size); paint.drawImage(image, 0, 0, size, size);
        out = canvas.toDataURL('image/png');
      }
    }
    return /^data:image\/(webp|png);base64,/.test(out) && out.length < limit ? out : undefined;
  }, []);

  const save = useCallback(async (as?: string): Promise<{ name: string; created: boolean } | null> => {
    const newName = as?.trim().slice(0, 60);
    if (as !== undefined && !newName) throw new Error('A character needs a name.');
    if (newName && saved.some((entry) => entry.recipe.name === newName)) throw new Error(`"${newName}" is already one of your characters. Choose another name.`);
    const current = newName ? { ...recipe, name: newName } : recipe;
    if (newName) change((r) => ({ ...r, name: newName }));
    // Board A25b: the first Save asks where characters live (once); Save continues after the answer.
    if (library?.folder && !folder?.folder) {
      setFolderQuestion(true);
      const answered = await new Promise<boolean>((resolve) => { waitingSave.current = resolve; });
      if (!answered) return null;
    }
    if (library) {
      const same = saved.find((entry) => entry.recipe.name === current.name);
      // A character that has a picture keeps it (a new one comes from Take cover picture); a new one gets one now.
      let cover: string | undefined;
      if (!same?.cover) {
        try { cover = await picture('full', 'clear'); } catch { /* the character is saved without a picture */ }
      }
      const result = await library.save({ ...(same ? { avatar: same.id } : {}), name: current.name, recipe: current, ...(cover ? { cover } : {}), ...(library.folder ? { kind: 'saved' as const } : {}) });
      lastSaved.current = result.avatar;
      await reloadLibrary().catch(() => {});
      return { name: current.name, created: result.created };
    }
    setSaved((list) => {
      const same = list.find((entry) => entry.recipe.name === current.name);
      const entry: SavedRecipe = {
        id: same?.id ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        savedAt: Date.now(),
        recipe: current,
      };
      const next = [entry, ...list.filter((one) => one.id !== entry.id)].slice(0, MAX_SAVED);
      writeStorage(SAVED_KEY, next);
      return next;
    });
    return { name: current.name, created: !saved.some((entry) => entry.recipe.name === current.name) };
  }, [recipe, library, saved, reloadLibrary, folder, picture, change]);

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
  const [previewing, setPreviewing] = useState(false);
  useEffect(() => {
    if (!library?.folder || !folder?.folder || previewing) return;
    const same = saved.find((entry) => entry.recipe.name === recipe.name);
    if (!same || JSON.stringify(same.recipe) === JSON.stringify(recipe)) return;
    const timer = window.setTimeout(() => {
      library.save({ avatar: same.id, name: recipe.name, recipe, kind: 'autosave' })
        .then(() => { setAutosavedAt(Date.now()); return reloadLibrary(); })
        .catch(() => { /* the next Save or change tries again */ });
    }, AUTOSAVE_MS);
    return () => window.clearTimeout(timer);
  }, [recipe, saved, library, folder, reloadLibrary, previewing]);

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
    load({ ...opened, name: freeName(opened.name, saved) });
  }, [library, load, saved]);

  const previewBase = useRef<CharacterRecipe | null>(null);
  const previewVersion = useCallback(async (id: string, version: string) => {
    if (!library?.version) throw new Error('Versions need the characters folder.');
    const row = await library.version(id, version);
    if (!previewBase.current) previewBase.current = latest.current;
    setPreviewing(true);
    setRecipe(readCharacterRecipe(row.recipe));
  }, [library]);
  const endPreview = useCallback((keep: 'open' | 'copy' | null) => {
    const base = previewBase.current, shown = latest.current;
    previewBase.current = null;
    setPreviewing(false);
    if (!base) return;
    // Back to what was open; opening is then one normal change, so Undo returns to it.
    setRecipe(base);
    if (keep) change(() => (keep === 'copy' ? { ...shown, name: freeName(shown.name, saved) } : shown));
  }, [change, saved]);

  const takeCover = useCallback(async ({ framing, background, pose }: CoverOptions) => {
    const same = saved.find((entry) => entry.recipe.name === recipe.name);
    if (!same) throw new Error('Save the character first; the picture belongs to a saved character.');
    if (!library?.cover) throw new Error('Cover pictures need the characters folder.');
    // Relaxed: the character stands in its idle move for the picture, then the move that was playing comes back.
    const was = clip, relax = pose === 'relaxed' && was !== 'Idle';
    if (relax) { stage.current?.play('Idle'); await new Promise((done) => window.setTimeout(done, 600)); }
    try {
      const cover = await picture(framing, background);
      if (!cover) throw new Error('The picture could not be taken. Try again when the character is on the stage.');
      await library.cover(same.id, cover);
    } finally {
      if (relax) stage.current?.play(was);
    }
    await reloadLibrary().catch(() => {});
  }, [saved, recipe, library, clip, picture, reloadLibrary]);

  /** The open character as saved in the folder; files made from it go into its folder. */
  const savedHere = useCallback((what: string) => {
    const same = saved.find((entry) => entry.recipe.name === recipe.name);
    if (!same) throw new Error(`Save the character first; ${what} belong to a saved character.`);
    return same;
  }, [saved, recipe.name]);

  const takeViews = useCallback(async ({ framing, background, pose, views }: CoverOptions & { views: readonly CharacterView[] }) => {
    const same = savedHere('views');
    if (!library?.keep) throw new Error('Views need the characters folder.');
    const was = clip, relax = pose === 'relaxed' && was !== 'Idle';
    if (relax) { stage.current?.play('Idle'); await new Promise((done) => window.setTimeout(done, 600)); }
    const files: string[] = [];
    try {
      for (const view of views) {
        const shot = await picture(framing, background, 512, VIEW_TURN[view], 3_000_000);
        if (!shot || !shot.startsWith('data:image/png')) throw new Error(`The ${view} picture could not be taken.`);
        files.push((await library.keep(same.id, 'view', `${view}-${framing}`, shot)).file);
      }
    } finally {
      if (relax) stage.current?.play(was);
    }
    return files;
  }, [savedHere, library, clip, picture]);

  const exportModel = useCallback(async (options: ExportOptions) => {
    const same = savedHere('exports');
    if (!library?.keep) throw new Error('Export needs the characters folder.');
    const now = stage.current;
    if (!now) throw new Error('The character is not on the stage yet.');
    const made = await now.exportModel(options);
    const bytes = new Uint8Array(made.glb);
    let text = '';
    for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    // One Studio message carries 16 MB: the model goes in parts of 8 MB of text.
    const data = btoa(text), size = 8 * 1024 * 1024, parts = Math.max(1, Math.ceil(data.length / size));
    const name = `${same.id.replace(/-[0-9a-f]{6}$/, '')}-${options.detail}`.slice(0, 60);
    let kept: { file: string; bytes: number } | null = null;
    for (let part = 0; part < parts; part++) kept = await library.keep(same.id, 'model', name, data.slice(part * size, (part + 1) * size), { part, parts });
    return { ...kept!, count: made.count };
  }, [savedHere, library]);

  const packProject = useCallback(async () => {
    const same = savedHere('projects');
    if (!library?.pack) throw new Error('The project ZIP needs the characters folder.');
    return library.pack(same.id);
  }, [savedHere, library]);

  const reveal = useMemo(() => (library?.reveal ? async (id?: string) => { await library.reveal!(id); } : null), [library]);

  const forget = useCallback(async (id: string) => {
    if (library?.forget) { const { kept } = await library.forget(id); await reloadLibrary().catch(() => {}); return kept; }
    if (!library) { remove(id); return null; }
    throw new Error('This library cannot forget characters.');
  }, [library, reloadLibrary, remove]);
  const restore = useCallback(async (kept: string) => {
    if (!library?.restore) return;
    await library.restore(kept);
    await reloadLibrary().catch(() => {});
  }, [library, reloadLibrary]);

  const rename = useCallback(async (id: string, name: string) => {
    const clean = name.trim().slice(0, 60);
    const entry = saved.find((one) => one.id === id);
    if (!entry || !clean || clean === entry.recipe.name) return;
    if (saved.some((one) => one.recipe.name === clean)) throw new Error(`"${clean}" is already one of your characters.`);
    const renamed = { ...entry.recipe, name: clean };
    if (library) {
      await library.save({ avatar: id, name: clean, recipe: renamed, ...(library.folder ? { kind: 'saved' as const } : {}) });
      await reloadLibrary().catch(() => {});
    } else {
      setSaved((list) => { const next = list.map((one) => (one.id === id ? { ...one, recipe: renamed } : one)); writeStorage(SAVED_KEY, next); return next; });
    }
    if (latest.current.name === entry.recipe.name) change((r) => ({ ...r, name: clean }));
  }, [saved, library, reloadLibrary, change]);

  const newCharacter = useCallback(() => {
    load({ ...DEFAULT_CHARACTER_RECIPE, name: freeName('New character', saved, '') });
  }, [load, saved]);

  // Board A31: sizes. The stage measures a shape without drawing it, so a typed size and the pins are fitted first.
  const measureShape = useCallback(
    (shape: CharacterRecipe['shape']) => stage.current?.measureShape(shape) ?? {},
    [],
  );
  const setSize = useCallback(
    (size: BodySize, metres: number) => {
      const current = latest.current.shape;
      const pins = { ...current.pins };
      if (pins[size] !== undefined) pins[size] = metres;
      const fitted = fitShape(current, { ...pins, [size]: metres }, measureShape);
      change((r) => ({ ...r, shape: { ...fitted.shape, pins } }));
      return fitted.stopped;
    },
    [change, measureShape],
  );
  const pinSize = useCallback(
    (size: BodySize, on: boolean) => {
      const metres = info?.sizes[size];
      change((r) => {
        const pins = { ...r.shape.pins };
        if (on && metres) pins[size] = Math.round(metres * 10000) / 10000;
        else delete pins[size];
        return { ...r, shape: { ...r.shape, pins } };
      });
    },
    [change, info],
  );
  const clearPins = useCallback(() => change((r) => ({ ...r, shape: { ...r.shape, pins: {} } })), [change]);
  const resetOne = useCallback(
    (size: BodySize) => {
      const reset = resetSize(latest.current.shape, size);
      change((r) => ({ ...r, shape: { ...fitShape(reset, reset.pins, measureShape).shape, pins: reset.pins } }));
    },
    [change, measureShape],
  );
  const applyBuild = useCallback(
    (build: BodyBuild) => {
      const built = buildShape(latest.current.shape, build);
      change((r) => ({ ...r, shape: { ...fitShape(built, built.pins, measureShape).shape, pins: built.pins } }));
    },
    [change, measureShape],
  );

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
    takeCover,
    takeViews,
    exportModel,
    packProject,
    importedBody: recipe.body.startsWith('user.'),
    reveal,
    forget,
    restore,
    rename,
    previewVersion,
    endPreview,
    previewing,
    newCharacter,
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
    sizes: info?.sizes ?? {},
    setSize,
    pinSize,
    clearPins,
    resetSize: resetOne,
    applyBuild,
    undo,
    redo,
    myBodies,
  };
}
