import { EYE_COLOURS, MAKEUP_COLOURS, SKIN_FINISHES, SKIN_UNDERTONES, skinToneColor, skinToneOf, type SkinFinish, type SkinUndertone, BODY_BUILD_NAMES, BODY_MEASURE_GROUPS, BODY_SIZES, FACE_EXPRESSION_NAMES, FACE_LANDMARK_NAMES, FACE_PARTS, MAX_FACE_POINTS, expressionWeights, parseCharacterRecipe, NORMAL_CHARACTER_SHAPE, textMouthCues, type BodyBuild, type BodySize, type CharacterRecipe, type FaceExpression } from '@genvr/contracts';
import { withMakeup, withSkinTone } from '../components/studio/character-editor/skin-edit';
import { withHairColour, withHairDo } from '../components/studio/character-editor/hair-edit';
import { withGarment, withReadyOutfit } from '../components/studio/character-editor/clothes-edit';
import {
  POSE_JOINTS, chooseReadyPose, keepNow, mirrorPose, poseState, releasePose, setJointAngles, setPoseStrength, showKept, withFaceTrack, withoutPose,
} from '../components/studio/character-editor/pose-edit';
import { FaceKey, POSE_FACES, READY_POSES, type ReadyPose } from '@genvr/contracts';
import { labStandPose } from '@genvr/runtime';
import { EXPORT_DETAILS, type ExportDetail } from '@genvr/runtime/character';
import { CHARACTER_VIEWS, type CharacterView } from '../components/studio/character-editor/use-character-editor';
import { GARMENT_FITS, GARMENT_STYLES, OUTFIT_SLOTS, READY_OUTFITS, type Garment, type OutfitSlot, type ReadyOutfit } from '@genvr/contracts';
import { BEARD_CARD_STYLES, BROW_CARD_STYLES, HAIR_CARD_STYLES, HAIR_COLOURS, type HairDo } from '@genvr/contracts';
import { facePointLabel, facePointOf, newPointId, withFacePoint, withoutFacePoint } from '../components/studio/character-editor/face-points';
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
  action: 'inspect' | 'set' | 'view' | 'expression' | 'play' | 'save' | 'export' | 'reset_shape' | 'undo' | 'redo' | 'undo_save' | 'versions' | 'open_version' | 'cover' | 'measure' | 'set_size' | 'pin' | 'clear_pins' | 'reset_size' | 'build' | 'moves_mine' | 'move_use' | 'move_unuse' | 'move_preview' | 'face' | 'face_point' | 'face_point_reset' | 'face_clear' | 'face_try' | 'blink' | 'say' | 'skin' | 'skin_set' | 'hair' | 'hair_set' | 'clothes' | 'clothes_set' | 'clothes_check' | 'pose' | 'pose_set' | 'pose_keep' | 'pose_forget' | 'motion_play' | 'face_track' | 'views' | 'export_model' | 'export_project' | 'batch';
  /** Board M19: a made motion (My motions id or name), its key 1–8 or the base move it replaces, once or loop. */
  motion?: string | undefined; slot?: number | undefined; replaces?: 'Idle' | 'Walk' | 'Run' | 'Jump' | undefined; once?: boolean | undefined;
  /** Plan P9: many characters from a list of recipes (check only with dry_run). */
  recipes?: unknown[] | undefined; dry_run?: boolean | undefined;
  recipe?: Record<string, unknown> | undefined; view?: CharacterEditor['view'] | undefined; shading?: CharacterEditor['shading'] | undefined;
  character?: string | undefined; version?: string | undefined; copy?: boolean | undefined;
  framing?: 'full' | 'bust' | 'face' | undefined; background?: 'studio' | 'clear' | undefined; pose?: 'current' | 'relaxed' | undefined;
  /** Board A31 sizes: a size, a value in centimetres, a pin, a ready build. */
  size?: BodySize | undefined; cm?: number | undefined; pin?: boolean | undefined; build?: BodyBuild | undefined;
  /** Boards A35–A37: a face point (a name from face, or `new` for an own point) and its values in mm and degrees. */
  point?: string | undefined; u?: number | undefined; v?: number | undefined; move_mm?: [number, number, number] | undefined; turn?: number | undefined;
  scale?: number | undefined; reach_mm?: number | undefined; pinned?: boolean | undefined; both?: boolean | undefined;
  face_expression?: FaceExpression | undefined; strength?: number | undefined; gaze?: [number, number] | undefined; line?: string | undefined;
  /** Board A21: skin tone (a step 1–10 and undertone, or any colour, or `as made`), finish, eye colour, makeup. */
  tone_step?: number | undefined; undertone?: SkinUndertone | undefined; skin_color?: string | undefined; finish?: SkinFinish | undefined;
  eye_color?: string | undefined;
  lips?: MakeupInput; blush?: MakeupInput; eye_shadow?: MakeupInput;
  hair_style?: string | undefined; hair_length?: number | undefined; hair_volume?: number | undefined; hair_curl?: number | undefined;
  hair_tips?: number | undefined; hair_color?: string | undefined; brows?: string | undefined; beard?: string | undefined;
  outfit?: string | undefined; wear_slot?: string | undefined; garment?: string | null | undefined; garment_color?: string | undefined;
  fit?: string | undefined; garment_length?: number | undefined; shown?: boolean | undefined;
  /** Board A24: ready pose, strength, mirror, joint angles (slider names), kept poses, playback and the face track. */
  ready_pose?: string | undefined; pose_strength?: number | undefined; mirror?: boolean | undefined; angles?: Record<string, number> | undefined;
  pose_id?: string | undefined; release?: boolean | undefined; pose_name?: string | undefined; keep_face?: boolean | undefined;
  speed?: number | undefined; reverse?: boolean | undefined; paused?: boolean | undefined; time?: number | undefined;
  face_keys?: Array<{ at: number; face: string }> | null | undefined; confirm?: boolean | undefined;
  /** Board A25: Export character (detail and what goes in), views at the cover's camera. */
  detail?: string | undefined; with_face?: boolean | undefined; with_clothes?: boolean | undefined; with_idle?: boolean | undefined;
  views?: string[] | undefined;
  expression?: 'neutral' | 'smile' | 'angry' | 'sad' | 'surprised' | 'thinking' | undefined; clip?: string | undefined;
};

