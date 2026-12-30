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

/** A host that shows the open world as a live wallpaper: what its button in the top bar shows and does. */
export interface StudioWallpaperBar { running: boolean; choosing: boolean; busy: boolean; unavailable?: string; choose(): void; update(): void; stop(): void }

export interface StudioHost {
  /** The button beside Test world; `Button` comes from the host package. */
  wallpaper?: { bar: StudioWallpaperBar; Button: (props: { bar: StudioWallpaperBar; className: string }) => ReactNode };
  /** The tab Live wallpaper: shown only when the host package has something for it. */
  wallpaperPanel?: () => ReactNode;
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
    list(): Promise<Array<{ avatar: string; name: string; recipe: unknown; savedAt: number }>>;
    save(entry: { avatar?: string; name: string; recipe: import('@genvr/contracts').CharacterRecipe; cover?: string }): Promise<{ avatar: string; created: boolean }>;
    undo(avatar: string): Promise<{ avatar: string; forgotten: boolean }>;
  };
  characterLook?: (look: AvatarLook) => void;
  presentationStage?: (stage: CharacterStage | null) => void;
  presentationInfo?: () => string;
  presentAvatar?: (event: AvatarPresentationEvent) => string | null;
  catalog?: { list(): Promise<StoreEntry[]> };
  model?: ChatModel;
  /** A host's own chat (board W1): the open place, its folder and who answers. */
  chat?: import('./studio-chat').StudioChatPanel;
  /** Gives one finished film to the host's content planner. */
  sendFilm?: (film: Blob, name: string) => void;
  leave?: () => void;
  settings?: () => void;
}
const Context = createContext<StudioHost>({ platform: true });
export function StudioHostProvider({ value, children }: { value: StudioHost; children: ReactNode }) {
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export const useStudioHost = () => useContext(Context);
