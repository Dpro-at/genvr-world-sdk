import type { AvatarMotionLibrary } from './types/vendor/runtime/index.js';
import type { GenvrRuntime } from './types/vendor/runtime/index.js';
import type { AvatarPresentation } from './types/avatar-presentation.js';
import type { AvatarPresentationOptions } from './types/avatar-presentation.js';
import type { ChatModel } from './types/vendor/assistant/index.js';
import type { StudioStorage } from './types/studio-project.js';
import type { UserAvatarStorage } from './types/user-avatar-library.js';
import type { StudioAgent } from './types/studio-agents.js';
import type { StudioProject } from './types/studio-project.js';
import type { GenvrManifest } from './types/vendor/contracts/index.js';
export interface StudioCatalogItem { manifest: GenvrManifest; picture: string | null; caption: string | null; tags: string[]; }
export interface StudioOptions {
  /** `{id}` opens a saved Live, `{kit}` starts a new one from that look; an unknown look shows them all. */
  openLive?:boolean|{id:string}|{kit:string};
  liveHost?:{
   locale?: "ar"|"en";
   askLook?:(v:{id:string;name:string;kit:string;world:string;ink:string})=>void;
   change:(info:{id:string;name:string;kit:string;saved:boolean})=>void;
   obsControl?:boolean;
   obs?:(action:`program:${'Starting'|'Live'|'Guest'|'Break'|'Ending'}`|`show:${string}`|'status'|'ask_apply'|'ask_remove'|'cover')=>Promise<unknown>;
   register?:(execute:((operation:unknown)=>Promise<unknown>)|null)=>void;
  };
  liveStorage?: {
    manage?(id:string,action:"rename"|"duplicate"|"remove"|"restore",name?:string):Promise<unknown>;
    list():Promise<{id:string;name:string;kit:string}[]>;
    read(id:string):Promise<unknown>;
    write(record:{id:string;name:string;kit:string;design:unknown}):Promise<void>;
    remove(id:string):Promise<void>;
  };
 sharing?: import('./types/studio-sharing.js').StudioSharing; /** Publishes shared lab motions (board M14); without it a share is a local preview. */ motionSharing?: { publish(share: unknown, version: unknown): Promise<{ url?: string }>; unpublish(share: unknown): Promise<void> }; filmExample?: string | false; /** Board FL3: folder of the film looks' example films (`<look id>.genvrfilm`); false = start looks empty. Default `/film-looks/`. */ filmLookExamples?: string | false; liveBridge?: { url: string; token: string }; motionLibrary?: AvatarMotionLibrary; userLibrary?: false | { scope: string; storage?: UserAvatarStorage }; presentation?: AvatarPresentationOptions; storage?: StudioStorage; model?: ChatModel; forceWebGL?: boolean; initialProjectId?: string; agents?: (projectId: string) => Promise<StudioAgent[]>; catalog?: { list(): Promise<StudioCatalogItem[]>; asset(id: string): Promise<StudioProject['assets'][number]> };
  /**
   * A desktop host keeps the recordings of films as files in the folder of each work, so a long film or a series does
   * not have to fit in the browser. `project` is the Studio project's id; `get` gives null when the file is not there.
   */
  recordings?: { put(project: string, id: string, blob: Blob): Promise<void>; get(project: string, id: string): Promise<Blob | null>; list(project: string): Promise<string[]>; remove(project: string, id: string): Promise<void> };
  /** Told which world is open (on open, tab change, rename), so a host's own chat knows the place. */
  onContext?: (context: StudioContext) => void;
  /** A host's own chat: the chat shows on every tab with the place, its folder and who answers. Pair it with `model`. */
  chat?: StudioChatOptions;
  /** A host that can show the open world as a live wallpaper: Use it stands beside Test world; the view is chosen in the open world, which is saved first. */
  wallpaper?: StudioWallpaperOptions;
  /** A host with its own place list: My projects (after saving) returns to the host instead of the Studio's own project page, and that page is not shown. */
  onHome?: () => void;
  showCreateFlow?: boolean;
  /** Open the owner's motion lab at once (made the first time), like the Motion lab button. */
  openLab?: boolean;
  /** A desktop host: the full editor (tabs, panels, Lab) in any window with a mouse, also when it is narrow. */
  desktopLayout?: boolean;
  /** Open with this market item ready to place: the Items tab shows it. */
  placeItem?: string;
  /** A16: a host with its own voice settings (with `liveBridge`): the Avatar Voice tab becomes a picker of the shared voice library and this opens the host's voice settings. */
  voiceSettings?: () => void;
  /** A host with a content planner: the Export window offers each finished film to it. The host asks for the accounts; nothing is posted from here. */
  sendFilm?: (film: Blob, name: string) => void;
}
/** How the picture moves on the desktop. */
export type WallpaperMovement = 'still' | 'turns' | 'follows';
/** Where the desktop looks from and to, in metres; `fov` is the height of the picture in degrees. `picture` is a 1280 x 720 JPEG data address. */
export interface WallpaperShot { position: [number, number, number]; target: [number, number, number]; fov: number; movement: WallpaperMovement; /** Only for a still picture, and only when the host sends both in its state: the picture shifts with the pointer; a frame that an agent may step over. */ depth?: 'off' | 'pointer'; frame?: boolean; picture?: string }
/** The way to a finished wallpaper; the Studio shows it under the open world when the host sends `steps`. */
export type WallpaperStep = 'plan' | 'build' | 'movement' | 'agents' | 'ready';
export interface WallpaperSteps { now: WallpaperStep; done: readonly WallpaperStep[] }
/** `unavailable` says why the host cannot use it here; the button then shows it and stays off. */
export interface StudioWallpaperState { running: boolean; movement?: WallpaperMovement; /** Send both to offer Depth and Frame. */ depth?: 'off' | 'pointer'; frame?: boolean; unavailable?: string; steps?: WallpaperSteps; /** false: an ordinary world; the tab Live wallpaper then offers to make it one and there is no Use it. */ made?: boolean; /** With them the Studio has the tab Live wallpaper. */ settings?: WallpaperRoomSettings; cities?: readonly string[]; /** The city taken when none is chosen. */ here?: string; /** The kinds of its places for agents: sit, look, home, throw, bin. */ places?: readonly string[] }
/** `built` = the light the world was built with. */
export interface WallpaperRoomSettings { real: boolean; city: string | null; time: 'day' | 'sunset' | 'night' | 'built'; weather: 'clear' | 'rain' | 'snow'; agents: boolean; me: boolean }
/** One or more choices of the tab; `view` is the movement of the picture. */
export type WallpaperChange = Partial<WallpaperRoomSettings & { view: WallpaperMovement; depth: 'off' | 'pointer'; frame: boolean }>
/** A rejected promise shows its message and the view stays open. `update` shows the saved changes with the view chosen before. */
export interface StudioWallpaperOptions extends StudioWallpaperState { use(shot: WallpaperShot): Promise<void>; update(): Promise<void>; stop(): Promise<void>; /** The person opened a step; the host keeps it and sends the new state. */ step?(step: WallpaperStep): Promise<void>; /** A choice in the tab Live wallpaper; the host keeps it and sends the new state. */ set?(change: WallpaperChange): Promise<void>; /** Make this ordinary world a live wallpaper; the world is saved first. */ make?(): Promise<void> }
/** The world open in the Studio. */
export interface StudioContext { projectId: string; name: string; tab: 'build' | 'items' | 'avatar' | 'filming' | 'lab' | 'wallpaper'; look: 'realistic' | 'blocky' | 'anime' | 'voxel'; kind: 'valley' | 'island' | 'plain' | 'mountains' | 'empty'; }
/** What a host's chat shows about the place; `color` is #rrggbb. */
export interface StudioChatInfo { folder?: string; answerer?: { name: string; detail?: string; color?: string }; /** The host's earlier lines of this place's chat, oldest first. */ history?: { role: 'user' | 'assistant'; text: string }[]; /** The names of the agents in this place. */ team?: string[]; }
export interface StudioChatOptions extends StudioChatInfo { /** The host shows its own chat window beside the Studio, so the Studio has no Assistant panel. */ beside?: boolean; /** Opens the host's own picker for who answers. */ chooseAnswerer?: () => void; /** Opens this same chat in the host's chat window. */ openChat?: () => void; /** Shows the place's folder in the file manager. */ openFolder?: () => void; /** The host's own chat answers (its agent builds with the place's tools over the live connection). */ send?: (text: string, events: { onDelta: (text: string) => void; onTool?: (name: string, ok: boolean, result: string) => void }, signal: AbortSignal) => Promise<void>; }
export declare function mountStudio(container: HTMLElement, options?: StudioOptions): { /** Change what the chat shows (needs the chat option). */ setChat(info: StudioChatInfo): void; /** Change what the wallpaper button shows (needs the wallpaper option). */ setWallpaper(state: StudioWallpaperState): void; /** True when this Studio has the wallpaper option. */ readonly wallpaper: true; /** True when this Studio honours `chat.beside`. */ readonly chatBeside: true; dispose(): Promise<boolean> };

