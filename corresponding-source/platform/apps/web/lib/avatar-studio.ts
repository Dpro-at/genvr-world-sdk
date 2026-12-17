import { BODY_BUILD_NAMES, BODY_MEASURE_GROUPS, BODY_SIZES, parseCharacterRecipe, NORMAL_CHARACTER_SHAPE, type BodyBuild, type BodySize, type CharacterRecipe } from '@genvr/contracts';
import { HIDDEN_BODY_IDS, PICKABLE_BODIES } from '@genvr/core-library';
import type { CharacterEditor } from '../components/studio/character-editor/use-character-editor';
import { madeMovesBridge } from './made-moves';

/** The Avatar tab's character editor while it is mounted (AV-01): MCP and the assistant change the same character. */
let current: CharacterEditor | null = null;
export const avatarStudioBridge = {
  register(editor: CharacterEditor) { current = editor; return () => { if (current === editor) current = null; }; },
  get: () => current,
};

type Input = {
  action: 'inspect' | 'set' | 'view' | 'expression' | 'play' | 'save' | 'export' | 'reset_shape' | 'undo' | 'redo' | 'undo_save' | 'versions' | 'open_version' | 'cover' | 'measure' | 'set_size' | 'pin' | 'clear_pins' | 'reset_size' | 'build' | 'moves_mine' | 'move_use' | 'move_unuse' | 'move_preview';
  /** Board M19: a made motion (My motions id or name), its key 1–8 or the base move it replaces, once or loop. */
  motion?: string | undefined; slot?: number | undefined; replaces?: 'Idle' | 'Walk' | 'Run' | 'Jump' | undefined; once?: boolean | undefined;
  recipe?: Record<string, unknown> | undefined; view?: CharacterEditor['view'] | undefined; shading?: CharacterEditor['shading'] | undefined;
  character?: string | undefined; version?: string | undefined; copy?: boolean | undefined;
  framing?: 'full' | 'bust' | 'face' | undefined; background?: 'studio' | 'clear' | undefined; pose?: 'current' | 'relaxed' | undefined;
  /** Board A31 sizes: a size, a value in centimetres, a pin, a ready build. */
  size?: BodySize | undefined; cm?: number | undefined; pin?: boolean | undefined; build?: BodyBuild | undefined;
  expression?: 'neutral' | 'smile' | 'angry' | 'sad' | 'surprised' | 'thinking' | undefined; clip?: string | undefined;
};

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
/** Recipe parts merge into the current recipe one level deep inside objects (shape.muscles, shape.face, colors…). */
function merge(base: Record<string, unknown>, patch: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(patch)) out[key] = isObject(value) && isObject(base[key]) ? merge(base[key] as Record<string, unknown>, value) : value;
  return out;
}

const describe = (editor: CharacterEditor) => ({
  recipe: editor.recipe, view: editor.view, shading: editor.shading, clip: editor.clip,
  info: editor.info ? { height: editor.info.height, bones: editor.info.bones, expression: editor.info.expression, expressionSupported: editor.info.expressionSupported, contract: editor.info.contract } : null,
  // What the Standard robot's feet and screen face can do (board A11).
  ...(editor.recipe.body === 'robot' ? { body: { toes: 5, toeJoint: 'ToeBase 0–45° (bends up when the heel lifts)', eyes: 'round, blink, follow the viewer' } } : {}),
  pickableBodies: PICKABLE_BODIES.map((body) => body.id),
  saved: editor.saved.map((s) => ({ id: s.id, name: s.recipe.name, savedAt: s.savedAt, ...(s.versions !== undefined ? { versions: s.versions } : {}) })),
  ...(editor.folder ? { charactersFolder: editor.folder.folder ? 'chosen' : 'not chosen yet (the owner chooses it on the first Save)' } : {}),
});

const sizeOf = (size: BodySize | undefined): BodySize => {
  if (!size || !BODY_SIZES.includes(size)) throw new Error(`Send size: one of ${BODY_SIZES.join(', ')}.`);
  return size;
};
/** Board A31: every size in centimetres by group, and the pinned ones. */
const measured = (editor: CharacterEditor) => {
  const cm = (m: number | undefined) => (m ? Math.round(m * 1000) / 10 : null);
  return {
    unit: 'cm',
    groups: BODY_MEASURE_GROUPS.map((group) => ({ title: group.title, sizes: Object.fromEntries(group.sizes.map((size) => [size, cm(editor.sizes[size])])) })),
    pinned: Object.fromEntries(Object.entries(editor.recipe.shape.pins).map(([size, m]) => [size, cm(m)])),
    builds: BODY_BUILD_NAMES,
  };
};

