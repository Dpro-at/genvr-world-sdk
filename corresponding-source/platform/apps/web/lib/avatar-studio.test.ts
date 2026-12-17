import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_CHARACTER_RECIPE, NORMAL_CHARACTER_SHAPE, type CharacterRecipe } from '@genvr/contracts';
import { avatarStudioBridge, runAvatarStudio } from './avatar-studio';
import type { CharacterEditor } from '../components/studio/character-editor/use-character-editor';

function fakeEditor() {
  const editor = {
    recipe: DEFAULT_CHARACTER_RECIPE as CharacterRecipe, view: 'normal', shading: 'smooth', clip: 'Idle', info: null, saved: [],
    load: vi.fn((r: CharacterRecipe) => { editor.recipe = r; }), change: vi.fn((f: (r: CharacterRecipe) => CharacterRecipe) => { editor.recipe = f(editor.recipe); }),
    setView: vi.fn(), setShading: vi.fn(), play: vi.fn(), save: vi.fn(), exportJson: () => JSON.stringify(editor.recipe),
    undo: vi.fn(() => true), redo: vi.fn(() => false),
    stage: { current: { presentExpression: vi.fn(() => true) } },
  };
  return editor;
}

describe('avatar_studio (AV-01)', () => {
  it('refuses without the Avatar tab', () => {
    expect(() => runAvatarStudio({ action: 'inspect' })).toThrow(/Avatar tab/);
  });
  it('merges muscle, fat and face parts, checks the recipe, sets views and expressions', () => {
    const editor = fakeEditor();
    const off = avatarStudioBridge.register(editor as never);
    runAvatarStudio({ action: 'set', recipe: { shape: { muscle: 0.4, muscles: { chest: 0.5 }, face: { eyeSize: 0.2 } }, colors: { top: '#6855c9' } } });
    expect(editor.recipe.shape.muscle).toBe(0.4);
    expect(editor.recipe.shape.muscles.chest).toBe(0.5);
    expect(editor.recipe.shape.height).toBe(NORMAL_CHARACTER_SHAPE.height);
    expect(editor.recipe.colors.top).toBe('#6855c9');
    expect(() => runAvatarStudio({ action: 'set', recipe: { shape: { muscle: 5 } } })).toThrow(/refused/);
    runAvatarStudio({ action: 'view', view: 'muscles' });
    expect(editor.setView).toHaveBeenCalledWith('muscles');
    runAvatarStudio({ action: 'expression', expression: 'smile' });
    expect(editor.stage.current.presentExpression).toHaveBeenCalledWith('smile');
    runAvatarStudio({ action: 'reset_shape' });
    expect(editor.recipe.shape).toEqual(NORMAL_CHARACTER_SHAPE);
    off();
  });
  it('steps through the character edits and says when there is nothing to redo', () => {
    const editor = fakeEditor();
    const off = avatarStudioBridge.register(editor as unknown as CharacterEditor);
    expect(runAvatarStudio({ action: 'undo' })).toEqual({ undone: true });
    expect(() => runAvatarStudio({ action: 'redo' })).toThrow(/Nothing to redo/);
    off();
  });
  it('AV19: save goes into a host library (a new version each time) and undo_save is its Undo', async () => {
    const editor = { ...fakeEditor(), savedIn: 'In your Girru avatar library', save: vi.fn(async () => ({ name: 'Hero', created: true })), undoSave: vi.fn(async () => true) };
    const off = avatarStudioBridge.register(editor as unknown as CharacterEditor);
    await expect(runAvatarStudio({ action: 'save' })).resolves.toEqual({ saved: editor.recipe.name, savedIn: 'In your Girru avatar library', newItem: true });
    await expect(runAvatarStudio({ action: 'undo_save' })).resolves.toEqual({ undone: 'save' });
    editor.undoSave.mockResolvedValueOnce(false);
    await expect(runAvatarStudio({ action: 'undo_save' })).rejects.toThrow(/No save to undo/);
    off();
  });
  it('A25b: an agent cannot choose the characters folder; versions and open_version use the folder', async () => {
    const editor = { ...fakeEditor(), savedIn: 'Saved in your Characters folder on this computer', folder: { folder: null, suggested: '/home/me/Documents/GenVR/Characters' },
      save: vi.fn(async () => ({ name: 'Hero', created: true })),
      versions: vi.fn(async () => [{ version: '1797500000000-saved', savedAt: 1797500000000, kind: 'saved', current: true }]),
      openVersion: vi.fn(async () => {}) };
    const off = avatarStudioBridge.register(editor as unknown as CharacterEditor);
    expect(() => runAvatarStudio({ action: 'save' })).toThrow(/owner has not chosen/);
    expect(editor.save).not.toHaveBeenCalled();
    expect(runAvatarStudio({ action: 'inspect' })).toMatchObject({ charactersFolder: expect.stringMatching(/not chosen/) });
    editor.folder = { folder: '/home/me/Documents/GenVR/Characters', suggested: '/home/me/Documents/GenVR/Characters' } as never;
    await expect(runAvatarStudio({ action: 'save' })).resolves.toMatchObject({ newItem: true });
    await expect(runAvatarStudio({ action: 'versions', character: 'hero-abc123' })).resolves.toMatchObject({ versions: [{ kind: 'saved', current: true }] });
    await expect(runAvatarStudio({ action: 'open_version', character: 'hero-abc123', version: '1797500000000-saved', copy: true })).resolves.toEqual({ opened: '1797500000000-saved', asCopy: true });
    expect(editor.openVersion).toHaveBeenCalledWith('hero-abc123', '1797500000000-saved', true);
    expect(() => runAvatarStudio({ action: 'open_version', character: 'hero-abc123' })).toThrow(/Send character and version/);
    off();
  });

  it('A25b: cover takes a new picture with the chosen camera, studio background by default', async () => {
    const editor = { ...fakeEditor(), takeCover: vi.fn(async () => {}) };
    const off = avatarStudioBridge.register(editor as unknown as CharacterEditor);
    await expect(runAvatarStudio({ action: 'cover', framing: 'face' })).resolves.toMatchObject({ framing: 'face', background: 'studio', pose: 'current' });
    expect(editor.takeCover).toHaveBeenCalledWith({ framing: 'face', background: 'studio', pose: 'current' });
    off();
  });
  it('A31: an agent reads sizes in cm, sets one with a pin, applies a build', () => {
    const editor = { ...fakeEditor(), sizes: { height: 1.8, waist: 0.84 }, setSize: vi.fn(() => []), pinSize: vi.fn(), clearPins: vi.fn(), resetSize: vi.fn(), applyBuild: vi.fn() };
    const off = avatarStudioBridge.register(editor as unknown as CharacterEditor);
    const read = runAvatarStudio({ action: 'measure' }) as { groups: Array<{ title: string; sizes: Record<string, number | null> }> };
    expect(read.groups[0]).toEqual({ title: 'Whole body', sizes: { height: 180 } });
    expect(read.groups.find((g) => g.title === 'Lower torso')?.sizes.waist).toBe(84);
    expect(runAvatarStudio({ action: 'set_size', size: 'waist', cm: 80, pin: true })).toMatchObject({ set: 'waist', cm: 80 });
    expect(editor.pinSize).toHaveBeenCalledWith('waist', true);
    expect(editor.setSize).toHaveBeenCalledWith('waist', 0.8);
    expect(() => runAvatarStudio({ action: 'set_size', size: 'waist' })).toThrow(/cm/);
    expect(() => runAvatarStudio({ action: 'pin' })).toThrow(/size/);
    runAvatarStudio({ action: 'build', build: 'heavy' });
    expect(editor.applyBuild).toHaveBeenCalledWith('heavy');
    off();
  });
  it('moves face points in mm, mirrors them, tries expressions and says a line (A35–A37)', () => {
    const editor = fakeEditor();
    const setFaceShapes = vi.fn(), setMouth = vi.fn();
    Object.assign(editor.stage.current, { facePoints: () => ({ frame: { height: 0.25 }, points: [] }), setFaceShapes, setMouth });
    (editor as { info: unknown }).info = { contract: { arkit: 52, speech: 'jaw' } };
    const off = avatarStudioBridge.register(editor as unknown as CharacterEditor);
    runAvatarStudio({ action: 'face_point', point: 'noseTip', move_mm: [0, -2.5, 5] });
    const tip = editor.recipe.shape.facePoints.find((p) => p.id === 'noseTip')!;
    expect(tip.move[1]).toBeCloseTo(-0.01, 4);
    expect(tip.move[2]).toBeCloseTo(0.02, 4);
    const read = runAvatarStudio({ action: 'face' }) as { points: Array<{ point: string; move_mm: number[] }>; headHeightMm: number };
    expect(read.headHeightMm).toBe(250);
    expect(read.points[0]!.move_mm).toEqual([0, -2.5, 5]);
    // A named point back at rest leaves the recipe.
    runAvatarStudio({ action: 'face_point', point: 'noseTip', move_mm: [0, 0, 0] });
    expect(editor.recipe.shape.facePoints).toHaveLength(0);
    runAvatarStudio({ action: 'face_point', point: 'new', u: 0.8, v: -0.3, move_mm: [1, 0, 0] });
    expect(editor.recipe.shape.facePoints[0]!.id).toBe('p1');
    expect(() => runAvatarStudio({ action: 'face_point', point: 'new', move_mm: [1, 0, 0] })).toThrow(/u .*v/);
    runAvatarStudio({ action: 'face_clear' });
    expect(editor.recipe.shape.facePoints).toEqual([]);
    runAvatarStudio({ action: 'face_try', face_expression: 'smile', strength: 0.5 });
    expect(setFaceShapes.mock.calls.at(-1)![0].mouthSmileLeft).toBeCloseTo(0.4, 5);
    const said = runAvatarStudio({ action: 'say', line: 'Hello' }) as { seconds: number };
    expect(said.seconds).toBeGreaterThan(0);
    off();
  });
  it('sets skin tone, eyes and makeup by what the body takes (A21)', () => {
    const editor = fakeEditor();
    const off = avatarStudioBridge.register(editor as never);
    let kind: 'texture' | 'blocks' = 'texture';
    Object.assign(editor.stage.current, { skinPaint: () => ({ kind, painted: true }) });
    expect(runAvatarStudio({ action: 'skin' })).toMatchObject({ skin: 'as made', eyes: 'as made' });
    runAvatarStudio({ action: 'skin_set', tone_step: 7, undertone: 'cool', eye_color: 'blue', lips: { amount: 0.4 }, finish: 'matte' });
    expect(editor.recipe.colors).toMatchObject({ retoneSkin: true, eyes: '#3f6ea8' });
    expect(editor.recipe.colors.skin).toMatch(/^#[0-9a-f]{6}$/);
    expect(editor.recipe.makeup).toMatchObject({ finish: 'matte', lips: { color: '#b4555a', amount: 0.4 } });
    runAvatarStudio({ action: 'skin_set', lips: null, skin_color: 'as made', eye_color: 'as made' });
    expect(editor.recipe.makeup.lips).toBeUndefined();
    expect(editor.recipe.colors).toMatchObject({ retoneSkin: false, eyes: '' });
    expect(() => runAvatarStudio({ action: 'skin_set', tone_step: 11 })).toThrow(/1 \(very light\) to 10/);
    kind = 'blocks';
    expect(() => runAvatarStudio({ action: 'skin_set', eye_color: 'green' })).toThrow(/no eyes/);
    expect(() => runAvatarStudio({ action: 'skin_set', blush: { amount: 0.3 } })).toThrow(/own picture/);
    runAvatarStudio({ action: 'skin_set', skin_color: '#8b5242' });
    expect(editor.recipe.colors.skin).toBe('#8b5242');
    off();
  });
  it('sets hairstyle, length, colour, brows and beard by what the body takes (A22)', () => {
    const editor = fakeEditor();
    const off = avatarStudioBridge.register(editor as never);
    let kind: 'cards' | 'colour' = 'cards';
    Object.assign(editor.stage.current, { hairKind: () => ({ kind, grown: true, ownHair: true }) });
    expect(runAvatarStudio({ action: 'hair' })).toMatchObject({ hair: 'as made', brows: 'as made', beard: 'as made' });
    runAvatarStudio({ action: 'hair_set', hair_style: 'braids', hair_length: 1.2, hair_tips: 0.3, hair_color: 'auburn', brows: 'arched', beard: 'goatee' });
    expect(editor.recipe.hairdo).toMatchObject({ style: 'braids', length: 1.2, tips: 0.3, brows: 'arched', beard: 'goatee' });
    expect(editor.recipe.colors.hair).toBe('#7a3a22');
    runAvatarStudio({ action: 'hair_set', hair_style: 'as made', beard: 'none' });
    expect(editor.recipe.hairdo).toMatchObject({ style: 'own', beard: 'none' });
    expect(() => runAvatarStudio({ action: 'hair_set', hair_style: 'mohawk' })).toThrow(/Unknown hairstyle/);
    expect(() => runAvatarStudio({ action: 'hair_set', hair_color: 'teal' })).toThrow(/#rrggbb/);
    kind = 'colour';
    expect(() => runAvatarStudio({ action: 'hair_set', hair_style: 'long' })).toThrow(/modelled head/);
    runAvatarStudio({ action: 'hair_set', hair_color: '#112233' });
    expect(editor.recipe.colors.hair).toBe('#112233');
    off();
  });
  it('A52: offers "from_own" for a body with its own hair, makes it ours, says when nothing was found', () => {
    const editor = fakeEditor();
    const off = avatarStudioBridge.register(editor as never);
    let fromOwn: boolean | undefined;
    Object.assign(editor.stage.current, { hairKind: () => ({ kind: 'cards', grown: true, ownHair: true, ...(fromOwn === undefined ? {} : { fromOwn }) }) });
    expect(runAvatarStudio({ action: 'hair' })).toMatchObject({ offer: expect.stringMatching(/from_own/) });
    runAvatarStudio({ action: 'hair_set', hair_style: 'from own', hair_length: 0.8 });
    expect(editor.recipe.hairdo).toMatchObject({ style: 'from_own', length: 0.8 });
    fromOwn = true;
    expect(runAvatarStudio({ action: 'hair' })).toMatchObject({ hair: 'from_own', made: true });
    fromOwn = false;
    expect(runAvatarStudio({ action: 'hair' })).toMatchObject({ made: false, reason: expect.stringMatching(/stays/) });
    off();
  });
  it('dresses by slot or ready outfit, takes off on any body, and runs the fit check (A23)', () => {
    const editor = fakeEditor();
    const off = avatarStudioBridge.register(editor as never);
    let kind: 'made' | 'colours' = 'made';
    const check = [{ move: 'Idle', fits: true, spots: [] }, { move: 'Walk', fits: false, spots: ['left knee through the cloth (3 cm)'] }];
    Object.assign(editor.stage.current, { clothesKind: () => ({ kind, missing: [] }), checkFit: () => check });
    expect(runAvatarStudio({ action: 'clothes' })).toMatchObject({ wearing: { top: null, hat: null } });
    runAvatarStudio({ action: 'clothes_set', outfit: 'office' });
    expect(editor.recipe.outfit.outer?.style).toBe('jacket');
    runAvatarStudio({ action: 'clothes_set', wear_slot: 'outer', garment: 'thobe', garment_color: '#F4F1EA', fit: 'loose', garment_length: 1.1 });
    expect(editor.recipe.outfit.outer).toMatchObject({ style: 'thobe', color: '#f4f1ea', fit: 'loose', length: 1.1, hidden: false });
    runAvatarStudio({ action: 'clothes_set', wear_slot: 'top', shown: false });
    expect(editor.recipe.outfit.top?.hidden).toBe(true);
    runAvatarStudio({ action: 'clothes_set', wear_slot: 'top', garment: null });
    expect(editor.recipe.outfit.top).toBeUndefined();
    expect(() => runAvatarStudio({ action: 'clothes_set', wear_slot: 'hat', garment: 'tee' })).toThrow(/Unknown hat/);
    expect(() => runAvatarStudio({ action: 'clothes_set', wear_slot: 'glasses', fit: 'loose' })).toThrow(/Nothing is worn as glasses/);
    expect(() => runAvatarStudio({ action: 'clothes_set', garment: 'tee' })).toThrow(/wear_slot/);
    expect(() => runAvatarStudio({ action: 'clothes_set', outfit: 'party' })).toThrow(/Unknown outfit/);
    expect(runAvatarStudio({ action: 'clothes_check' })).toEqual({ fits: false, moves: check });
    kind = 'colours';
    expect(() => runAvatarStudio({ action: 'clothes_set', outfit: 'casual' })).toThrow(/mesh body/);
    runAvatarStudio({ action: 'clothes_set', outfit: 'none' });
    expect(editor.recipe.outfit).toEqual({});
    off();
  });
  it('A24: ready poses, joint angles, kept frames, playback and face tracks', () => {
    const editor = fakeEditor();
    const stage = {
      clips: ['Idle', 'Wave'],
      state: { move: 'Wave', speed: 1, reverse: false, paused: false, time: 0.7, duration: 2 },
      playback: () => ({ ...stage.state }),
      setPlayback: vi.fn((speed: number, reverse: boolean) => Object.assign(stage.state, { speed, reverse })),
      setPaused: vi.fn((paused: boolean) => { stage.state.paused = paused; }),
      setClipTime: vi.fn((time: number) => { stage.state.time = time; }),
      keepFrame: () => ({ frame: { bones: { RightArm: [0, 0, 0.38, 0.92] }, root: [0, 0, 0] }, face: 'smile', move: 'Wave', time: 0.7 }),
    };
    Object.assign(editor.stage.current, stage);
    const off = avatarStudioBridge.register(editor as never);
    expect(runAvatarStudio({ action: 'pose' })).toMatchObject({ on_body: 'move', kept: [], playback: { move: 'Wave' } });
    const kept = runAvatarStudio({ action: 'pose_keep', pose_name: 'Wave hello' }) as { kept_now: string };
    expect(editor.recipe.poses).toHaveLength(1);
    expect(editor.recipe.poses[0]).toMatchObject({ id: kept.kept_now, name: 'Wave hello', face: 'smile', from: { move: 'Wave', time: 0.7 } });
    runAvatarStudio({ action: 'pose_keep', keep_face: false });
    expect(editor.recipe.poses[1]!.face).toBeUndefined();
    const posed = runAvatarStudio({ action: 'pose_set', ready_pose: 'wave', pose_strength: 0.5 }) as { on_body: string; angles: Record<string, number> };
    expect(posed.on_body).toBe('pose');
    expect(posed.angles['R.arm.up']).toBeGreaterThan(0);
    const stopped = runAvatarStudio({ action: 'pose_set', angles: { 'R.elbow.bend': 200 } }) as { stopped: string[]; angles: Record<string, number> };
    expect(stopped.stopped).toContain('R.elbow.bend');
    expect(stopped.angles['R.elbow.bend']).toBeLessThanOrEqual(160);
    expect(() => runAvatarStudio({ action: 'pose_set', angles: { 'tail.wag': 5 } })).toThrow(/not a joint angle/);
    expect(() => runAvatarStudio({ action: 'pose_set', ready_pose: 'dab' })).toThrow(/Unknown ready pose/);
    expect(() => runAvatarStudio({ action: 'pose_set' })).toThrow(/Send ready_pose/);
    runAvatarStudio({ action: 'pose_keep' });
    expect(editor.recipe.poses[2]!.sliders).toBeDefined();
    expect(runAvatarStudio({ action: 'pose_set', release: true })).toMatchObject({ on_body: 'move' });
    expect(() => runAvatarStudio({ action: 'pose_forget', pose_id: kept.kept_now })).toThrow(/confirm: true/);
    runAvatarStudio({ action: 'pose_forget', pose_id: kept.kept_now, confirm: true });
    expect(editor.recipe.poses).toHaveLength(2);
    runAvatarStudio({ action: 'motion_play', speed: 0.5, reverse: true, time: 1.2 });
    expect(stage.setPlayback).toHaveBeenLastCalledWith(0.5, true);
    expect(stage.state).toMatchObject({ paused: true, time: 1.2 });
    expect(() => runAvatarStudio({ action: 'motion_play', clip: 'Moonwalk' })).toThrow(/Unknown move/);
    runAvatarStudio({ action: 'face_track', face_keys: [{ at: 0.85, face: 'surprised' }, { at: 0.4, face: 'smile' }] });
    expect(editor.recipe.faceTracks.Wave).toEqual([{ at: 0.4, face: 'smile' }, { at: 0.85, face: 'surprised' }]);
    expect(() => runAvatarStudio({ action: 'face_track', face_keys: [{ at: 0.5, face: 'bored' }] })).toThrow(/face key/);
    runAvatarStudio({ action: 'face_track', face_keys: null });
    expect(editor.recipe.faceTracks).toEqual({});
    off();
  });
  it('takes the four views, and exports a model or the project only after the owner said yes (A25)', async () => {
    const editor = {
      ...fakeEditor(),
      takeViews: vi.fn(async () => ['nilo-abcdef/views/front-full.png']),
      exportModel: vi.fn(async () => ({ file: 'nilo-abcdef/export/nilo-light.glb', bytes: 900, count: { bones: 52, triangles: 3000, faceShapes: 52, meshes: 1, move: 'Idle' } })),
      packProject: vi.fn(async () => ({ file: 'nilo-abcdef/export/nilo.zip', bytes: 2000, files: ['nilo.character.json'] })),
    };
    const off = avatarStudioBridge.register(editor as unknown as CharacterEditor);
    expect(await runAvatarStudio({ action: 'views', views: ['front'] })).toMatchObject({ views: ['nilo-abcdef/views/front-full.png'], framing: 'full' });
    expect(() => runAvatarStudio({ action: 'views', views: ['top'] as never })).toThrow(/Views are/);
    expect(() => runAvatarStudio({ action: 'export_model', detail: 'light' })).toThrow(/owner's choice/);
    expect(() => runAvatarStudio({ action: 'export_model', detail: 'tiny' as never, confirm: true })).toThrow(/detail is/);
    expect(editor.exportModel).not.toHaveBeenCalled();
    expect(await runAvatarStudio({ action: 'export_model', detail: 'light', with_face: false, confirm: true })).toMatchObject({ bones: 52, staysOnThisComputer: true });
    expect(editor.exportModel).toHaveBeenCalledWith({ detail: 'light', face: false, clothes: true, idle: true });
    expect(() => runAvatarStudio({ action: 'export_project' })).toThrow(/owner's choice/);
    expect(await runAvatarStudio({ action: 'export_project', confirm: true })).toMatchObject({ file: 'nilo-abcdef/export/nilo.zip', staysOnThisComputer: true });
    off();
  });
  it('makes many characters from a list of recipes: a dry run checks, the real run needs the owner\'s yes (P9)', async () => {
    const base = fakeEditor();
    const saved: Array<{ id: string; savedAt: number; recipe: CharacterRecipe; cover?: string }> = [{ id: 'old-abcdef', savedAt: 1, recipe: { ...DEFAULT_CHARACTER_RECIPE, name: 'Old' } }];
    let off = () => {};
    const editor: Record<string, unknown> = {
      ...base, saved, folder: { folder: '/x', suggested: '/x' },
      load: vi.fn((r: CharacterRecipe) => { editor.recipe = r; off(); off = avatarStudioBridge.register({ ...editor } as unknown as CharacterEditor); }),
      save: vi.fn(async () => { const recipe = editor.recipe as CharacterRecipe; saved.push({ id: `${recipe.name.toLowerCase()}-abcdef`, savedAt: 2, recipe, cover: 'data:image/png;base64,AA' }); return { name: recipe.name, created: true }; }),
    };
    off = avatarStudioBridge.register(editor as unknown as CharacterEditor);
    const first = editor.recipe as CharacterRecipe;
    const recipes = [{ ...DEFAULT_CHARACTER_RECIPE, name: 'Nilo' }, { ...DEFAULT_CHARACTER_RECIPE, name: 'Old' }, { ...DEFAULT_CHARACTER_RECIPE, name: 'Nilo' }, { name: 'Broken', shape: 'tall' }];
    const dry = await runAvatarStudio({ action: 'batch', recipes, dry_run: true }) as { ready: number; refused: number; recipes: Array<{ ok: boolean; error?: string }> };
    expect(dry).toMatchObject({ dryRun: true, ready: 1, refused: 3 });
    expect(dry.recipes[1]!.error).toMatch(/already one of your characters/);
    expect(dry.recipes[2]!.error).toMatch(/twice/);
    expect(editor.save).not.toHaveBeenCalled();
    await expect(Promise.resolve().then(() => runAvatarStudio({ action: 'batch', recipes }))).rejects.toThrow(/owner's choice/);
    await expect(Promise.resolve().then(() => runAvatarStudio({ action: 'batch', recipes: Array.from({ length: 21 }, () => recipes[0]) }))).rejects.toThrow(/At most 20/);
    const made = await runAvatarStudio({ action: 'batch', recipes, confirm: true }) as { made: number; refused: number; recipes: Array<{ name: string; ok: boolean; avatar?: string; cover?: boolean }>; openAgain: string };
    expect(made).toMatchObject({ made: 1, refused: 3, openAgain: first.name });
    expect(made.recipes[0]).toMatchObject({ name: 'Nilo', ok: true, avatar: 'nilo-abcdef', cover: true });
    expect(editor.save).toHaveBeenCalledTimes(1);
    expect((avatarStudioBridge.get() as unknown as { recipe: CharacterRecipe }).recipe).toBe(first);
    off();
  }, 10000);
});
