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
});
