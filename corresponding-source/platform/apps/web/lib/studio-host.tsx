'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { CharacterStage } from '@genvr/runtime/character';
import type { StoreEntry } from './store-items';
import type { AvatarLook } from '@genvr/contracts';
import type { AvatarPresentationEvent } from '@genvr/assistant';
import type { ChatModel } from '@genvr/assistant';

/** One voice of the host's voice library; `ready` marks a ready-made language voice (not one the owner made). */
/** kind (A16d): mine = made or copied by the owner, ready = an engine's own voice, example = a language example. */
export interface StudioVoice { id: string; name: string; language?: string; voiceType?: string; model?: string; ready: boolean; kind?: 'mine' | 'ready' | 'example' }
export interface StudioVoicePicker {
  /** The library's voices and the one the target avatar uses now ('' when none). */
  list(target: string): Promise<{ voices: StudioVoice[]; current: string }>;
  use(target: string, voiceId: string): Promise<void>;
  preview(target: string, voiceId: string): Promise<void>;
  speak(target: string, voice: StudioVoice, text: string, language: string): Promise<void>;
  /** Opens the host's voice settings (make, copy, engines, files). */
  openSettings(): void;
}

export interface StudioHost {
  platform: boolean;
  avatarVoice?: import('@genvr/assistant').AssistantHost['avatarVoice'];
  userAvatarLibrary?: import('@genvr/assistant').AssistantHost['userAvatarLibrary'];
  /** The host picks characters in its own window (My character › Change), so the Look tab shows no body tiles. */
  hostPicker?: boolean;
  userAvatarControls?: (section: 'characters' | 'motions', search?: string, onSelfBody?: (id: `user.${string}` | 'classic') => void, target?: string) => ReactNode;
  presentationControls?: (section: 'motions' | 'expressions' | 'effects' | 'notifications' | 'cards', search?: string, target?: string) => ReactNode;
  /** The avatars moves can play on (ITEMS-I4): the user's own avatar is always "self". */
  presentationTargets?: () => Array<{ id: string; name: string }>;
  presentationOverlay?: () => ReactNode;
  characterBody?: (change: (id: import('@genvr/contracts').BodyId) => void) => () => void;
  shareStudio?: import('@genvr/assistant').AssistantHost['shareStudio'];
  share?: () => void;
  avatarLive?: () => void;
  /** Opens the Avatar voice window (voice library, clone, models); the Avatar tab's Voice tab uses it. */
  openVoice?: () => void;
  /**
   * A16: a host with its own voice settings (Girru) makes the Voice tab a picker of its voice library: one list,
   * click = this avatar uses the voice, with a link to the host's voice settings for making or copying voices.
   */
  voicePicker?: StudioVoicePicker;
  characterRecipe?: (recipe: import('@genvr/contracts').CharacterRecipe) => void;
  /** A host's own avatar library (Girru): Save in the avatar editor writes there, a new version each time, with Undo. */
  characterLibrary?: {
    source: string;
    list(): Promise<Array<{ avatar: string; name: string; recipe: unknown; savedAt: number; cover?: string; versions?: number }>>;
    save(entry: { avatar?: string; name: string; recipe: import('@genvr/contracts').CharacterRecipe; cover?: string; kind?: 'saved' | 'autosave' }): Promise<{ avatar: string; created: boolean }>;
    undo(avatar: string): Promise<{ avatar: string; forgotten: boolean }>;
    /** Board A25b: a library in a folder on this computer, chosen once by the owner (null until then). */
    folder?: { state(): Promise<{ folder: string | null; suggested: string }>; choose(folder: string): Promise<{ folder: string }> };
    /** Board A25b: every saved state of one character, newest first, and one of them. */
    versions?(avatar: string): Promise<Array<{ version: string; savedAt: number; kind: 'saved' | 'autosave'; current: boolean }>>;
    version?(avatar: string, version: string): Promise<{ version: string; savedAt: number; name: string; recipe: unknown }>;
    /** Board A25b Cover picture: a new picture for a saved character, without a new version. */
    cover?(avatar: string, cover: string): Promise<{ avatar: string }>;
    /** Board A25 Export character / Take pictures: a GLB (base64, sent in parts) or a view PNG kept in the character's own folder. */
    keep?(avatar: string, kind: 'model' | 'view', name: string, data: string, part?: { part: number; parts: number }): Promise<{ file: string; bytes: number }>;
    /** Board A25 project ZIP: recipe, cover, views and models of one character in one file in its folder. */
    pack?(avatar: string): Promise<{ file: string; bytes: number; files: string[] }>;
    /** Board A25 Show in folder (owner only): the character's folder, or the whole folder, in Finder / Explorer. */
    reveal?(avatar?: string): Promise<{ shown: boolean }>;
    /** Board A30 right-click Forget: out of the list, kept on disk; restore is its Undo. */
    forget?(avatar: string): Promise<{ avatar: string; kept: string }>;
    restore?(kept: string): Promise<{ avatar: string }>;
  };
  characterLook?: (look: AvatarLook) => void;
  presentationStage?: (stage: CharacterStage | null) => void;
  presentationInfo?: () => string;
  presentAvatar?: (event: AvatarPresentationEvent) => string | null;
  catalog?: { list(): Promise<StoreEntry[]> };
  model?: ChatModel;
  /** A host's own chat (board W1): the open place, its folder and who answers. */
  chat?: import('./studio-chat').StudioChatPanel;
  leave?: () => void;
  settings?: () => void;
}
const Context = createContext<StudioHost>({ platform: true });
export function StudioHostProvider({ value, children }: { value: StudioHost; children: ReactNode }) {
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export const useStudioHost = () => useContext(Context);