/** Runs one avatar_studio call on the Avatar tab; throws with a reason a person or agent can act on. */
export function runAvatarStudio(input: Input): unknown {
  // Board M19: made motions in the game (My motions → a key 1–8 or a base move of this project's avatar).
  if (input.action.startsWith('move')) {
    const moves = madeMovesBridge.get();
    if (!moves) throw new Error('Made motions need the local Studio with a project open.');
    if (input.action === 'moves_mine') return moves.mine().then((mine) => ({ mine, used: moves.moves.map((m) => ({ id: m.id, name: m.name, slot: m.slot ?? null, replaces: m.replaces ?? null, once: m.once })) }));
    if (!input.motion) throw new Error('Send motion (an id or name from moves_mine).');
    if (input.action === 'move_unuse') { moves.unuse(input.motion); return { unused: input.motion }; }
    if (input.action === 'move_preview') return moves.preview(input.motion).then(() => ({ playing: input.motion }));
    if ((input.slot === undefined) === (input.replaces === undefined)) throw new Error('Send slot 1–8 or replaces (Idle, Walk, Run, Jump), one of the two.');
    return moves.use(input.motion, input.slot !== undefined ? { slot: input.slot } : { replaces: input.replaces! }, input.once ?? true);
  }
  const editor = current;
  if (!editor) throw new Error('Open the Avatar tab in the Studio first.');
  switch (input.action) {
    case 'inspect': return describe(editor);
    case 'set': {
      if (!input.recipe) throw new Error('Send recipe with the parts to change.');
      const parsed = parseCharacterRecipe(merge(editor.recipe as unknown as Record<string, unknown>, input.recipe));
      if (!parsed.ok) throw new Error(`The recipe was refused: ${parsed.error}`);
      // Hidden bodies (board A12): a character already on one keeps it, nobody picks one anew.
      if (parsed.recipe.body !== editor.recipe.body && HIDDEN_BODY_IDS.has(parsed.recipe.body))
        throw new Error(`The body "${parsed.recipe.body}" is hidden. Pick one of: ${PICKABLE_BODIES.map((body) => body.id).join(', ')}, or a body of My characters.`);
      editor.load(parsed.recipe);
      return { changed: Object.keys(input.recipe), recipe: parsed.recipe };
    }
    case 'reset_shape': { editor.change((r: CharacterRecipe) => ({ ...r, shape: NORMAL_CHARACTER_SHAPE })); return { shape: NORMAL_CHARACTER_SHAPE }; }
    case 'view': {
      if (!input.view && !input.shading) throw new Error('Send view and/or shading.');
      if (input.view) editor.setView(input.view);
      if (input.shading) editor.setShading(input.shading);
      return { view: input.view ?? editor.view, shading: input.shading ?? editor.shading };
    }
    case 'expression': {
      if (!input.expression) throw new Error('Send expression.');
      const shown = editor.stage.current?.presentExpression(input.expression) ?? false;
      if (!shown) throw new Error('This body has no face controls; choose a body with a face (for example Starter).');
      return { expression: input.expression };
    }
    case 'play': { if (!input.clip) throw new Error('Send clip (a move id from list_avatar_motions).'); editor.play(input.clip); return { playing: input.clip }; }
    // AV19: in a host library (Girru) Save writes the library item, a new version each time; undo_save is its Undo.
    case 'save':
      // Board A25b: where characters live is the owner's choice, asked once in the Studio; an agent never answers it.
      if (editor.folder && !editor.folder.folder) throw new Error('The owner has not chosen the characters folder yet. Ask them to press Save once in the Avatar tab.');
      return editor.save().then((result) => ({ saved: editor.recipe.name, ...(editor.savedIn ? { savedIn: editor.savedIn, newItem: result?.created ?? false } : {}) }));
    case 'undo_save': return editor.undoSave().then((done) => { if (!done) throw new Error('No save to undo (only the last save into a host library can be undone).'); return { undone: 'save' }; });
    case 'versions': {
      if (!input.character) throw new Error('Send character (a saved id from inspect).');
      const character = input.character;
      return editor.versions(character).then((versions) => {
        if (!versions.length) throw new Error('No versions for this character (versions need the characters folder).');
        return { character, versions };
      });
    }
    case 'open_version': {
      if (!input.character || !input.version) throw new Error('Send character and version (from versions).');
      const opened = input.version, asCopy = input.copy ?? false;
      return editor.openVersion(input.character, opened, asCopy).then(() => ({ opened, asCopy }));
    }
    case 'cover': {
      const options = { framing: input.framing ?? 'full', background: input.background ?? 'studio', pose: input.pose ?? 'current' } as const;
      return editor.takeCover(options).then(() => ({ cover: editor.recipe.name, ...options }));
    }
    case 'measure': return measured(editor);
    case 'set_size': {
      const size = sizeOf(input.size);
      if (!(input.cm !== undefined && input.cm > 0)) throw new Error('Send cm: the size in centimetres.');
      if (input.pin) editor.pinSize(size, true);
      const stopped = editor.setSize(size, input.cm / 100);
      return { set: size, cm: input.cm, ...(stopped.length ? { endOfRange: stopped } : {}), note: 'Sizes update on the next frame; call measure to read them.' };
    }
    case 'pin': { const size = sizeOf(input.size); editor.pinSize(size, input.pin ?? true); return { size, pinned: input.pin ?? true }; }
    case 'clear_pins': editor.clearPins(); return { pins: {} };
    case 'reset_size': { const size = sizeOf(input.size); editor.resetSize(size); return { reset: size }; }
    case 'build': {
      if (!input.build || !BODY_BUILD_NAMES.includes(input.build)) throw new Error(`Send build: one of ${BODY_BUILD_NAMES.join(', ')}.`);
      editor.applyBuild(input.build);
      return { build: input.build, pinsHeld: Object.keys(editor.recipe.shape.pins) };
    }
    case 'export': return { recipe: JSON.parse(editor.exportJson()) as unknown };
    case 'undo': if (!editor.undo()) throw new Error('Nothing to undo on the character.'); return { undone: true };
    case 'redo': if (!editor.redo()) throw new Error('Nothing to redo on the character.'); return { redone: true };
  }
}
