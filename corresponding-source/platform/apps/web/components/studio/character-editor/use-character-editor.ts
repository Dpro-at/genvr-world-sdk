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
}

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
  /** Reads a recipe file; returns an error message, or null when it was loaded. */
  importText: (text: string) => string | null;
  exportJson: () => string;
  /** The creator's own uploaded bodies (signed in), shown after Genvr's bodies. */
  myBodies: Array<{ id: `user.${string}`; name: string }>;
  /** Character edits step back and forward (AV-UNDO): a slider drag is one step. */
  undo: () => boolean;
  redo: () => boolean;
  /** Whom the editor changes: a character of the film, or null for My avatar. */
  subject: { id: string } | null;
  /** Opens a character of the film with its look; `save` keeps its changes. Null goes back to My avatar. */
  openFor: (next: { id: string; recipe: CharacterRecipe; save: (recipe: CharacterRecipe) => void } | null) => void;
  /** Changes My avatar, also while a character of the film is open. */
  changeMine: (update: (current: CharacterRecipe) => CharacterRecipe) => void;
  /** The body My avatar has. */
  myBody: string;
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
    setSaved(rows.map((row) => ({ id: row.avatar, savedAt: row.savedAt, recipe: readCharacterRecipe(row.recipe) })).slice(0, MAX_SAVED));
  }, [library]);

  // The draft and the saved list from this browser (or the host library).
  useEffect(() => {
    // The host may hand over its library again at any time: a character of the film that is open stays.
    if (!open.current) setRecipe(readCharacterRecipe(readStorage<unknown>(DRAFT_KEY, null)));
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
  // A character of the film keeps its look in the film; My avatar keeps its draft here.
  const [subject, setSubject] = useState<CharacterEditor['subject']>(null);
  const open = useRef<{ id: string; save: (recipe: CharacterRecipe) => void } | null>(null), kept = useRef('');
  const unsaved = useRef<{ recipe: CharacterRecipe; timer: ReturnType<typeof setTimeout> } | null>(null);
  const flush = useCallback(() => {
    const next = unsaved.current; if (!next) return;
    unsaved.current = null; clearTimeout(next.timer); kept.current = JSON.stringify(next.recipe); open.current?.save(next.recipe);
  }, []);
  const persist = useCallback((next: CharacterRecipe) => {
    if (!open.current) { writeStorage(DRAFT_KEY, next); return; }
    if (unsaved.current) clearTimeout(unsaved.current.timer);
    unsaved.current = { recipe: next, timer: setTimeout(flush, 400) };
  }, [flush]);
  const openFor = useCallback<CharacterEditor['openFor']>((next) => {
    if (!next && !open.current) return;
    if (next && open.current?.id === next.id) {
      open.current = { id: next.id, save: next.save };
      // What was just saved from here comes back; only a change made elsewhere is read again.
      if (unsaved.current || JSON.stringify(next.recipe) === kept.current) return;
    } else flush();
    past.current = []; future.current = []; lastStep.current = 0;
    open.current = next ? { id: next.id, save: next.save } : null; kept.current = next ? JSON.stringify(next.recipe) : '';
    setSubject(next ? { id: next.id } : null);
    setRecipe(next ? next.recipe : readCharacterRecipe(readStorage<unknown>(DRAFT_KEY, null)));
  }, [flush]);
  useEffect(() => flush, [flush]);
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
      persist(next);
      return next;
    });
  }, []);
  const step = useCallback((from: RefObject<CharacterRecipe[]>, to: RefObject<CharacterRecipe[]>) => {
    const target = from.current.at(-1);
    if (!target) return false;
    from.current = from.current.slice(0, -1);
    // Read outside the state updater, which React may run twice.
    to.current = [...to.current, latest.current].slice(-MAX_STEPS);
    persist(target);
    setRecipe(target);
    lastStep.current = 0;
    return true;
  }, []);
  const changeMine = useCallback<CharacterEditor['changeMine']>((update) => {
    if (open.current) writeStorage(DRAFT_KEY, readCharacterRecipe(update(readCharacterRecipe(readStorage<unknown>(DRAFT_KEY, null)))));
    else change(update);
  }, [change]);
  const undo = useCallback(() => step(past, future), [step]);
  const redo = useCallback(() => step(future, past), [step]);
  const load = useCallback((next: CharacterRecipe) => change(() => next), [change]);

  const play = useCallback((name: string) => {
    setClip(name);
    stage.current?.play(name);
  }, []);

  const save = useCallback(async () => {
    if (library) {
      const same = saved.find((entry) => entry.recipe.name === recipe.name);
      let cover: string | undefined;
      try {
        const picture = await stage.current?.capturePreview({ width: 256, height: 256, framing: 'full' });
        if (picture && /^data:image\/(webp|png);base64,/.test(picture) && picture.length < 270_000) cover = picture;
      } catch { /* the character is saved without a picture */ }
      const result = await library.save({ ...(same ? { avatar: same.id } : {}), name: recipe.name, recipe, ...(cover ? { cover } : {}) });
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
  }, [recipe, library, saved, reloadLibrary]);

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
    importText,
    exportJson,
    undo,
    redo,
    subject,
    openFor,
    changeMine,
    myBody: subject ? readCharacterRecipe(readStorage<unknown>(DRAFT_KEY, null)).body : recipe.body,
    myBodies,
  };
}
