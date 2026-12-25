import { CharacterRecipe } from '@genvr/contracts';
import type { CharacterStage } from '@genvr/runtime/character';
import { importUserAvatar } from './user-avatar-import';
import { UserAvatarSession } from './user-avatar-session';
import type { UserAvatarStorage } from '../src/user-avatar-library';

export interface AvatarFilePreviewOptions {
  /** The GLB or VRM bytes the host already holds (nothing is fetched). */
  data: ArrayBuffer;
  /** Shown nowhere; names the converted character. */
  name?: string;
  framing?: 'full' | 'bust' | 'face';
}
export interface AvatarFilePreview {
  /** GenVR's moves this character can play, by name (the same moves it uses in worlds). */
  readonly clips: readonly string[];
  play(clip: string): void;
  turnView(degrees: number): void;
  zoomView(factor: number): void;
  /** Shows the whole body, the upper half or the head, from the front. */
  frame(framing: 'full' | 'bust' | 'face'): void;
  dispose(): void;
}

/**
 * A host's preview of a 3D file before it becomes an avatar: GenVR converts it exactly as an import does (the
 * same skeleton check), wears it as a local body for this preview only and plays GenVR's own moves on it, so the
 * owner sees how it will move in worlds. Nothing is saved, uploaded or added to a library.
 */
export async function mountAvatarFilePreview(container: HTMLElement, options: AvatarFilePreviewOptions): Promise<AvatarFilePreview> {
  const file = new File([options.data], `${(options.name ?? 'Preview').replace(/[\\/]/g, ' ').slice(0, 100)}.glb`, { type: 'model/gltf-binary' });
  const assets = await importUserAvatar(file, 'character', [], false);
  const character = assets.find(asset => asset.metadata.kind === 'character');
  if (!character) throw new Error('This file has no rigged character.');
  const storage = { get: async (id: string) => (id === character.metadata.id ? character : undefined) } as unknown as UserAvatarStorage;
  const session = new UserAvatarSession(storage);
  let stage: CharacterStage | null = null;
  try {
    const look = await session.look(character.metadata.id);
    const { createCharacterStage } = await import('@genvr/runtime/character');
    stage = await createCharacterStage({ container, recipe: CharacterRecipe.parse({ body: look.body }), viewCube: false, forceWebGL: true });
    // Like the host's avatar pictures: no floor grid, the whole body from the front, centred.
    stage.setGrid(false); stage.lookFrom('front'); stage.frameAvatar(options.framing ?? 'full', 0.5);
  } catch (error) { stage?.dispose(); session.dispose(); throw error; }
  const made = stage;
  let disposed = false;
  return {
    clips: made.clips,
    play: clip => { if (!disposed && made.clips.includes(clip)) made.play(clip); },
    turnView: degrees => { if (!disposed) made.turnView(degrees); },
    zoomView: factor => { if (!disposed) made.zoomView(factor); },
    frame: framing => { if (!disposed) { made.lookFrom('front'); made.frameAvatar(framing, 0.5); } },
    dispose: () => { if (disposed) return; disposed = true; made.dispose(); session.dispose(); },
  };
}

/**
 * GenVR's character stage (one body, GenVR's lights and moves) for a host's still or moving avatar picture.
 * Loaded on first use; hosts call it by name instead of importing a build chunk, whose file name changes.
 */
export async function createCharacterStage(options: Parameters<typeof import('@genvr/runtime/character').createCharacterStage>[0]): Promise<CharacterStage> {
  return (await import('@genvr/runtime/character')).createCharacterStage(options);
}