type MakeupInput = { color?: string | undefined; amount?: number | undefined } | null | undefined;

const HEX = /^#[0-9a-f]{6}$/i;

/** What Face › Skin shows (board A21), and what this body takes. */
function skinOf(editor: CharacterEditor, recipe: CharacterRecipe = editor.recipe) {
  const paint = editor.stage.current?.skinPaint() ?? { kind: 'none' as const, painted: null };
  const texture = paint.kind === 'texture';
  return {
    takes: paint.kind === 'texture' ? 'skin tone, finish, eyes, lips, blush, eye shadow (painted on the body picture)'
      : paint.kind === 'generated' ? 'skin tone, eye colour (and the fantasy skins in colors.skinMaterial)'
      : paint.kind === 'blocks' ? 'skin tone only (the face is a picture)' : 'nothing yet: the body is loading',
    ...(texture && paint.painted === false ? { problem: 'No face was found on this body picture; skin and makeup cannot be painted.' } : {}),
    skin: texture && !recipe.colors.retoneSkin ? 'as made' : { color: recipe.colors.skin, tone: skinToneOf(recipe.colors.skin) },
    finish: recipe.makeup.finish,
    eyes: recipe.colors.eyes || 'as made',
    makeup: { lips: recipe.makeup.lips ?? null, blush: recipe.makeup.blush ?? null, eye_shadow: recipe.makeup.eyes ?? null },
    choices: {
      tone_step: '1 (very light) .. 10 (very deep)', undertone: SKIN_UNDERTONES, finish: SKIN_FINISHES,
      eye_color: EYE_COLOURS.map((eye) => eye.id), lips: MAKEUP_COLOURS.lips, blush: MAKEUP_COLOURS.blush, eye_shadow: MAKEUP_COLOURS.eyes,
    },
  };
}

/** The recipe with the skin input applied; throws for what this body does not take. */
const HAIR_TAKES = {
  cards: 'hairstyles grown on its head, brows and beard (cards), colour and lighter tips',
  generated: 'its own fitted hair, eyebrows and beards (set recipe.hair) and the hair colour',
  colour: 'the hair colour only (a block body; shown where it has hair)',
  none: 'nothing yet (no body is shown)',
} as const;

function hairOf(editor: CharacterEditor, recipe: CharacterRecipe = editor.recipe) {
  const kind: { kind: 'cards' | 'generated' | 'colour' | 'none'; grown: boolean | null; ownHair: boolean; fromOwn?: boolean } = editor.stage.current?.hairKind() ?? { kind: 'none', grown: null, ownHair: false };
  const named = HAIR_COLOURS.find((c) => c.color === recipe.colors.hair.toLowerCase());
  return {
    takes: HAIR_TAKES[kind.kind],
    ...(kind.grown === false ? { problem: 'No head was found on this body for the hair.' } : {}),
    hair: recipe.hairdo.style === 'own' ? 'as made' : recipe.hairdo.style,
    ...(kind.kind === 'cards' && recipe.hairdo.style === 'own' && kind.ownHair ? { offer: 'This body came with its own hair in one piece: hair_style "from_own" makes it ours (same shape, moves, takes colour, length and curl).' } : {}),
    ...(recipe.hairdo.style === 'from_own' && kind.fromOwn !== undefined ? { made: kind.fromOwn, ...(kind.fromOwn ? {} : { reason: 'No own hair found on this head; its own hair stays.' }) } : {}),
    length: recipe.hairdo.length, volume: recipe.hairdo.volume, curl: recipe.hairdo.curl, tips: recipe.hairdo.tips,
    color: named ? `${named.id} (${named.color})` : recipe.colors.hair,
    brows: recipe.hairdo.brows === 'own' ? 'as made' : recipe.hairdo.brows,
    beard: recipe.hairdo.beard === 'own' ? 'as made' : recipe.hairdo.beard,
    ...(kind.kind === 'generated' ? { fitted: recipe.hair } : {}),
    choices: { hair: ['as made', 'from_own', 'none', ...HAIR_CARD_STYLES], brows: ['as made', 'none', ...BROW_CARD_STYLES], beard: ['as made', 'none', ...BEARD_CARD_STYLES], colors: HAIR_COLOURS.map((c) => c.id) },
  };
}