export declare function mountAvatarPresentation(container: HTMLElement, runtime: Pick<GenvrRuntime, 'presentAnimation' | 'presentExpression'>, options?: AvatarPresentationOptions): { execute: AvatarPresentation['execute']; controller: AvatarPresentation; dispose(): void };

export { AVATAR_LIVE_LAYOUTS, avatarLiveEmbed } from './types/avatar-live-embed.js';

/** Choices the owner makes in Avatar Live Settings, reported to the host. */
export interface AvatarLivePrefs { size: 's' | 'm' | 'l'; speak: boolean; notifications: boolean; effects: boolean; sidePanel: boolean; notice: Record<'approvals' | 'tasks' | 'messages' | 'calendar' | 'other', boolean>; mode: 'me' | 'customers'; }
/** Host hooks for an embedded Avatar Live: with them it shows the same Settings window as the Avatar Live page. */
export interface AvatarLiveHost { voices?: readonly { id: string; name: string; language?: string | null }[]; voiceId?: string; onVoice?(voiceId: string): void; onPrefs?(prefs: AvatarLivePrefs): void; onSettings?(open: boolean): void; }
export interface AvatarLiveOptions extends AvatarPresentationOptions { recipe?: import('@genvr/contracts').CharacterRecipe; display?: Partial<import('@genvr/assistant').AvatarLiveDisplay>; projectId?: string; agent?: { name: string; detail?: string }; host?: AvatarLiveHost; }
export declare function mountAvatarLive(container: HTMLElement, options?: AvatarLiveOptions): { execute: AvatarPresentation['execute']; controller: AvatarPresentation; setRecipe(recipe: import('@genvr/contracts').CharacterRecipe): void; setHost(next: { agent?: { name: string; detail?: string }; host?: Partial<AvatarLiveHost> }): void; openSettings(): void; speak(input: {data:string;target:string;duration:number;text?:string}): Promise<void>; speechControl(command:string,value?:number): Promise<unknown>; snapshot(): unknown; dispose():void; };