function withHair(editor: CharacterEditor, input: Input): CharacterRecipe {
  const kind = editor.stage.current?.hairKind()?.kind ?? 'none';
  let next = editor.recipe;
  const own = (v: string) => (v === 'as made' || v === 'as-made' ? 'own' : v);
  const cardsOnly = (what: string) => { if (kind !== 'cards') throw new Error(`${what} needs a body with a modelled head; this body takes ${HAIR_TAKES[kind]}.`); };
  const change: Partial<HairDo> = {};
  if (input.hair_style !== undefined) {
    cardsOnly('A hairstyle');
    const raw = own(input.hair_style);
    const style = raw === 'from own' || raw === 'from-own' || raw === 'made ours' ? 'from_own' : raw;
    if (style !== 'own' && style !== 'none' && style !== 'from_own' && !(HAIR_CARD_STYLES as readonly string[]).includes(style)) throw new Error(`Unknown hairstyle "${input.hair_style}". Pick one of: as made, from_own, none, ${HAIR_CARD_STYLES.join(', ')}.`);
    change.style = style as HairDo['style'];
  }
  for (const [key, field, min, max] of [['hair_length', 'length', 0.3, 1.6], ['hair_volume', 'volume', 0, 1], ['hair_curl', 'curl', 0, 1], ['hair_tips', 'tips', 0, 1]] as const) {
    const value = input[key];
    if (value === undefined) continue;
    cardsOnly('Length, volume, curl and lighter tips');
    if (value < min || value > max) throw new Error(`${key} goes from ${min} to ${max}.`);
    change[field] = value;
  }
  for (const part of ['brows', 'beard'] as const) {
    if (input[part] === undefined) continue;
    cardsOnly(part === 'brows' ? 'Brows' : 'A beard');
    const style = own(input[part]!);
    const list: readonly string[] = part === 'brows' ? BROW_CARD_STYLES : BEARD_CARD_STYLES;
    if (style !== 'own' && style !== 'none' && !list.includes(style)) throw new Error(`Unknown ${part} "${input[part]}". Pick one of: as made, none, ${list.join(', ')}.`);
    (change as Record<string, string>)[part] = style;
  }
  if (Object.keys(change).length) next = withHairDo(next, change);
  if (input.hair_color !== undefined) {
    const named = HAIR_COLOURS.find((c) => c.id === input.hair_color);
    const color = named?.color ?? input.hair_color;
    if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error(`hair_color is one of ${HAIR_COLOURS.map((c) => c.id).join(', ')} or a #rrggbb colour.`);
    next = withHairColour(next, color);
  }
  return next;
}

const CLOTHES_TAKES = {
  made: 'garments made from its own shape (top, bottom, shoes, outer, hat, glasses); the skin under them is hidden',
  colours: 'top, bottom and shoes colours only (a block body: set them with set recipe.colors)',
  generated: 'no garments yet (our own body keeps its base shorts)',
  none: 'nothing yet (no body is shown)',
} as const;

function clothesOf(editor: CharacterEditor, recipe: CharacterRecipe = editor.recipe) {
  const kind = editor.stage.current?.clothesKind() ?? { kind: 'none' as const, missing: [] };
  return {
    takes: CLOTHES_TAKES[kind.kind],
    wearing: Object.fromEntries(OUTFIT_SLOTS.map((slot) => {
      const g = recipe.outfit[slot];
      return [slot, g ? { garment: g.style, color: g.color, fit: g.fit, length: g.length, ...(g.hidden ? { hidden: true } : {}) } : null];
    })),
    ...(kind.missing.length ? { problems: kind.missing.map((m) => `${m.slot}: ${m.reason}`) } : {}),
    choices: { outfits: Object.keys(READY_OUTFITS), garments: GARMENT_STYLES, fits: GARMENT_FITS },
  };
}

function withClothes(editor: CharacterEditor, input: Input): CharacterRecipe {
  const kind = editor.stage.current?.clothesKind()?.kind ?? 'none';
  // Taking clothes off works on any body (the outfit is kept with the character); putting them on needs a mesh body.
  const takesOff = input.outfit === 'none' || (input.outfit === undefined && (input.garment === null || input.garment === 'none'));
  if (kind !== 'made' && !takesOff) throw new Error(`Garments need a mesh body; this body takes ${CLOTHES_TAKES[kind]}.`);
  let next = editor.recipe;
  if (input.outfit !== undefined) {
    if (input.outfit === 'none') next = withReadyOutfit(next, null);
    else if (input.outfit in READY_OUTFITS) next = withReadyOutfit(next, input.outfit as ReadyOutfit);
    else throw new Error(`Unknown outfit "${input.outfit}". Pick one of: ${Object.keys(READY_OUTFITS).join(', ')}, none.`);
  }
  const touches = input.garment !== undefined || input.garment_color !== undefined || input.fit !== undefined || input.garment_length !== undefined || input.shown !== undefined;
  if (!touches) return next;
  if (!input.wear_slot || !(OUTFIT_SLOTS as readonly string[]).includes(input.wear_slot)) throw new Error(`Name the wear_slot: one of ${OUTFIT_SLOTS.join(', ')}.`);
  const slot = input.wear_slot as OutfitSlot;
  if (input.garment === null || input.garment === 'none') return withGarment(next, slot, null);
  const change: Partial<Garment> = {};
  if (input.garment !== undefined) {
    if (!(GARMENT_STYLES[slot] as readonly string[]).includes(input.garment)) throw new Error(`Unknown ${slot} "${input.garment}". Pick one of: ${GARMENT_STYLES[slot].join(', ')}, none.`);
    change.style = input.garment;
  } else if (!next.outfit[slot]) throw new Error(`Nothing is worn as ${slot}; give garment (${GARMENT_STYLES[slot].join(', ')}) first.`);
  if (input.garment_color !== undefined) {
    if (!/^#[0-9a-f]{6}$/i.test(input.garment_color)) throw new Error('garment_color is a #rrggbb colour.');
    change.color = input.garment_color;
  }
  if (input.fit !== undefined) {
    if (!(GARMENT_FITS as readonly string[]).includes(input.fit)) throw new Error(`fit is one of ${GARMENT_FITS.join(', ')}.`);
    change.fit = input.fit as Garment['fit'];
  }
  if (input.garment_length !== undefined) {
    if (input.garment_length < 0.6 || input.garment_length > 1.3) throw new Error('garment_length goes from 0.6 to 1.3.');
    change.length = input.garment_length;
  }
  if (input.shown !== undefined) change.hidden = !input.shown;
  return withGarment(next, slot, change);
}

function poseOf(editor: CharacterEditor) {
  const state = poseState();
  const stand = labStandPose();
  const angles = state.sliders
    ? Object.fromEntries(Object.entries(state.sliders).filter(([key, value]) => Math.abs(value - (stand[key] ?? 0)) >= 0.5).map(([key, value]) => [key, Math.round(value * 10) / 10]))
    : null;
  const move = editor.stage.current?.playback() ?? null;
  return {
    on_body: state.view === 'pose' ? (state.sliders ? 'pose' : state.shown ? 'kept pose' : 'move') : 'move',
    ...(state.view === 'pose' && state.sliders ? { ready_pose: state.ready, pose_strength: state.strength, mirrored: state.mirrored, angles } : {}),
    ...(state.shown ? { shown: state.shown } : {}),
    ...(state.stopped.length ? { stopped: state.stopped } : {}),
    kept: editor.recipe.poses.map((pose) => ({ id: pose.id, name: pose.name, kind: pose.frame ? 'frame' : 'pose', face: pose.face ?? 'body only', ...(pose.from ? { from: pose.from } : {}) })),
    ...(move ? { playback: { move: move.move, speed: move.speed, reverse: move.reverse, paused: move.paused, time: Math.round(move.time * 100) / 100, duration: Math.round(move.duration * 100) / 100 } } : {}),
    ...(move?.move ? { face_track: editor.recipe.faceTracks[move.move] ?? [] } : {}),
    choices: {
      ready_poses: READY_POSES,
      joints: Object.fromEntries(POSE_JOINTS.map((joint) => [joint.label, joint.controls.map((control) => control.key)])),
      faces: POSE_FACES,
      speed: '0.1..3',
    },
  };
}

function setPose(editor: CharacterEditor, input: Input) {
  const stopped: string[] = [];
  if (input.release) {
    releasePose();
    return poseOf(editor);
  }
  if (input.pose_id !== undefined) {
    showKept(editor, input.pose_id);
    return poseOf(editor);
  }
  if (input.ready_pose !== undefined) {
    if (!(READY_POSES as readonly string[]).includes(input.ready_pose)) throw new Error(`Unknown ready pose "${input.ready_pose}". Pick one of: ${READY_POSES.join(', ')}.`);
    stopped.push(...chooseReadyPose(input.ready_pose as ReadyPose));
  }
  if (input.pose_strength !== undefined) {
    if (input.pose_strength < 0 || input.pose_strength > 1.5) throw new Error('pose_strength goes from 0 (standing) to 1.5.');
    stopped.push(...setPoseStrength(input.pose_strength));
  }
  if (input.mirror) mirrorPose();
  if (input.angles) stopped.push(...setJointAngles(input.angles));
  if (input.ready_pose === undefined && input.pose_strength === undefined && !input.mirror && !input.angles)
    throw new Error('Send ready_pose, pose_strength, mirror, angles, pose_id or release.');
  return { ...poseOf(editor), ...(stopped.length ? { stopped: [...new Set(stopped)], note: 'Stopped where a body can go.' } : {}) };
}

function withSkin(editor: CharacterEditor, input: Input): CharacterRecipe {
  const kind = editor.stage.current?.skinPaint().kind ?? 'none';
  if (kind === 'none') throw new Error('The body is still loading; try again in a moment.');
  let next = editor.recipe;
  const texture = kind === 'texture';
  if (input.skin_color === 'as made') {
    if (!texture) throw new Error('Only a body with its own picture has a skin as made; send a tone_step or skin_color.');
    next = { ...next, colors: { ...next.colors, retoneSkin: false } };
  } else if (input.skin_color !== undefined) {
    if (!HEX.test(input.skin_color)) throw new Error('skin_color is a colour like #c08962, or "as made".');
    next = withSkinTone(next, input.skin_color);
  } else if (input.tone_step !== undefined || input.undertone !== undefined) {
    const step = input.tone_step ?? skinToneOf(next.colors.skin)?.step ?? 5;
    if (!Number.isInteger(step) || step < 1 || step > 10) throw new Error('tone_step is 1 (very light) to 10 (very deep).');
    if (input.undertone !== undefined && !SKIN_UNDERTONES.includes(input.undertone)) throw new Error(`undertone is one of ${SKIN_UNDERTONES.join(', ')}.`);
    next = withSkinTone(next, skinToneColor(step, input.undertone ?? skinToneOf(next.colors.skin)?.undertone ?? 'neutral'));
  }
  const pictureOnly = (what: string) => { if (!texture) throw new Error(`${what} needs a body with its own picture (an imported or ready mesh body); this body takes ${skinOf(editor).takes}.`); };
  if (input.finish !== undefined) {
    pictureOnly('The skin finish');
    if (!SKIN_FINISHES.includes(input.finish)) throw new Error(`finish is one of ${SKIN_FINISHES.join(', ')}.`);
    next = { ...next, makeup: { ...next.makeup, finish: input.finish } };
  }
  if (input.eye_color !== undefined) {
    if (kind === 'blocks') throw new Error('This body has no eyes to colour (its face is a picture).');
    const eye = input.eye_color === 'as made' ? '' : EYE_COLOURS.find((one) => one.id === input.eye_color)?.color ?? input.eye_color;
    if (eye && !HEX.test(eye)) throw new Error(`eye_color is one of ${EYE_COLOURS.map((one) => one.id).join(', ')}, a colour like #3f6ea8, or "as made".`);
    next = { ...next, colors: { ...next.colors, eyes: eye.toLowerCase() } };
  }
  for (const [key, part] of [['lips', 'lips'], ['blush', 'blush'], ['eye_shadow', 'eyes']] as const) {
    const layer = input[key];
    if (layer === undefined) continue;
    pictureOnly('Makeup');
    if (layer === null || layer.amount === 0) { next = withMakeup(next, part, null); continue; }
    const color = layer.color ?? next.makeup[part]?.color ?? MAKEUP_COLOURS[part][0]!;
    if (!HEX.test(color)) throw new Error(`${key}.color is a colour like #b4555a.`);
    const amount = layer.amount ?? next.makeup[part]?.amount ?? 0.6;
    if (!(amount >= 0 && amount <= 1)) throw new Error(`${key}.amount is 0 (none) to 1 (full).`);
    next = withMakeup(next, part, { color, amount });
  }
  if (next === editor.recipe) throw new Error('Send tone_step/undertone, skin_color, finish, eye_color, lips, blush or eye_shadow.');
  return next;
}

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

/** Boards A35–A37: the face as an agent reads it, moves in mm on this head. */
const headMm = (editor: CharacterEditor) => (editor.stage.current?.facePoints()?.frame.height ?? 0) * 1000;
const faceOf = (editor: CharacterEditor) => {
  const mm = headMm(editor);
  const round = (n: number) => Math.round(n * 10) / 10;
  return {
    canShapePoints: mm > 0,
    headHeightMm: mm ? Math.round(mm) : null,
    features: editor.recipe.shape.face,
    featureParts: FACE_PARTS,
    points: editor.recipe.shape.facePoints.map((p) => ({
      point: p.id, label: facePointLabel(p.id), u: p.u, v: p.v, move_mm: p.move.map((n) => round(n * mm)), turn: p.turn, scale: p.size, reach_mm: round(p.reach * mm), pinned: p.pinned, both: p.both,
    })),
    namedPoints: FACE_LANDMARK_NAMES,
    maxPoints: MAX_FACE_POINTS,
    expressions: FACE_EXPRESSION_NAMES,
  };
};
let faceTry: ReturnType<typeof setTimeout> | null = null;

/** Runs one avatar_studio call on the Avatar tab; throws with a reason a person or agent can act on. */
/** Plan P9: at most this many recipes in one batch. */
export const MAX_BATCH = 20;

/** One recipe of a batch, checked as `set` checks a whole recipe (hidden bodies are refused). */
function checkBatchRecipe(raw: unknown): { ok: true; recipe: CharacterRecipe } | { ok: false; error: string } {
  const parsed = parseCharacterRecipe(raw);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  if (HIDDEN_BODY_IDS.has(parsed.recipe.body)) return { ok: false, error: `The body "${parsed.recipe.body}" is hidden.` };
  return { ok: true, recipe: parsed.recipe };
}

/** Waits until the Avatar tab shows this recipe (the editor is registered again after each change), then lets the stage build it. */
async function shown(recipe: CharacterRecipe, settleMs: number): Promise<CharacterEditor> {
  for (let waited = 0; waited < 8000; waited += 100) {
    const now = avatarStudioBridge.get();
    if (!now) throw new Error('The Avatar tab was closed during the batch.');
    // Loading may tidy the recipe into a new object; names in a batch are unique, so the name tells it is shown.
    if (now.recipe === recipe || now.recipe.name === recipe.name) {
      // A mesh body shows a stand-in while its model loads: the picture waits for the model itself.
      const loading = () => avatarStudioBridge.get()?.stage?.current?.info?.ready === false;
      for (let waited = 0; waited < 20000 && loading(); waited += 100) await new Promise((done) => setTimeout(done, 100));
      if (loading()) throw new Error('The body model did not load; pick this body once in Look, then send the batch again.');
      await new Promise((done) => setTimeout(done, settleMs));
      return avatarStudioBridge.get() ?? now;
    }
    await new Promise((done) => setTimeout(done, 100));
  }
  throw new Error('The Avatar tab did not show the recipe in time.');
}

type BatchRow = { index: number; name: string | null; ok: boolean; error?: string; avatar?: string; created?: boolean; cover?: boolean };

/** Plan P9: one recipe JSON → one saved character with its cover; the character that was open comes back at the end. */
async function runBatch(editor: CharacterEditor, input: Input, settleMs = 1500): Promise<unknown> {
  const list = input.recipes;
  if (!Array.isArray(list) || !list.length) throw new Error('Send recipes: a list of character recipes (as export gives them).');
  if (list.length > MAX_BATCH) throw new Error(`At most ${MAX_BATCH} recipes in one batch.`);
  const names = new Set(editor.saved.map((entry) => entry.recipe.name));
  const seen = new Set<string>();
  const checked = list.map((raw, index) => {
    const result = checkBatchRecipe(raw);
    if (!result.ok) return { index, name: null, ok: false, error: result.error } as BatchRow & { recipe?: CharacterRecipe };
    const name = result.recipe.name;
    const error = names.has(name) ? `"${name}" is already one of your characters.` : seen.has(name) ? `"${name}" is twice in the list.` : undefined;
    seen.add(name);
    return { index, name, ok: !error, ...(error ? { error } : {}), recipe: result.recipe };
  });
  const strip = ({ recipe: _recipe, ...row }: BatchRow & { recipe?: CharacterRecipe }): BatchRow => row;
  if (input.dry_run) return { dryRun: true, ready: checked.filter((row) => row.ok).length, refused: checked.filter((row) => !row.ok).length, recipes: checked.map(strip) };
  // Making many characters fills the owner's folder: the owner says yes first (a dry run needs no yes).
  if (input.confirm !== true) throw new Error('Making characters from a list is the owner\'s choice: send dry_run first, ask them, then send confirm: true.');
  if (editor.folder && !editor.folder.folder) throw new Error('The owner has not chosen the characters folder yet. Ask them to press Save once in the Avatar tab.');
  const original = editor.recipe;
  const rows: BatchRow[] = [];
  try {
    for (const row of checked) {
      if (!row.ok || !row.recipe) { rows.push(strip(row)); continue; }
      try {
        const start = avatarStudioBridge.get();
        if (!start) throw new Error('The Avatar tab was closed during the batch.');
        start.load(row.recipe);
        const ready = await shown(row.recipe, settleMs);
        const saved = await ready.save();
        if (!saved) throw new Error('The save was not finished.');
        // The list of saved characters comes back from the folder a moment after the save.
        const inList = () => (avatarStudioBridge.get() ?? ready).saved.find((one) => one.recipe.name === row.recipe!.name);
        for (let waited = 0; !inList() && waited < 4000; waited += 100) await new Promise((done) => setTimeout(done, 100));
        const after = avatarStudioBridge.get() ?? ready;
        const entry = inList();
        if (input.framing || input.background || input.pose) {
          await shown(after.recipe, 0).then((now) => now.takeCover({ framing: input.framing ?? 'full', background: input.background ?? 'studio', pose: input.pose ?? 'current' }));
        }
        rows.push({ index: row.index, name: row.name, ok: true, created: saved.created, ...(entry ? { avatar: entry.id, cover: Boolean((avatarStudioBridge.get() ?? after).saved.find((one) => one.id === entry.id)?.cover) } : {}) });
      } catch (error) {
        rows.push({ index: row.index, name: row.name, ok: false, error: error instanceof Error ? error.message : String(error) });
      }
    }
  } finally {
    avatarStudioBridge.get()?.load(original);
  }
  return { made: rows.filter((row) => row.ok).length, refused: rows.filter((row) => !row.ok).length, recipes: rows, openAgain: original.name };
}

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
    case 'views': {
      const views = (input.views ?? CHARACTER_VIEWS) as CharacterView[];
      const unknown = views.filter((view) => !(CHARACTER_VIEWS as string[]).includes(view));
      if (unknown.length || !views.length) throw new Error(`Views are ${CHARACTER_VIEWS.join(', ')}.`);
      const options = { framing: input.framing ?? 'full', background: input.background ?? 'studio', pose: input.pose ?? 'current' } as const;
      return editor.takeViews({ ...options, views }).then((files) => ({ views: files, ...options }));
    }
    case 'export_model': {
      // Board A25: Export is the owner's; an agent asks first and sends confirm only after the owner said yes.
      if (input.confirm !== true) throw new Error('Exporting the character is the owner\'s choice: ask them, then send confirm: true.');
      const detail = (input.detail ?? 'full') as ExportDetail;
      if (!(EXPORT_DETAILS as readonly string[]).includes(detail)) throw new Error(`detail is ${EXPORT_DETAILS.join(', ')}.`);
      return editor.exportModel({ detail, face: input.with_face ?? true, clothes: input.with_clothes ?? true, idle: input.with_idle ?? true })
        .then((made) => ({ file: made.file, bytes: made.bytes, ...made.count, staysOnThisComputer: true }));
    }
    case 'export_project': {
      if (input.confirm !== true) throw new Error('Exporting the project is the owner\'s choice: ask them, then send confirm: true.');
      return editor.packProject().then((made) => ({ ...made, staysOnThisComputer: true }));
    }
    case 'measure': return measured(editor);
    case 'face': return faceOf(editor);
    case 'clothes': return clothesOf(editor);
    case 'clothes_set': {
      const next = withClothes(editor, input);
      editor.change(() => next);
      return clothesOf(editor, next);
    }
    case 'pose': return poseOf(editor);
    case 'pose_set': return setPose(editor, input);
    case 'pose_keep': {
      if (input.pose_name !== undefined && !input.pose_name.trim()) throw new Error('pose_name cannot be empty.');
      const id = keepNow(editor, { ...(input.pose_name ? { name: input.pose_name.trim().slice(0, 60) } : {}), ...(input.keep_face !== undefined ? { face: input.keep_face } : {}) });
      return { ...poseOf(editor), kept_now: id };
    }
    case 'pose_forget': {
      const pose = editor.recipe.poses.find((one) => one.id === input.pose_id);
      if (!pose) throw new Error(`No kept pose "${input.pose_id ?? ''}". Ask pose for the list.`);
      if (input.confirm !== true) throw new Error(`Forgetting "${pose.name}" cannot be undone from here: send confirm: true if the owner asked for it.`);
      editor.change((recipe) => withoutPose(recipe, pose.id));
      return { forgot: pose.name };
    }
    case 'motion_play': {
      const stage = editor.stage.current;
      if (!stage) throw new Error('The Avatar tab has no stage yet.');
      if (input.clip) {
        if (!stage.clips.includes(input.clip)) throw new Error(`Unknown move "${input.clip}". list_avatar_motions names them.`);
        releasePose();
        editor.play(input.clip);
      }
      if (input.speed !== undefined && (input.speed < 0.1 || input.speed > 3)) throw new Error('speed goes from 0.1 to 3.');
      const now = stage.playback();
      if (input.speed !== undefined || input.reverse !== undefined) stage.setPlayback(input.speed ?? now.speed, input.reverse ?? now.reverse);
      if (input.time !== undefined) { stage.setPaused(true); stage.setClipTime(Math.max(0, input.time)); }
      if (input.paused !== undefined) stage.setPaused(input.paused);
      return poseOf(editor).playback ?? { playing: null };
    }
    case 'face_track': {
      const move = input.clip ?? editor.stage.current?.playback().move;
      if (!move) throw new Error('Name the move (clip) or play one first.');
      if (input.face_keys === undefined) return { move, face_track: editor.recipe.faceTracks[move] ?? [] };
      const keys = input.face_keys === null ? null : input.face_keys.map((key) => {
        const parsed = FaceKey.safeParse(key);
        if (!parsed.success) throw new Error(`A face key is {at: 0..1, face: ${POSE_FACES.join('|')}}.`);
        return parsed.data;
      });
      if (keys && keys.length > 16) throw new Error('A face track has at most 16 keys.');
      editor.change((recipe) => withFaceTrack(recipe, move, keys));
      return { move, face_track: keys ?? [] };
    }
    case 'clothes_check': {
      const stage = editor.stage.current;
      if (!stage) throw new Error('The Avatar tab has no stage yet.');
      const result = stage.checkFit();
      return { fits: result.every((r) => r.fits), moves: result };
    }
    case 'hair': return hairOf(editor);
    case 'hair_set': {
      const next = withHair(editor, input);
      editor.change(() => next);
      return hairOf(editor, next);
    }
    case 'skin': return skinOf(editor);
    case 'skin_set': {
      const next = withSkin(editor, input);
      editor.change(() => next);
      return skinOf(editor, next);
    }
    case 'face_point': {
      const mm = headMm(editor);
      if (!mm) throw new Error('This body has no modelled face to move points on; use set shape.face on our generated body.');
      if (!input.point) throw new Error('Send point: a name from face namedPoints, an own point id, or new (with u and v).');
      const id = input.point === 'new' ? newPointId(editor.recipe) : input.point;
      const start = facePointOf(editor.recipe, id) ?? (input.point === 'new' ? { id, u: 0, v: 0, move: [0, 0, 0] as [number, number, number], turn: 0, size: 1, reach: 0.08, pinned: false, both: true } : null);
      if (!start) throw new Error(`No face point ${input.point}; call face for the names.`);
      if (input.point === 'new' && (input.u === undefined || input.v === undefined)) throw new Error('A new point needs u (across, half eye widths) and v (up from the eyes, head heights).');
      const next = {
        ...start,
        ...(input.u !== undefined ? { u: input.u } : {}),
        ...(input.v !== undefined ? { v: input.v } : {}),
        ...(input.move_mm ? { move: input.move_mm.map((n) => n / mm) as [number, number, number] } : {}),
        ...(input.turn !== undefined ? { turn: input.turn } : {}),
        ...(input.scale !== undefined ? { size: input.scale } : {}),
        ...(input.reach_mm !== undefined ? { reach: input.reach_mm / mm } : {}),
        ...(input.pinned !== undefined ? { pinned: input.pinned } : {}),
        ...(input.both !== undefined ? { both: input.both } : {}),
      };
      editor.change((r: CharacterRecipe) => withFacePoint(r, next));
      const r1 = (n: number) => Math.round(n * 10) / 10;
      return { point: id, label: facePointLabel(id), move_mm: next.move.map((n) => r1(n * mm)), turn: next.turn, scale: next.size, reach_mm: r1(next.reach * mm), pinned: next.pinned, both: next.both };
    }
    case 'face_point_reset': {
      if (!input.point) throw new Error('Send point.');
      editor.change((r: CharacterRecipe) => withoutFacePoint(r, input.point!));
      return { reset: input.point };
    }
    case 'face_clear': editor.change((r: CharacterRecipe) => ({ ...r, shape: { ...r.shape, face: {}, facePoints: [] } })); return { face: 'as made' };
    case 'face_try': {
      const name = input.face_expression ?? 'neutral';
      if (!FACE_EXPRESSION_NAMES.includes(name)) throw new Error(`Send face_expression: one of ${FACE_EXPRESSION_NAMES.join(', ')}.`);
      const stage = editor.stage.current;
      if (!stage) throw new Error('The stage is not ready yet.');
      if (!editor.info?.contract.arkit) throw new Error('This body has no face shapes; use expression (smile, angry, sad, surprised, thinking) instead.');
      const strength = Math.max(0, Math.min(1, input.strength ?? 0.7));
      stage.setFaceShapes(name === 'neutral' && !input.gaze ? null : expressionWeights(name, strength, input.gaze ?? [0, 0]));
      return { trying: name, strength, gaze: input.gaze ?? [0, 0], note: 'Shown on the Avatar tab only; not saved with the character.' };
    }
    case 'blink': {
      const stage = editor.stage.current;
      if (!stage || !editor.info?.contract.arkit) throw new Error('This body has no face shapes to blink with.');
      if (faceTry) clearTimeout(faceTry);
      stage.setFaceShapes({ eyeBlinkLeft: 1, eyeBlinkRight: 1 });
      faceTry = setTimeout(() => { stage.setFaceShapes(null); faceTry = null; }, 180);
      return { blinked: true };
    }
    case 'say': {
      const text = (input.line ?? '').trim();
      if (!text) throw new Error('Send line: the words to show on the mouth.');
      const stage = editor.stage.current;
      if (!stage) throw new Error('The stage is not ready yet.');
      const cues = textMouthCues(text);
      for (const cue of cues) setTimeout(() => stage.setMouth(cue.shape), cue.at * 1000);
      return { saying: text, seconds: Math.round(cues[cues.length - 1]!.at * 100) / 100, speech: editor.info?.contract.speech ?? 'none', note: 'The mouth only, without sound; the Voice tab speaks with a voice.' };
    }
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
    case 'batch': return runBatch(editor, input);
    case 'undo': if (!editor.undo()) throw new Error('Nothing to undo on the character.'); return { undone: true };
    case 'redo': if (!editor.redo()) throw new Error('Nothing to redo on the character.'); return { redone: true };
  }
}