/** GV1c v2: the Studio's Items catalog on its own, for a host's market page. */
export interface MarketOptions { catalog: { list(): Promise<unknown[]> }; onAdd?: (itemId: string) => void; style?: 'blocky' | 'realistic' | 'voxel' | 'anime'; }
export declare function mountMarket(container: HTMLElement, options: MarketOptions): { dispose(): void };
/** A host's preview of a GLB/VRM file before it becomes an avatar: converted as an import is, GenVR's own moves, nothing saved. */
export interface AvatarFilePreviewOptions { data: ArrayBuffer; name?: string; framing?: 'full' | 'bust' | 'face'; }
export interface AvatarFilePreview { readonly clips: readonly string[]; play(clip: string): void; turnView(degrees: number): void; zoomView(factor: number): void; frame(framing: 'full' | 'bust' | 'face'): void; dispose(): void; }
export declare function mountAvatarFilePreview(container: HTMLElement, options: AvatarFilePreviewOptions): Promise<AvatarFilePreview>;
/** GenVR's character stage for a host's avatar picture: one body, GenVR's lights and moves (loaded on first use). */
export declare function createCharacterStage(options: Parameters<typeof import('@genvr/runtime/character').createCharacterStage>[0]): Promise<import('@genvr/runtime/character').CharacterStage>;
/** A whole character recipe from a saved or partial one, GenVR's defaults filled in (throws when it is not a recipe). */
export declare function readCharacterRecipe(value: unknown): import('@genvr/contracts').CharacterRecipe;

export declare const liveHostVersion: 1;
