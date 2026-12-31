import { Live } from './live/Live';
import { ShareDialog } from './share-dialog';
import { WallpaperButton, WallpaperChooser, WallpaperStepRow, framePicture, frameFov, viewFov, wallpaperFrame, type StudioWallpaperOptions, type StudioWallpaperState, type WallpaperChange, type WallpaperExtras, type WallpaperMovement } from './wallpaper-view';
import { WallpaperTab, movingThings } from './wallpaper-tab';
import { runAvatarStudio } from '../../../apps/web/lib/avatar-studio';
import type { StudioSharing } from '../src/studio-sharing';
import { AvatarLive, AVATAR_LIVE_LAYOUTS, avatarLiveEmbed, type AvatarLiveHost } from './presentation/avatar-live';
import { QuickVoice } from '../../../apps/web/components/studio/film/quick-voice';
import { BodySection } from '../../../apps/web/components/studio/character-editor/character-controls';
import type { CharacterEditor } from '../../../apps/web/components/studio/character-editor/use-character-editor';
import { connectLiveStudio, liveStudioOptions, type LiveStudioOptions } from './live-studio';
import { AvatarSpeechPlayer, type AvatarSpeechPlayback } from './avatar-speech-player';
import { VoicePanel } from './voice-panel';
import { AvatarCatalogQuery } from '../src/avatar-catalog-query';
import { placePlay } from '../src/place-play';
import { pictureAnswer, planPicture, withoutUnusedPictures } from '../src/pictures';
import { paintedView } from '../src/room-picture';
import { ViewAgentArgs, agentMeant } from '../src/view-agent';
import { BuildingNotice, moveIn, noteBuilding } from '../../../apps/web/components/studio/company-building';
import { hostFor } from '../../../apps/web/components/studio/assistant-panel';
import { setLibraryDetails } from '../../../apps/web/lib/library-details';
import { CORE_ANIMATIONS, LIBRARY } from '@genvr/core-library';
import { registerAvatarMotionLibrary, avatarMotionEntries, motionCategories, type AvatarMotionLibrary } from '@genvr/runtime';
import { browserUserAvatarStorage, type UserAvatarStorage } from '../src/user-avatar-library';
import { browserMadeMotionStorage } from '../src/made-motion-library';
import { MadeMovesController, madeMovesBridge, memoryMadeMotionStore } from '../../../apps/web/lib/made-moves';
import { MadeMotionsPanel } from './made-motions-panel';
import { MoveKeys } from '../../../apps/web/components/move-keys';
import { TravelMenu } from '../../../apps/web/components/travel-menu';
import { UserAvatarSession } from './user-avatar-session';
import { DeleteConfirm, UserAvatarPanel } from './user-avatar-panel';
import { DeleteConfirmGate, FALLBACK_BODY_NAME, deletable, deleteFromLibrary, deletePlan } from './user-avatar-delete';
import { FILM_WORLD_LIMIT, DEFAULT_AVATAR_LOOK, DEFAULT_CHARACTER_RECIPE, readCharacterRecipe, recipeLook, FilmCamera, FilmStudioOperation, type AvatarLook, type BodyId } from '@genvr/contracts';
import type { CharacterStage } from '@genvr/runtime/character';
import { PresentationControls } from './presentation/controls';
import { AvatarPresentation, type AvatarPresentationOptions } from '../src/avatar-presentation';
import { PresentationViewport } from './presentation/viewport';
import { createRoot } from 'react-dom/client';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Monitor, Share2, Clapperboard, Download, FolderOpen, FlaskConical, House, Save, Settings2, Mic, X, ChevronUp } from 'lucide-react';
import { LAB_ROBOT_LEG, LabController, newLabData, runMotionLab, type MotionSharePublisher } from '../../../apps/web/lib/motion-lab';
import { companyBuilding, createRuntime, DEFAULT_BRUSH, DEFAULT_RIVER, type GenvrRuntime, type ToolStatus } from '@genvr/runtime';
import { runTool, TOOL_ARGS, EXPRESSIONS, type AssistantHost, type ChatModel } from '@genvr/assistant';
import { CreateFlow, type CreationOptions } from '../../../apps/web/components/create-flow';
import { NewLessonDialog, type LessonSetup } from '../../../apps/web/components/new-lesson-dialog';
import { addLesson, filmFromStart, kindFromFilm, startLook } from './film-start';
import { PlaySettingsPicker } from '../../../apps/web/components/play-settings';
import { BuildPanel } from '../../../apps/web/components/build-panel';
import { PlayControls } from '../../../apps/web/components/play-controls';
import { StudioChrome, type StudioTab } from '../../../apps/web/components/studio/studio-chrome';
import { PhoneFilming } from '../../../apps/web/components/studio/film/phone-filming';
import { besideDefaults, studioGrid, useIsDesktop, useStudioLayout } from '../../../apps/web/components/studio/layout';
import { DEFAULT_PREVIEW } from '../../../apps/web/components/studio/device-bar';
import { DeviceEmulator } from '../../../apps/web/components/studio/device-emulator';
import type { LogEntry } from '../../../apps/web/components/studio/console-panel';
import { StudioHostProvider, useStudioHost, type StudioVoicePicker } from '../../../apps/web/lib/studio-host';
import { openAvatarTab } from '../../../apps/web/components/studio/character-editor/character-tabs';
import { createChatStore, sameContext, type StudioChatOptions, type StudioChatStore, type StudioContext } from '../../../apps/web/lib/studio-chat';
import { setPlatformEnabled } from '../../../apps/web/lib/api';
import { useStudioFilming } from '../../../apps/web/lib/use-studio-filming';
import { keepMediaIn, storage as saveFilm } from '../../../apps/web/lib/video-studio/storage';
import { emptyFilm, filmSettings, migrate, readFilmFile, toSeconds, workLength, type FilmLook } from '@genvr/film';
import { browserStudioStorage, createLabProject, myLabId, createStudioProject, importStudioProject, readStudioProject, withEmptyGround, STUDIO_PROJECT_BYTES, type StudioProject, type StudioStorage } from '../src/studio-project';
import { AGENT_PLAYER, agentLookOf, syncStudioAgents, type StudioAgent } from '../src/studio-agents';
import { AgentView } from '../../../apps/web/components/agent-view';
import { animalKind, filmCast } from '../../../apps/web/lib/video-studio/film-cast';
import { FilmCastArgs } from '../src/film-cast';
import { filmCastHost } from './film-cast-host';
import type { StoreEntry } from '../../../apps/web/lib/store-items';
import { StudioSaveQueue, flushStudioClose } from '../src/studio-save';
import { FilmWorldsArgs, addFilmWorlds, filmWorlds as worldsIn, newFilmWorld, openFilmWorld, removeFilmWorld, renameFilmWorld } from '../src/film-worlds';
import { filmWorlds, type AfterWorld, type FilmWorldsHost, type MyWorld } from '../../../apps/web/lib/video-studio/film-worlds';
import { filmAgain, filmScene } from '../../../apps/web/components/studio/film/scene-work';
import type { StyleId } from '../../../apps/web/lib/styles';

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
  liveStorage?: import('../src/live-store').LiveStorage;
 recordings?: NonNullable<Parameters<typeof keepMediaIn>[0]>; sharing?: StudioSharing; /** Board M14: publishes shared lab motions to the GenVR community; without it a share is a local preview. */ motionSharing?: MotionSharePublisher; filmExample?: string | false; /** Board FL3: folder of the film looks' example films (`<look id>.genvrfilm`); false = start looks empty. Default `/film-looks/`. */ filmLookExamples?: string | false; liveBridge?: LiveStudioOptions; motionLibrary?: AvatarMotionLibrary; userLibrary?: false | { scope: string; storage?: UserAvatarStorage }; presentation?: AvatarPresentationOptions; storage?: StudioStorage; model?: ChatModel; forceWebGL?: boolean; initialProjectId?: string; agents?: (projectId: string) => Promise<StudioAgent[]>; catalog?: { list(): Promise<StoreEntry[]>; asset(id: string): Promise<StudioProject['assets'][number]> };
  /** A host that shows the open world as a live wallpaper: Use it stands beside Test world and the view is chosen in the open world. */
  wallpaper?: StudioWallpaperOptions;
  /** Board W1: told which world is open (on open, tab change, rename), so a host's own chat knows the place. */
  onContext?: (context: StudioContext) => void;
  /** Board W1: the host's own chat. The chat then shows on every tab and shows the place, its folder and who answers. */
  chat?: StudioChatOptions;
  /** A host with its own place list: My projects (after saving) returns to the host instead of the Studio's own project page, and that page is not shown. */
  onHome?: () => void;
  /** Let an embedded host use the SDK Games / Films chooser for new projects. */
  showCreateFlow?: boolean;
  /** Open the owner's motion lab at once (made the first time), like the Motion lab button. */
  openLab?: boolean;
  /** A desktop host: the full editor (tabs, panels, Lab) in any window with a mouse, also when it is narrow. */
  desktopLayout?: boolean;
  /** Opens the host's chat with one of its agents (the menu of an agent while testing). */
  onAgentChat?: (agentId: string) => void;
  /** Open with this market item ready to place: the Items tab shows it (Add to a place… from a host's market). */
  placeItem?: string;
  /** A16: a host with its own voice settings (with `liveBridge`): the Avatar Voice tab becomes a picker of the shared voice library and this opens the host's voice settings. */
  voiceSettings?: () => void;
  /** A host with a content planner: the Export window offers each finished film to it. The host asks for the accounts; nothing is posted from here. */
  sendFilm?: (film: Blob, name: string) => void;
}
/** Options as the mounted Studio holds them: the host's latest chat info lives in a store. */
type WallpaperStore = { get(): StudioWallpaperState; set(next: StudioWallpaperState): void; subscribe(listener: () => void): () => void };
type MountedOptions = StudioOptions & { chatStore?: StudioChatStore; wallpaperStore?: WallpaperStore };
const noWallpaper: StudioWallpaperState = { running: false }, getNoWallpaper = () => noWallpaper;
/** Only what is shown; the host's functions stay out. */
const wallpaperShown = ({ running, movement, depth, frame, unavailable, steps, made, settings, cities, here, places }: StudioWallpaperState): StudioWallpaperState => ({ running: running === true, movement, depth, frame, unavailable, steps, made, settings, cities, here, places });
function createWallpaperStore(first: StudioWallpaperState): WallpaperStore {
  let state = wallpaperShown(first); const listeners = new Set<() => void>();
  return { get: () => state, set(next) { state = wallpaperShown(next); for (const listener of listeners) listener(); }, subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; } };
}
const noChat = () => () => {}, emptyChat = () => null;
const message = (error: unknown) => error instanceof Error ? error.message : 'Operation failed.';
const button = 'inline-flex size-10 shrink-0 items-center justify-center rounded-lg hover:bg-ink/10 disabled:opacity-40';
function IconButton({ label, children, ...props }: { label: string; children: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...props} className={button} aria-label={label} title={label}>{children}</button>;
}
const download = (project: StudioProject) => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(project)], { type: 'application/json' }));
  const link = document.createElement('a'); link.href = url; link.download = project.title.replace(/[^a-z0-9_-]/gi, '_') + '.genvr-studio'; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
};

type BeforeClose = { current: () => Promise<boolean> };
/** What was asked for in another world of the film; done as soon as that world is open. */
let afterWorld: ({ project: string } & AfterWorld) | null = null;

function Editor({ initial, storage, options, leave, openOther, showWorld, beforeClose, startFilming = false }: { initial: StudioProject; storage: StudioStorage; options: MountedOptions; leave: () => void; /** Open another project (the Lab tab of a world opens a lab project; null = a new one). */ openOther?: (id: string | null) => Promise<void>; /** The same film with another of its worlds open: the editor starts again in it. */ showWorld: (project: StudioProject) => void; beforeClose: BeforeClose; /** Board FL3: a film started from Pick a style › Films opens on Filming. */ startFilming?: boolean }) {
  const container = useRef<HTMLDivElement>(null), runtime = useRef<GenvrRuntime | null>(null);
  const characterFingerprint = useRef('');
  const speechPlayback = useRef<AvatarSpeechPlayback|null>(null);
  const registerSpeech = useRef((value:AvatarSpeechPlayback|null)=>{speechPlayback.current=value;}).current;
  const sharedCharacter=useRef<CharacterEditor|null>(null);
  const liveStage = useRef<CharacterStage | null>(null);
  const [livePlayerHost,setLivePlayerHost]=useState<HTMLDivElement|null>(null);
  const worldPreview=useRef<((canvas:HTMLCanvasElement)=>void)|null>(null);
  const sharePreviewPending=useRef(false);
  const [sharePreparing,setSharePreparing]=useState(false);
  const [sharePreviewError,setSharePreviewError]=useState('');
  const [sharePreview,setSharePreview]=useState<Record<string,string>>({});
  const openShare=async()=>{
    setShareOpen(true);setSharePreparing(true);setSharePreviewError('');const previews:Record<string,string>={},stage=liveStage.current;
    let worldSnapshot:HTMLCanvasElement|null=null;
    if(stage&&presentation.snapshot().display.background==='world')worldSnapshot=await new Promise<HTMLCanvasElement|null>(resolve=>{const timer=setTimeout(()=>{worldPreview.current=null;resolve(null);},1500);worldPreview.current=source=>{clearTimeout(timer);const image=document.createElement('canvas');image.width=source.width;image.height=source.height;image.getContext('2d')!.drawImage(source,0,0);resolve(image);};});
    if(stage)for(const row of AVATAR_LIVE_LAYOUTS){try{
      const round=['circle','watch'].includes(row.id),url=await stage.capturePreview({width:round?210:row.width,height:round?210:row.height,framing:round||row.id==='banner'?'bust':'full',anchor:round?.5:.28});
      const image=new Image();image.src=url;await image.decode();
      const canvas=document.createElement('canvas');canvas.width=row.width;canvas.height=row.height;const context=canvas.getContext('2d')!;
      const display=presentation.snapshot().display;
      if(display.background!=='transparent'){context.fillStyle=display.color;context.fillRect(0,0,row.width,row.height);}
      const backdrop=display.background==='world'?worldSnapshot:display.background==='image'?document.querySelector<HTMLImageElement>('[data-avatar-live-frame] img'):display.background==='video'?document.querySelector<HTMLVideoElement>('[data-avatar-live-frame] video'):null;
      if(backdrop)context.drawImage(backdrop,0,0,row.width,row.height);
      if(round){const size=Math.min(210,row.width*.55,row.height),x=(row.width*.55-size)/2,y=(row.height-size)/2;context.save();context.beginPath();context.arc(x+size/2,y+size/2,size/2,0,Math.PI*2);context.clip();context.drawImage(image,x,y,size,size);context.restore();}
      else context.drawImage(image,0,0,row.width,row.height);
      if(round){const size=Math.min(210,row.width*.55,row.height),x=(row.width*.55-size)/2,y=(row.height-size)/2,crop=document.createElement('canvas');crop.width=size;crop.height=size;const ctx=crop.getContext('2d')!;ctx.beginPath();ctx.arc(size/2,size/2,size/2,0,Math.PI*2);ctx.clip();ctx.drawImage(canvas,x,y,size,size,0,0,size,size);previews[row.id]=crop.toDataURL('image/png');}else previews[row.id]=canvas.toDataURL('image/png');
    }catch{}}
    setSharePreview(previews);setSharePreparing(false);if(stage&&!Object.keys(previews).length)setSharePreviewError('Could not capture previews. Refresh to try again.');
  };
  const [shareOpen,setShareOpen]=useState(false);
  const [liveRecipe,setLiveRecipe] = useState(()=>{try{return readCharacterRecipe(JSON.parse(localStorage.getItem('genvr-character-draft-v1')??'null'));}catch{return DEFAULT_CHARACTER_RECIPE;}});
  const liveRecipeKey=useRef('');
  const embedLayout = new URLSearchParams(window.location.search).get('avatar-live');
  const presentationStage = useRef<CharacterStage | null>(null);
  const [presentation] = useState(() => new AvatarPresentation(() => {
    const world = runtime.current; if (!world || (presentation.snapshot().display.open&&!liveStage.current)) return null;
    return {
      presentAnimation: (target, id) => target === 'self' && (liveStage.current ?? presentationStage.current) ? (liveStage.current ?? presentationStage.current)!.presentAnimation(id) : world.presentAnimation(target, id),
      presentExpression: (target, expression) => target === 'self' && (liveStage.current ?? presentationStage.current) ? (liveStage.current ?? presentationStage.current)!.presentExpression(expression) : world.presentExpression(target, expression),
      importAvatarMotion: (target, id, data) => target === 'self' && (liveStage.current ?? presentationStage.current) ? (liveStage.current ?? presentationStage.current)!.importAvatarMotion(id, data) : world.importAvatarMotion(target, id, data),
    };
  }, options.presentation));
  const presentationState=useSyncExternalStore(presentation.subscribe,presentation.snapshot);
  useEffect(()=>{if(embedLayout){const query=new URLSearchParams(window.location.search);const values=Object.fromEntries(['background','color','framing','media','worldId'].flatMap(key=>query.has(key)?[[key,query.get(key)]]:[]));presentation.execute({kind:'display',open:true,layout:embedLayout,framing:['watch','circle','banner'].includes(embedLayout)?'bust':'full',...values,...(query.has('worldSpot')?(()=>{try{return {worldSpot:JSON.parse(query.get('worldSpot')!)};}catch{return {};}})():{})});}},[]);
  const [presentationAgents, setPresentationAgents] = useState<StudioAgent[]>([]);
  const [library] = useState(() => !options.userLibrary ? null : options.userLibrary.storage ?? browserUserAvatarStorage(options.userLibrary.scope));
  const [userAvatars] = useState(() => library ? new UserAvatarSession(library) : null);
  const selfLibraryBody = useRef<((id: BodyId) => void) | undefined>(undefined);
  const localLooks = useRef(new Map<string, AvatarLook>()), agentRows = useRef<StudioAgent[]>([]);
  const restoreLibrary = async (target: string) => {
    const body = project.current.avatarBodies?.[target];
    if (body) { localLooks.current.set(target, { ...DEFAULT_AVATAR_LOOK, body }); return; }
    const id = await library?.assignment(initial.id, target);
    if (id && userAvatars) localLooks.current.set(target, await userAvatars.look(id));
  };
  const assignUserAvatar = async (target: string, id: string | null) => {
    if (!runtime.current) throw new Error('Avatar is not ready.');
    const builtin = id?.startsWith('builtin:') ? id.slice(8) : null;
    if (builtin && !['robot', 'human', 'classic', 'simple', 'starter'].includes(builtin)) throw new Error('Unknown built-in character.');
    const look = builtin ? { ...DEFAULT_AVATAR_LOOK, body: builtin as BodyId } : id && userAvatars ? await userAvatars.look(id) : null;
    if (id && !look) throw new Error('Private library is not connected.');
    if (target !== 'self' && !agentRows.current.some(row => row.id === target)) throw new Error('Agent is no longer available.');
    await library?.assign(initial.id, target, builtin ? null : id);
    const avatarBodies = { ...project.current.avatarBodies };
    if (builtin) avatarBodies[target] = builtin as NonNullable<StudioProject['avatarBodies']>[string]; else delete avatarBodies[target];
    project.current = { ...project.current, avatarBodies }; changed();
    if (look) localLooks.current.set(target, look); else localLooks.current.delete(target);
    if (target === 'self') { setLiveRecipe(current=>({...current,body:look?.body??DEFAULT_AVATAR_LOOK.body})); liveStage.current?.setRecipe({...liveRecipe,body:look?.body??DEFAULT_AVATAR_LOOK.body}); runtime.current.setAvatarLook(look ?? DEFAULT_AVATAR_LOOK); selfLibraryBody.current?.(look?.body ?? DEFAULT_AVATAR_LOOK.body); }
    else syncStudioAgents(runtime.current, agentRows.current, localLooks.current);
    if (target === 'self') void lab?.refreshCharacters();
  };
  // Board A14: one confirm for the owner's menu and for an agent; only the owner's Delete removes anything.
  const [deleteGate] = useState(() => new DeleteConfirmGate());
  const pendingDelete = useSyncExternalStore(deleteGate.subscribe, deleteGate.snapshot);
  const [lastDeleted, setLastDeleted] = useState<{ name: string; kind: 'character' | 'motion'; at: number }>();
  const deleteUserAvatar = async (id: string, by: 'owner' | 'agent') => {
    if (!library) throw new Error('Private library is not connected.');
    if (!deletable(id)) throw new Error('Built-in bodies cannot be deleted.');
    const plan = deletePlan(await library.list(), id);
    if (!plan) throw new Error('Character is missing from your local library.');
    const used = new Set<string>();
    for (const row of plan.ids) for (const use of await library.usage(row)) if (use.projectId === initial.id) used.add(use.target);
    const usedBy = [...used].map(target => target === 'self' ? 'My avatar' : agentRows.current.find(row => row.id === target)?.name ?? target);
    const answer = await deleteGate.ask({ ...plan, usedBy, by });
    if (!answer.deleted) return { result: 'cancelled' as const, name: plan.name, id };
    const targets = await deleteFromLibrary(library, initial.id, plan, answer.alsoMotions);
    setLastDeleted({ name: plan.name, kind: plan.kind, at: Date.now() });
    // Targets on stage switch to the fallback body at once.
    for (const target of targets) { try { await assignUserAvatar(target, null); } catch { localLooks.current.delete(target); } }
    return { result: 'deleted' as const, name: plan.name, id, removed: answer.alsoMotions ? plan.ids.length + plan.motionIds.length : plan.ids.length, ...(targets.length ? { replacedBy: FALLBACK_BODY_NAME, targets } : {}) };
  };
  const playUserMotion = async (target: string, id: string) => {
    const asset = await library?.get(id);
    if (!asset || asset.metadata.kind !== 'motion') throw new Error('Motion is missing from your local library.');
    await presentation.importMotion(target, asset.metadata.name, asset.data, 'user-library');
    const error = presentation.execute({ kind: 'animation', target, animation: 'motion:user-library', duration: Math.min(60000, Math.max(1000, (asset.metadata.duration ?? 10) * 1000)) });
    if (error) throw new Error(error);
  };
  useEffect(() => {
    const unsubscribe = options.presentation?.subscribe?.(initial.id, presentation.execute);
    return () => { unsubscribe?.(); presentation.dispose(); };
  }, [presentation]);
  const project = useRef(withoutUnusedPictures(initial)), queue = useRef(new StudioSaveQueue()), timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false), mounted = useRef(true);
  const [agentCount, setAgentCount] = useState<number | null>(null);
  const [ready, setReady] = useState(false), [error, setError] = useState<string | null>(null), [saved, setSaved] = useState('Loading');
  const [metadata, setMetadata] = useState(initial), [settings, setSettings] = useState(false), [testing, setTesting] = useState(false);
  const wallpaper = useSyncExternalStore(options.wallpaperStore?.subscribe ?? noChat, options.wallpaperStore?.get ?? getNoWallpaper);
  const [choosing, setChoosing] = useState(false), [wallpaperBusy, setWallpaperBusy] = useState(false), choosingNow = useRef(false), viewCamera = useRef<Parameters<NonNullable<import('@genvr/runtime').RuntimeOptions['onFilmFrame']>>[0] | null>(null);
  // A painted room is right only from where it was painted: while the view is chosen the camera stands there.
  const painter = useRef<ReturnType<typeof paintedView>>(null), usualFov = useRef(0);
  const lookFromPainter = (camera: NonNullable<typeof viewCamera.current>, box: HTMLElement | null) => {
    const view = painter.current; if (!view || !box?.clientHeight) return false;
    const fov = viewFov(view.fov, wallpaperFrame(box.clientWidth, box.clientHeight).height, box.clientHeight), first = !usualFov.current;
    if (first) usualFov.current = camera.fov;
    camera.position.set(...view.position); camera.lookAt(...view.target);
    if (Math.abs(camera.fov - fov) > 0.001) { camera.fov = fov; camera.updateProjectionMatrix(); }
    return first;
  };
  choosingNow.current = choosing;
  const [tab, setTab] = useState<StudioTab>(initial.lab ? 'lab' : startFilming ? 'filming' : 'build'), [preview, setPreview] = useState(DEFAULT_PREVIEW);
  useEffect(()=>{const world=runtime.current;if(!world||!presentationState.display.open)return;const background=presentationState.display.background==='world'&&!presentationState.display.worldId;world.setPresentationBackdrop(background);world.setPaused(!background);return()=>{world.setPresentationBackdrop(false);world.setPaused(tab==='avatar'&&!testing);};},[presentationState.display.open,presentationState.display.background,presentationState.display.worldId,ready]);
  const [logs, setLogs] = useState<LogEntry[]>([]), desktop = useIsDesktop(options.desktopLayout ? 0 : undefined);
  const [savedLayout, setLayout] = useStudioLayout(tab === 'filming' ? 'filming' : 'build');
  // A host's own chat (Mohamed): the Assistant tab comes first in the right dock and is the open tab when a place opens.
  useEffect(() => {
    if (!options.chat || options.chat.beside) return;
    const order: typeof savedLayout.order = savedLayout.order.filter(id => id !== 'assistant');
    order.splice(Math.max(0, order.indexOf('properties')), 0, 'assistant');
    setLayout({ ...savedLayout, order, active: { ...savedLayout.active, right: 'assistant' } });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial.id]);
  // The host's chat beside the Studio: its right-dock panels start in the left dock, once per workspace; ⋯ moves them after.
  useEffect(() => {
    if (!options.chat?.beside) return;
    const key = `genvr-studio-beside-defaults-v1:${savedLayout.mode}`;
    try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch { return; }
    setLayout(besideDefaults(savedLayout));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedLayout.mode]);
  // Board W1: a host's own chat shows on every tab, Filming too; the website keeps its panels.
  const layout = options.chat ? { ...savedLayout, chatEverywhere: true, ...(options.chat.beside ? { chatBeside: true } : {}) } : savedLayout;
  const chatInfo = useSyncExternalStore(options.chatStore?.subscribe ?? noChat, options.chatStore?.get ?? emptyChat);
  const lastContext = useRef<StudioContext | null>(null);
  const place: StudioContext = { projectId: initial.id, name: metadata.title, tab,
    look: (runtime.current?.world ?? initial.world).style.base, kind: (runtime.current?.world ?? initial.world).terrain.world?.kind ?? 'empty' };
  useEffect(() => {
    if (!options.onContext || sameContext(lastContext.current, place)) return;
    lastContext.current = place;
    try { options.onContext({ ...place }); } catch { /* A host error never stops the Studio. */ }
  });
  const [status, setStatus] = useState<ToolStatus>({ tool: null, points: 0, canFinish: false, message: null, placeItemId: null,
    selected: null, moving: false, brush: { ...DEFAULT_BRUSH }, roadType: 'genvr.core.road.street', road: { oneway: false }, river: DEFAULT_RIVER, water: null });
  const log = (text: string) => setLogs(list => [...list.slice(-99), { id: Date.now(), at: Date.now(), level: 'info', text }]);
  const avatarVoice: NonNullable<AssistantHost['avatarVoice']> = async input => {
    if (!options.liveBridge) throw new Error('Local voice service is not configured.');
    const response=await fetch(new URL('/studio-bridge/voice',options.liveBridge.url),{method:'POST',headers:{Authorization:`Bearer ${options.liveBridge.token}`,'Content-Type':'application/json'},body:JSON.stringify({...input,projectId:input.projectId??initial.id})});
    const body=await response.json(); if(!response.ok||body.error) throw new Error(body.error??'Voice operation failed.'); return body.result;
  };
  // A16: the Voice tab as a picker of the host's voice library (Girru); the same bridge actions as the voice window.
  const voicePicker = useMemo<StudioVoicePicker | undefined>(() => {
    const bridge = options.liveBridge, openSettings = options.voiceSettings;
    if (!bridge || !openSettings) return undefined;
    const call = async (body: Record<string, unknown>) => {
      const response = await fetch(new URL('/studio-bridge/voice', bridge.url), { method: 'POST', headers: { Authorization: `Bearer ${bridge.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const json = await response.json(); if (!response.ok || json.error) throw new Error(json.error ?? 'Voice request failed.'); return json.result;
    };
    const finish = async (job: { id?: string; status?: string; error?: string } | undefined) => {
      for (let tries = 0; job?.status === 'running' && tries < 600; tries++) { await new Promise(resolve => setTimeout(resolve, 700)); job = await call({ action: 'job', jobId: job.id }); }
      if (job?.status === 'failed') throw new Error(job.error ?? 'Voice operation failed.');
    };
    return {
      list: async target => { const library = await call({ action: 'voices' }) as { voices: Array<{ id: string; name: string; language?: string; voiceType?: string; model?: string; demoId?: string; authorization?: string }>; assignments?: Record<string, string> };
        return { voices: library.voices.map(v => ({ id: v.id, name: v.name, language: v.language, voiceType: v.voiceType, model: v.model, ready: !!v.demoId || v.authorization === 'built-in', kind: v.demoId || v.authorization === 'publisher-demo' ? 'example' as const : v.authorization === 'built-in' ? 'ready' as const : 'mine' as const })), current: library.assignments?.[`${initial.id}:${target}`] ?? '' }; },
      use: async (target, voiceId) => { await call({ action: 'assign', voiceId, target, projectId: initial.id }); },
      preview: async (target, voiceId) => { await finish(await call({ action: 'preview', voiceId, target, projectId: initial.id })); },
      speak: async (target, voice, text, language) => { await finish(await call({ action: 'speak', model: voice.model, voiceId: voice.id, target, projectId: initial.id, text, language })); },
      openSettings,
    };
  }, [options.liveBridge, options.voiceSettings, initial.id]);
  const filming = useStudioFilming(initial.id, runtime, container, log, () => !testing, `sdk-studio:${initial.id}`, false, avatarVoice, options.filmExample === false ? false : options.filmExample ?? '/film-examples/island-languages.genvrfilm');
  const latestFilm = useRef(filming); latestFilm.current = filming;
  // Film settings › Film or Series also decides where the host lists this work.
  // The list also shows its look, length and episodes.
  const film = filming.studio.ready ? filming.studio.project : null, set = film ? filmSettings(film) : null;
  const filmKind = set?.kind, filmLook = set?.look ?? '', filmSeconds = film ? Math.round(toSeconds(workLength(film))) : 0, filmEpisodes = film && set?.kind === 'series' ? film.episodes?.length ?? 0 : 0;
  useEffect(() => {
    const now = project.current; if (!filmKind || !now.kind || now.kind === 'game') return;
    const filmInfo = { look: filmLook, seconds: filmSeconds, episodes: filmEpisodes };
    if (now.kind !== filmKind || JSON.stringify(now.filmInfo) !== JSON.stringify(filmInfo)) updateMetadata({ ...now, kind: filmKind, filmInfo });
  }, [filmKind, filmLook, filmSeconds, filmEpisodes]);
  const snapshot = () => readStudioProject({ ...project.current, ...(runtime.current?.snapshot() ?? {}), ...(project.current.company && runtime.current ? { company: { ...project.current.company, floors: companyBuilding(runtime.current.world)?.floors ?? 0 } } : {}) }, { otherWorldsChecked: true });
  const save = async (): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current); timer.current = null;
    try {
      const next = snapshot();
      project.current = next; setSaved('Saving');
      const current = await queue.current.write(() => storage.write(next));
      if (mounted.current && current) { dirty.current = false; setSaved('Saved locally'); setError(null); }
      return current;
    } catch (error) { if (mounted.current) { setSaved('Not saved'); setError(message(error)); } return false; }
  };
  const changed = () => {
    dirty.current = true; queue.current.changed(); setSaved('Unsaved changes');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void save(); }, 400);
  };
  // MOTION-LAB: a lab project's course, runs and versions; every change is saved with the project.
  const [lab] = useState(() => { const made = initial.lab ? new LabController(initial.lab, data => { project.current = { ...project.current, lab: data }; changed(); }) : undefined; made?.setPublisher(options.motionSharing ?? null); return made; });
  // Board M19: My motions made in the Lab (private on this device) and the ones this project uses in the game.
  const [madeStore] = useState(() => options.userLibrary ? browserMadeMotionStorage(options.userLibrary.scope) : memoryMadeMotionStore());
  const [madeMoves] = useState(() => new MadeMovesController(madeStore, initial.madeMoves ?? [], moves => { project.current = { ...project.current, madeMoves: moves }; changed(); }));
  const madeVersion = useSyncExternalStore(madeMoves.subscribe, madeMoves.getVersion, madeMoves.getVersion);
  const madeOnKeys = Object.fromEntries(madeMoves.moves.flatMap(m => m.slot !== undefined ? [[m.slot, m.name]] : [])) as Record<number, string>;
  void madeVersion;
  useEffect(() => { lab?.setMadeStore(madeStore); return madeMovesBridge.register(madeMoves); }, []);
  useEffect(() => { if (!ready || !runtime.current) return; madeMoves.setPlayer(runtime.current); return () => madeMoves.setPlayer(null); }, [ready]);
  // GV1c v2: opened from a host's market with an item: the Items tab shows it, ready to place.
  useEffect(() => {
    if (!ready || !options.placeItem) return;
    let gone = false;
    const show = (entry: Parameters<typeof setLibraryDetails>[0]) => { if (gone || !entry) return; setTab('items'); setLibraryDetails(entry); };
    // A built-in item first, else one from the host's market.
    const builtIn = LIBRARY.find(item => item.manifest.id === options.placeItem);
    if (builtIn) show(builtIn);
    else if (options.catalog) void options.catalog.list().then(items => show(items.find(item => item.manifest.id === options.placeItem) ?? null)).catch(() => undefined);
    return () => { gone = true; };
  }, [ready]);
  // Board M17: the Lab runs the Avatar tab's character or one picked in the Lab, from the bodies and My characters.
  useEffect(() => lab?.setCharacterSource(library && userAvatars ? {
    list: async () => (await library.list()).filter(row => row.kind === 'character' && row.joints && row.height).map(row => ({
      id: row.id, name: row.name.split('__')[0]!.replace(/_/g, ' '), source: 'mine' as const,
      leg: row.joints!.find(joint => joint.name === 'LeftUpLeg')?.at[1] ?? LAB_ROBOT_LEG })),
    avatar: async () => project.current.avatarBodies?.self ?? await library.assignment(initial.id, 'self'),
    body: async id => (await userAvatars.look(id)).body,
    // Board M20: My motions (private on this device, e.g. Mixamo) for the Lab; a pack name comes before "__" in the file name.
    motions: async () => [
      ...(await library.list()).filter(row => row.kind === 'motion').map(row => {
        const [pack, motion] = row.originalFile.replace(/\.(fbx|glb)$/i, '').includes('__') ? row.originalFile.replace(/\.(fbx|glb)$/i, '').split('__') as [string, string] : ['Imported', row.name];
        return { id: row.id, name: motion || row.name, pack, seconds: row.duration ?? null, kind: 'file' as const };
      }),
      // Our private motion library (our keys), by its category.
      ...avatarMotionEntries().filter(entry => entry.motion).map(entry => ({ id: entry.id, name: entry.name, pack: `Library · ${entry.category}`, seconds: null, kind: 'library' as const })),
    ],
    libraryMotion: async id => { const entry = avatarMotionEntries().find(row => row.id === id); if (!entry?.motion) throw new Error('That motion is not in the motion library.'); return entry.motion(); },
    motionData: async id => { const asset = await library.get(id); if (!asset || asset.metadata.kind !== 'motion') throw new Error('That motion is no longer in My motions.'); return asset.data; },
    ...(library.subscribe ? { subscribe: (listener: () => void) => library.subscribe!(listener) } : {}),
  } : null), [lab]);
  useEffect(() => {
    mounted.current = true;
    const abort = new AbortController(); let current: GenvrRuntime | null = null;
    const asset = async (id: string) => {
      let found = project.current.assets.find(a => a.id === id);
      if (!found && options.catalog) {
        const loaded = await options.catalog.asset(id);
        if (abort.signal.aborted) throw new Error('Studio closed.');
        if (loaded.id !== id || loaded.manifest.price.type !== 'free') throw new Error('Item is not available for local use.');
        project.current = readStudioProject({ ...project.current, assets: [...project.current.assets.filter(a => a.id !== id), loaded] });
        found = loaded; changed();
      }
      if (!found) throw new Error(`Local asset unavailable: ${id}`);
      return { id, manifest: found.manifest, files: found.files.map(file => ({ path: file.path, contentType: file.contentType, size: atob(file.data).length, url: `data:${file.contentType};base64,${file.data}` })) };
    };
    void createRuntime({ container: container.current!, world: initial.world, terrainChunks: initial.terrainChunks, editable: true,
      playView: initial.play.view, sideMoves: initial.play.moves, loadSignal: abort.signal, fetchPackage: asset,
      emulateTouch: !desktop,
      forceWebGL: options.forceWebGL || Boolean(embedLayout), onToolStatus: setStatus, onCommand: changed,
      onFilmFrame: (...args) => { viewCamera.current = args[0]; const film = latestFilm.current.onFilmFrame(...args); return choosingNow.current ? { cut: lookFromPainter(args[0], container.current), actorVisible: false, actorHidden: true } : film; }, onRendered: () => {latestFilm.current.onRendered();const callback=worldPreview.current,source=container.current?.querySelector('canvas');if(callback&&source&&!presentation.snapshot().display.worldId){worldPreview.current=null;callback(source);}},
    }).then(view => {
      current = view;
      if (abort.signal.aborted) { view.dispose(); return; }
      runtime.current = view; view.setSimulating(false); view.setControlsEnabled(true);
      void restoreLibrary('self').then(() => { if (!abort.signal.aborted && localLooks.current.has('self')) { const look=localLooks.current.get('self')!;view.setAvatarLook(look);setLiveRecipe(current=>({...current,body:look.body,colors:{...current.colors,skin:look.skin,hair:look.hair,top:look.shirt,bottom:look.pants,shoes:look.shoes}})); } }).catch(error => { if (!abort.signal.aborted) setError(message(error)); });
      setReady(true); setSaved('Saved locally');
    }).catch(error => { if (!abort.signal.aborted) setError(message(error)); });
    const beforeUnload = (event: BeforeUnloadEvent) => { if (dirty.current) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', beforeUnload);
    return () => {
      mounted.current = false; abort.abort(); if (timer.current) clearTimeout(timer.current);
      window.removeEventListener('beforeunload', beforeUnload); latestFilm.current.releaseRuntime(); current?.dispose(); runtime.current = null; userAvatars?.dispose(); if (!options.userLibrary || !options.userLibrary.storage) library?.close();
    };
  }, []);
  useEffect(() => {
    if (!ready || !options.agents || !runtime.current) return;
    let stopped = false, running = false, previous = '';
    const refresh = async () => { if (running) return; running = true; try { const rows = await options.agents!(initial.id); if (stopped || !runtime.current) return; const fingerprint = JSON.stringify(rows); if (fingerprint !== previous) { agentRows.current = rows; for (const row of rows) await restoreLibrary(row.id); if (stopped || !runtime.current) return; setAgentCount(syncStudioAgents(runtime.current, rows, localLooks.current)); setPresentationAgents(rows); previous = fingerprint; } } catch { if (!stopped) setError('Agents could not be loaded. Your space remains saved.'); } finally { running = false; } };
    void refresh(); const timer = setInterval(() => void refresh(), 5000);
    return () => { stopped = true; clearInterval(timer); };
  }, [ready]);
  // The company's own building follows its agents: whoever is new gets a desk, and a notice says who moved in (board D5).
  useEffect(() => {
    const live = runtime.current, known = project.current.company;
    if (!ready || testing || !live || !known || !agentRows.current.length || latestFilm.current.isBusy()) return;
    const people: Record<string, number> = {};
    for (const { department } of agentRows.current) people[department ?? ''] = (people[department ?? ''] ?? 0) + 1;
    if (Object.keys({ ...people, ...known.people }).every(name => (people[name] ?? 0) === (known.people[name] ?? 0))) return;
    if (companyBuilding(live.world)) moveIn(live, known.people, people);
    updateMetadata({ ...project.current, company: { ...known, people } });
  }, [presentationAgents, testing, ready]);
  // Boards V1–V4: testing shows the world alone. The people to look through, in the order of their departments.
  const wholeWorld = ready && testing && !preview.model && tab !== 'filming', [seeing, setSeeing] = useState(false);
  const viewRows = useMemo(() => !wholeWorld ? [] : [...agentRows.current].sort((a, b) => (a.department ?? '').localeCompare(b.department ?? '') || Number(b.lead ?? false) - Number(a.lead ?? false) || a.name.localeCompare(b.name)).map(row => ({
    id: AGENT_PLAYER + row.id, name: row.name, look: agentLookOf(row, localLooks.current), working: row.working ?? false, ...(row.department ? { note: row.department.charAt(0).toUpperCase() + row.department.slice(1).replace(/-/g, ' ') } : {}),
  })), [wholeWorld, presentationAgents]);
  useEffect(() => { runtime.current?.setSimulating(testing); runtime.current?.setControlsEnabled(!settings); }, [testing, settings, ready]);
  useEffect(() => { runtime.current?.setAudioVolumes({ effects: layout.worldSounds ? 1 : 0, ambience: layout.worldSounds ? 1 : 0 }); }, [layout.worldSounds, ready]);
  useEffect(() => { runtime.current?.setPaused(!!preview.model); }, [preview.model, ready]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') { event.preventDefault(); void save(); } if (event.key === 'Escape') setSettings(false); };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  });
  const flush = async () => {
    const current = await flushStudioClose({
      busy: () => latestFilm.current.isBusy() || latestFilm.current.studio.isRendering(),
      snapshot: () => latestFilm.current.studio.snapshot(),
      flush: () => latestFilm.current.studio.flush(),
    }, save);
    if (!current) setError('Project changed or is busy. Finish your work and try leaving again.');
    return current;
  };
  const userAvatarLibrary: NonNullable<AssistantHost['userAvatarLibrary']> = async input => {
      if (input.action === 'list') {
        const rows = [...(await library?.list() ?? []), ...[{ id: 'builtin:robot', name: 'Standard robot', kind: 'character' as const }, { id: 'builtin:human', name: 'Our human', kind: 'character' as const }]].filter(row => `${row.name} ${row.kind}`.toLowerCase().includes(input.query.toLowerCase()));
        return { private: true, bundled: false, total: rows.length, entries: rows.slice(input.offset, input.offset + input.limit).map(row => ({ id: row.id, kind: row.kind, name: row.name, ...('duration' in row ? { duration: row.duration } : {}), bundled: row.id.startsWith('builtin:') })) };
      }
      if (input.action === 'delete') {
        if (!input.id) throw new Error('Choose the ID of a character or motion from your library.');
        return { action: 'delete', private: true, ...(await deleteUserAvatar(input.id, 'agent')) };
      }
      if (input.action === 'assign') {
        if (input.id === undefined) throw new Error('Choose a character ID, or null to reset.');
        await assignUserAvatar(input.target, input.id);
      } else {
        if (!input.id) throw new Error('Choose a motion ID.');
        await playUserMotion(input.target, input.id);
      }
      return { action: input.action, target: input.target, id: input.id, private: true };
  };

  const [voicePlayerHost,setVoicePlayerHost]=useState<HTMLDivElement|null>(null);
  const [voiceOpen, setVoiceOpen] = useState(false);
  // A16: inside a host with voice settings the Voice buttons open Avatar › Voice (the picker), not a second voice window.
  const showVoiceTab = () => { runtime.current?.setTool(null); setTab('avatar'); openAvatarTab('voice'); };
  const [liveConnected, setLiveConnected] = useState(false);
  const liveExecutor = useRef<(tool: string, args: unknown, signal: AbortSignal) => Promise<unknown>>(async () => { throw new Error('Studio is loading.'); });
  liveExecutor.current = async (tool, raw, signal) => {
    if (!runtime.current || !ready) throw new Error('Studio is loading.');
    const args = raw as Record<string, unknown>;
    if(tool==='avatar_speech_control'){if(!speechPlayback.current)throw new Error('Speech player is not ready.');return speechPlayback.current.control(String(args.command),typeof args.value==='number'?args.value:undefined);}
    if (tool === 'avatar_speech') {
      if (typeof args.data !== 'string' || args.data.length > 12 * 1024 * 1024 || typeof args.duration !== 'number' || args.duration <= 0 || args.duration > 120 || typeof args.target !== 'string') throw new Error('Invalid avatar speech.');
      if(!speechPlayback.current)throw new Error('Speech player is not ready.');
      await speechPlayback.current.load({data:args.data,target:args.target,duration:args.duration,...(typeof args.text==='string'?{text:args.text}:{})});
      return {started:true,target:args.target,mouthSync:args.target==='self'&&liveStage.current?liveStage.current.info.expressionSupported:runtime.current.supportsAvatarExpression(args.target)};
    }
    // How the open place is played (Place settings); saved with the project like a change on the page.
    if (tool === 'place_play') { const { play, changed: moved } = placePlay(project.current.play, raw); if (moved) updateMetadata({ ...project.current, play }); return { play, saved: moved }; }
    // Boards V2–V4: the owner sees the place as one of the agents, like the You menu.
    if (tool === 'view_agent') {
      // A filming camera set before would hide what the agent sees.
      if (args.operation === 'see' && !latestFilm.current.isBusy()) latestFilm.current.reset();
      const { operation, agent, from } = ViewAgentArgs.parse(raw), live = runtime.current;
      if (operation === 'list') return { agents: agentRows.current.map(({ id, name, department, working }) => ({ id, name, department, working: working ?? false })), testing, seeing: live.agentView() };
      if (operation === 'edit') { setTesting(false); return { testing: false }; }
      const row = operation === 'see' ? agentMeant(agentRows.current, agent) : null;
      if (!testing) { if (tab === 'filming') setTab('build'); live.setTool(null); setTesting(true); live.setSimulating(true); }
      if (!live.setAgentView(row ? { id: AGENT_PLAYER + row.id, from: from ?? 'eyes' } : null)) throw new Error('This agent cannot be seen in this place.');
      return { testing: true, seeing: row ? { id: row.id, name: row.name, from: from ?? 'eyes' } : 'you' };
    }
    // The worlds of the open film, like the world menu at the top of Filming.
    if (tool === 'film_worlds') return runFilmWorlds(raw);
    if (tool === 'get_film_cast') return runFilmCast(null);
    if (tool === 'film_cast') return runFilmCast(raw);
    if(tool==='share_studio')return shareStudio(TOOL_ARGS.share_studio.parse(raw));
    if (tool === 'inspect_studio') return { availableWorlds:await storage.list(), projectId: initial.id, ...(project.current.kind === 'film' || project.current.kind === 'series' ? { filmWorlds: worldsIn(project.current) } : {}), world: { style: runtime.current.world.style.base, kind: runtime.current.world.terrain.world?.kind ?? 'empty', seed: runtime.current.world.terrain.world?.seed, spawn: runtime.current.world.spawn, itemCount: runtime.current.world.instances.length }, ...(args.include_checks === true ? { checks: runtime.current.checkWorld() } : {}), workspace: tab, lighting: runtime.current.world.environment.lighting ?? [], speech:speechPlayback.current?.snapshot(), avatar: liveStage.current?.info ?? presentationStage.current?.info ?? runtime.current.avatarState, camera: latestFilm.current.camera, spot: latestFilm.current.avatarSpot(), actorPosition: runtime.current.localPlayer, expressionSupported: liveStage.current?.info.expressionSupported ?? runtime.current.supportsAvatarExpression('self'), plan: latestFilm.current.studio.plan, avatarLive: presentation.snapshot().display, presentation: presentation.snapshot().lastAction };
    if (tool === 'present_avatar') { const { event } = TOOL_ARGS.present_avatar.parse(raw); if(event.kind==='display'&&event.worldId&&event.worldId!==initial.id)await storage.read(event.worldId); const error = presentation.execute(event); if (error) throw new Error(error); return { executed: true, event: event.kind }; }
    // AV-01: the Avatar tab's character (body, shape, muscle, fat, face, colours, view mode, expression, save).
    if (tool === 'avatar_studio') { setTab('avatar'); await new Promise(resolve => setTimeout(resolve, 0)); return runAvatarStudio(TOOL_ARGS.avatar_studio.parse(raw)); }
    if (tool === 'user_avatar_library') {
      const result = await runTool(tool, raw, { userAvatarLibrary, presentAvatar: presentation.execute } as AssistantHost);
      if (!result.ok) throw new Error(result.result); return result.result;
    }
    if (tool === 'list_avatar_motions') {
      const query = AvatarCatalogQuery.parse(raw), entries = [...CORE_ANIMATIONS.map(row => ({ id: row.manifest.id, name: row.manifest.name, categories: motionCategories(row.manifest.name), source: 'native' })), ...avatarMotionEntries().map(row => ({ id: row.id, name: row.name, categories: motionCategories(row.name, row.category), source: 'private-host-library' }))];
      const matching = entries.filter(row => `${row.id} ${row.name}`.toLowerCase().includes(query.query.toLowerCase()) && (!query.category || row.categories.some(category => category.toLowerCase() === query.category!.toLowerCase())));
      return { total: entries.length, matched: matching.length, offset: query.offset, entries: matching.slice(query.offset, query.offset + query.limit), expressions: EXPRESSIONS, expressionSupported: liveStage.current?.info.expressionSupported ?? runtime.current.supportsAvatarExpression('self'), viewportConnected: true };
    }
    // MOTION-LAB: the same controller as the Lab area; an agent's "make best" waits for the owner.
    if (tool === 'motion_lab') { if (lab) { setTab('lab'); await new Promise(resolve => setTimeout(resolve, 0)); } return runMotionLab(lab ?? null, (args as { operation?: unknown }).operation, { kind: 'agent', name: 'MCP agent' }); }
    if (latestFilm.current.isBusy() && !(tool==='studio_action' && (args.operation as {kind?:string})?.kind==='manual_record')) throw new Error('Wait for the current recording.');
    if (tool === 'get_camera') return { camera: latestFilm.current.camera, view: latestFilm.current.cameraView() };
    if (tool === 'set_camera') { latestFilm.current.apply(FilmCamera.parse(args.camera)); return { camera: FilmCamera.parse(args.camera) }; }
    if (tool === 'reset_camera') { latestFilm.current.reset(); return { camera: null }; }
    if (tool === 'studio_action' || tool === 'capture_photo') {
      const operation = tool === 'studio_action' ? FilmStudioOperation.parse(args.operation) : undefined;
      if (operation && (project.current.kind === 'film' || project.current.kind === 'series')) checkFilmWorld(operation);
      setTab('filming');
      const blob = tool === 'capture_photo' ? await latestFilm.current.capturePhoto(args.settings ?? {}, AbortSignal.any([signal, AbortSignal.timeout(20000)])) : await latestFilm.current.handleStudio(operation!, AbortSignal.any([signal, AbortSignal.timeout(60000)]));
      if (blob.type === 'application/json') return JSON.parse(await blob.text());
      if (blob.size > 8 * 1024 * 1024) throw new Error('Live capture exceeds 8 MB. Export it from Studio instead.');
      return { mime: blob.type, data: await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(',')[1]!); reader.onerror = () => reject(new Error('Capture could not be read.')); reader.readAsDataURL(blob); }) };
    }
    // An own picture of the agent: its file joins the project first, so the item has something to show.
    if (tool === 'place_picture') {
      if (tab !== 'build' && tab !== 'items') { setTab('build'); await new Promise(resolve => setTimeout(resolve, 0)); }
      const live = runtime.current, plan = await planPicture(raw, { world: live.world, assets: project.current.assets, heightAt: (x, z) => live.terrainHeightAt(x, z), roofedFloors: () => live.roofedFloors(), whiteRoom: () => live.whiteRoom() });
      const before = project.current.assets;
      if (plan.asset) project.current = { ...project.current, assets: [...before, plan.asset] };
      const refused = hostFor(live, initial.id).apply(plan.commands);
      if (refused) { if (plan.asset) project.current = { ...project.current, assets: project.current.assets.filter(a => a.id !== plan.asset!.id) }; throw new Error(refused); }
      return pictureAnswer(String(args.name), plan);
    }
    // The open place's building tools over the live connection (an agent in the host's chat builds here).
    if (tool in TOOL_ARGS) {
      if (tab !== 'build' && tab !== 'items') { setTab('build'); await new Promise(resolve => setTimeout(resolve, 0)); }
      const before = tool === 'change_building' ? companyBuilding(runtime.current.world) : null;
      const outcome = await runTool(tool, raw, hostFor(runtime.current, initial.id));
      if (!outcome.ok) throw new Error(outcome.result);
      if (tool === 'change_building' && !outcome.result.includes('Nothing was changed')) noteBuilding(runtime.current, before);
      return outcome.result;
    }
    throw new Error('Unsupported live Studio tool.');
  };
  useEffect(() => {
    if (!ready || !options.liveBridge) return;
    return connectLiveStudio(options.liveBridge, initial, { avatar: true, privateLibrary: Boolean(library), filming: true, voice: true, avatarLive: true, sharing: Boolean(options.sharing), motionLab: Boolean(lab), worldTools: true }, (tool, args, signal) => liveExecutor.current(tool, args, signal), setLiveConnected);
  }, [ready, initial.id, options.liveBridge]);
  const shareStudio: NonNullable<AssistantHost['shareStudio']> = async input => {
    if(input.action==='inspect')return {available:Boolean(options.sharing),localOnly:!options.sharing,projectId:initial.id,layouts:AVATAR_LIVE_LAYOUTS};
    if(input.action==='open'){openShare();return {opened:true};}
    if(!options.sharing)throw new Error('Connect your hosting sharing service to create access-controlled links.');
    if(!input.request||input.request.projectId!==initial.id)throw new Error('Choose this project and explicit access settings.');
    return options.sharing.create(input.request);
  };
  beforeClose.current = flush;
  const goHome = async () => { if (await flush()) leave(); };
  // The Lab tab of a world project (Mohamed, 2026-10-20): my lab projects; opening one saves this project first.
  const [labProjects] = useState(() => openOther ? { openMine: async () => { if (await flush()) await openOther(myLabId(await storage.list())); } } : undefined);
  const chooseWallpaper = () => { const live = runtime.current; if (!live || !ready) return; if (tab !== 'build' && tab !== 'items' && tab !== 'wallpaper') setTab('build'); setPreview(DEFAULT_PREVIEW); live.setTool(null); live.selectItems([]); painter.current = paintedView(live.world); setChoosing(true); };
  const closeWallpaper = () => { setChoosing(false); const camera = viewCamera.current; if (painter.current && camera && usualFov.current) { camera.fov = usualFov.current; camera.updateProjectionMatrix(); } painter.current = null; usualFov.current = 0; };
  /** The saved world is what the desktop shows, so the work is saved first. */
  const withWallpaper = async (run: (host: StudioWallpaperOptions) => Promise<void>) => {
    if (!options.wallpaper || wallpaperBusy) return; setWallpaperBusy(true); setError(null);
    try { await run(options.wallpaper); } catch (error) { if (mounted.current) setError(message(error)); } finally { if (mounted.current) setWallpaperBusy(false); }
  };
  /** The tab's choices do not wait for each other: the host shows each one at once. */
  const setWallpaperChoice = (change: WallpaperChange) => { options.wallpaper?.set?.(change).catch(error => { if (mounted.current) setError(message(error)); }); };
  const useWallpaper = (movement: WallpaperMovement, extras?: WallpaperExtras) => void withWallpaper(async host => {
    const live = runtime.current, camera = viewCamera.current, box = container.current; if (!live || !camera || !box) return;
    const { x, y, z } = camera.position, ahead = camera.getWorldDirection(camera.position.clone()), { clientWidth: width, clientHeight: height } = box;
    const position: [number, number, number] = [x, y, z], target: [number, number, number] = [x + ahead.x * 12, y + ahead.y * 12, z + ahead.z * 12], fov = frameFov(camera.fov, wallpaperFrame(width, height).height, height);
    let picture: string | undefined; try { picture = await framePicture('data:image/webp;base64,' + live.capture(1920), width, height); } catch { /* the wallpaper runs without its small picture */ }
    if (!(await save())) return;
    await host.use({ position, target, fov, movement, ...extras, ...(picture ? { picture } : {}) }); if (mounted.current) closeWallpaper();
  });
  const test = (value: boolean) => { if (value) closeWallpaper(); if (value) runtime.current?.setTool(null); setTesting(value); };
  const updateMetadata = (next: StudioProject) => { project.current = next; setMetadata(next); changed(); };
  // The worlds of a film (board G22): the open one is this editor's; another one starts the editor again in it.
  const openWorld = async (id: string, then: AfterWorld = {}) => {
    if (worldsIn(project.current).some(w => w.id === id && w.current)) return;
    if (latestFilm.current.isBusy() || latestFilm.current.studio.isRendering()) throw new Error('Wait for the studio to finish, then open another world.');
    if (!(await flush())) throw new Error('This world could not be saved yet, so it stays open.');
    const next = openFilmWorld(snapshot(), id);
    await queue.current.write(() => storage.write(next)); dirty.current = false;
    afterWorld = { project: initial.id, ...then };
    try { localStorage.setItem('genvr-film-workspace', latestFilm.current.studio.workspace); } catch { /* Optional storage. */ }
    showWorld(next);
  };
  const mine = async (): Promise<MyWorld[]> => (await storage.list()).filter(row => !row.lab && row.id !== initial.id && (!row.kind || row.kind === 'game')).map(row => ({ id: row.id, title: row.title, ...(row.style ? { style: row.style as StyleId } : {}) }));
  const addMine = async (ids: string[]) => {
    const allowed = new Set((await mine()).map(row => row.id));
    if (!ids.length || ids.some(id => !allowed.has(id))) throw new Error('Choose from your own games.');
    const made = addFilmWorlds(snapshot(), await Promise.all(ids.map(id => storage.read(id)))); updateMetadata(made.project); return made.added;
  };
  const makeWorld = (input: Parameters<typeof newFilmWorld>[1]) => { const made = newFilmWorld(snapshot(), input); updateMetadata(made.project); return made.added[0]!; };
  const removeWorld = (id: string) => {
    const used = (latestFilm.current.studio.project.scenes ?? []).filter(s => s.world === id);
    if (used.length) throw new Error(`${used.length === 1 ? `The scene “${used[0]!.name}” is` : `${used.length} scenes are`} filmed in this world. Give them another world first.`);
    updateMetadata(removeFilmWorld(snapshot(), id));
  };
  const isFilm = metadata.kind === 'film' || metadata.kind === 'series', worldList = isFilm ? JSON.stringify(worldsIn(metadata).map(w => ({ id: w.id, title: w.title, style: w.style, current: w.current }))) : '';
  const worldActions = useRef<Omit<FilmWorldsHost, 'list'>>(null as never);
  worldActions.current = { limit: FILM_WORLD_LIMIT, open: openWorld, create: async input => makeWorld(input), mine, addMine, rename: (id, title) => updateMetadata(renameFilmWorld(project.current, id, title)), remove: removeWorld };
  useEffect(() => {
    if (!ready || !worldList) return;
    const now = () => worldActions.current;
    filmWorlds.set({ list: JSON.parse(worldList), limit: FILM_WORLD_LIMIT, open: (id, then) => now().open(id, then), create: input => now().create(input), mine: () => now().mine(), addMine: ids => now().addMine(ids), rename: (id, title) => now().rename(id, title), remove: id => now().remove(id) });
    return () => filmWorlds.set(null);
  }, [ready, worldList]);
  // The cast of a film (G24–G29): its characters, extras and animals come from the same library as My avatar.
  useEffect(() => {
    if (!ready || !isFilm || !library || !userAvatars) return;
    filmCast.set(filmCastHost(library, id => userAvatars.look(id)));
    return () => filmCast.set(null);
  }, [ready, isFilm]);
  useEffect(() => {
    if (!ready || !filming.studio.ready || !worldList || !afterWorld) return;
    const then = afterWorld; afterWorld = null; if (then.project !== initial.id) return;
    const scene = filming.studio.project.scenes?.find(s => s.id === then.scene);
    if (scene) filmScene(filming, scene); else if (then.again) filmAgain(filming, then.again);
  }, [ready, filming.studio.ready, worldList]);
  const runFilmWorlds = async (raw: unknown) => {
    const args = FilmWorldsArgs.parse(raw);
    if (project.current.kind !== 'film' && project.current.kind !== 'series') throw new Error('Open a film or a series first. A game has one world.');
    const answer = (extra: object = {}) => ({ ...extra, limit: FILM_WORLD_LIMIT, worlds: worldsIn(project.current).map(w => ({ ...w, scenes: (latestFilm.current.studio.project.scenes ?? []).filter(s => s.world === w.id).map(s => s.id) })) });
    if (args.operation === 'list') return answer({ mine: await mine() });
    if (args.operation === 'new') { const id = makeWorld({ ...(args.title ? { title: args.title } : {}), style: args.style, sizeTier: args.size }); return answer({ added: [id] }); }
    if (args.operation === 'add_mine') return answer({ added: await addMine(args.projects) });
    if (args.operation === 'rename') { updateMetadata(renameFilmWorld(project.current, args.world, args.title)); return answer(); }
    if (!worldsIn(project.current).some(w => w.id === args.world)) throw new Error('This world is not in the film. Ask for the list first.');
    if (args.operation === 'remove') { removeWorld(args.world); return answer(); }
    if (args.operation === 'scene') { latestFilm.current.studio.must('scene.set', { scene: args.scene, world: args.world }); return answer(); }
    if (worldsIn(project.current).some(w => w.id === args.world && w.current)) return answer({ open: args.world });
    if (latestFilm.current.isBusy() || latestFilm.current.studio.isRendering()) throw new Error('Wait for the studio to finish, then open another world.');
    // The answer leaves first: opening the other world connects this window again.
    setTimeout(() => void openWorld(args.world).catch(error => setError(message(error))), 250);
    return answer({ opening: args.world });
  };
  const runFilmCast = async (raw: unknown) => {
    const args = raw === null ? null : FilmCastArgs.parse(raw), host = filmCast.get();
    if (project.current.kind !== 'film' && project.current.kind !== 'series') throw new Error('Open a film or a series first.');
    if (!host) throw new Error('This Studio has no character library.');
    const studio = () => latestFilm.current.studio, people = await host.people(), known = (body?: string) => people.find(p => p.body === body)?.name ?? body;
    const body = async (id: string) => {
      const person = people.find(p => p.id === id || p.body === id); if (!person) throw new Error(`There is no character “${id}” in the library. See get_film_cast.`);
      const ready = person.body ?? await host.body(person.id); await host.load(ready); person.body = ready; return ready;
    };
    const now = () => ({ main_characters: (studio().snapshot().project.cast ?? []).map(c => ({ cast: c.id, name: c.name, role: c.role, actor: c.actor, look: c.look ? known(c.look.body) : null })),
      groups: (studio().snapshot().project.groups ?? []).map(g => ({ ...g, looks: g.looks.map(known) })) });
    if (!args) return { ...now(), library: people.map(p => ({ id: p.id, name: p.name, ...(p.set ? { set: p.set.name } : {}), kind: animalKind(p) ?? 'person' })) };
    if (latestFilm.current.isBusy() || studio().isRendering()) throw new Error('Wait for the studio to finish first.');
    if (args.operation === 'main') {
      const members = studio().snapshot().project.cast ?? [], missing = args.main_characters.find(m => !members.some(c => c.id === m.cast));
      if (missing) throw new Error(`There is no main character “${missing.cast}”. See get_film_cast.`);
      // Every look is ready before anything changes, so an unknown character leaves the cast as it was.
      const looks: (string | undefined)[] = []; for (const m of args.main_characters) looks.push(m.character ? await body(m.character) : undefined);
      args.main_characters.forEach((m, i) => {
        const member = studio().snapshot().project.cast!.find(c => c.id === m.cast)!, name = m.name ?? member.name;
        studio().must('cast.set', { cast: member.id, ...(m.name ? { name } : {}), ...(looks[i] ? { look: readCharacterRecipe({ ...(member.look ?? DEFAULT_CHARACTER_RECIPE), name, body: looks[i] }), actor: member.id } : {}) });
      });
      return now();
    }
    const { operation: _operation, group, characters, x, z, kind, ...rest } = args;
    if ((x === undefined) !== (z === undefined)) throw new Error('Send x and z together.');
    if (!group && (!kind || !characters || x === undefined)) throw new Error('A new group needs kind, characters, x and z.');
    const looks: string[] = []; for (const id of characters ?? []) looks.push(await body(id));
    const world = worldsIn(project.current).find(w => w.current)?.id;
    const fields = { ...rest, ...(looks.length ? { looks: [...new Set(looks)] } : {}), ...(x !== undefined && z !== undefined ? { at: { x, z }, ...(world ? { world } : {}) } : {}) };
    if (group) { studio().must('group.set', { group, ...fields }); return { group, ...now() }; }
    const { follow, ...fresh } = fields;
    const made = studio().must('group.add', { name: kind === 'people' ? 'Extras' : 'Animals', ...fresh, kind, ...(follow ? { follow } : {}) });
    return { group: made, ...now() };
  };
  /** Steps an agent sends name real worlds, and a scene is recorded in its own world. */
  const checkFilmWorld = (operation: FilmStudioOperation) => {
    const list = worldsIn(project.current), steps = operation.kind === 'command' ? [operation] : operation.kind === 'batch' ? operation.steps : [];
    for (const step of steps) if ((step.id === 'scene.add' || step.id === 'scene.set') && step.args.world !== undefined && !list.some(w => w.id === step.args.world)) throw new Error('This world is not in the film. See film_worlds.');
    const scene = operation.kind === 'record' && operation.scene_id ? latestFilm.current.studio.project.scenes?.find(s => s.id === operation.scene_id) : undefined, world = scene && list.find(w => w.id === scene.world);
    if (world && !world.current) throw new Error(`This scene is filmed in “${world.title}”. Open it first with film_worlds (operation open, world ${world.id}).`);
  };
  return <StudioHostProvider value={{ platform: false,
    hostPicker: !!library?.choose,
    userAvatarControls: library ? (section, search, _onSelfBody, target) => { return <>{section === 'motions' ? <MadeMotionsPanel moves={madeMoves} /> : null}<UserAvatarPanel storage={library} section={section} search={search} agents={presentationAgents} assign={assignUserAvatar} play={playUserMotion} remove={id => deleteUserAvatar(id, 'owner')} deleted={lastDeleted} target={target} current={async who => { const body = project.current.avatarBodies?.[who]; return body ? `builtin:${body}` : await library.assignment(initial.id, who); }} /></>; } : undefined,
    presentationControls: options.presentation?.enabled === false ? undefined : (section, search, target) => <PresentationControls controller={presentation} section={section} search={search} agents={presentationAgents} target={target} />,
    presentationTargets: () => presentationAgents,
    presentationOverlay: () => options.presentation?.enabled === false ? null : <PresentationViewport controller={presentation} />,
    shareStudio, share: openShare,
    ...(options.sendFilm ? { sendFilm: options.sendFilm } : {}),
    avatarLive: () => { presentation.execute({kind:'display',open:true}); },
    ...(options.liveBridge ? { openVoice: () => setVoiceOpen(true) } : {}),
    ...(voicePicker ? { voicePicker } : {}),
    ...(library?.recipes && library.saveRecipe && library.undoRecipe ? { characterLibrary: { source: library.source ?? 'In your avatar library', list: () => library.recipes!(), save: entry => library.saveRecipe!(entry), undo: avatar => library.undoRecipe!(avatar) } } : {}),
    characterRecipe: recipe => { const key=JSON.stringify(recipe); if(key!==liveRecipeKey.current){liveRecipeKey.current=key;setLiveRecipe(recipe);} },
    characterLook: look => { const key = JSON.stringify(look); if (runtime.current && key !== characterFingerprint.current) { runtime.current.setAvatarLook(look); characterFingerprint.current = key; } },
    userAvatarLibrary, avatarVoice,
    characterBody: change => { selfLibraryBody.current = change; return () => { if (selfLibraryBody.current === change) selfLibraryBody.current = undefined; }; },
    presentationStage: stage => { presentationStage.current = stage; },
    presentAvatar: presentation.execute, presentationInfo: () => presentation.describe() + "; Available targets: self, " + presentationAgents.map(row => `${row.id} (${row.name})`).join(", "), ...(options.catalog ? { catalog: options.catalog } : {}), ...(options.model ? { model: options.model } : {}),
    ...(options.chat ? { chat: { ...chatInfo, place, ...(options.chat.chooseAnswerer ? { chooseAnswerer: options.chat.chooseAnswerer } : {}), ...(options.chat.openChat ? { openChat: options.chat.openChat } : {}), ...(options.chat.openFolder ? { openFolder: options.chat.openFolder } : {}), ...(options.chat.send ? { send: options.chat.send } : {}) } } : {}), ...(options.wallpaper && (wallpaper.settings || wallpaper.made === false) ? { wallpaperPanel: () => <WallpaperTab state={wallpaper} busy={wallpaperBusy} moving={tab === 'wallpaper' && runtime.current ? movingThings(runtime.current.world, project.current.assets) : []} selected={status.selected?.instanceId}
      onSet={setWallpaperChoice} onMake={options.wallpaper?.make ? () => void withWallpaper(async host => { if (await save()) await host.make!(); }) : undefined} onPick={id => { runtime.current?.setTool('select'); runtime.current?.selectItems([id]); }} /> } : {}), ...(options.wallpaper && wallpaper.made !== false ? { wallpaper: { Button: WallpaperButton, bar: { running: wallpaper.running, choosing, busy: wallpaperBusy, ...(wallpaper.unavailable ? { unavailable: wallpaper.unavailable } : {}), choose: chooseWallpaper, update: () => void withWallpaper(async host => { if (await save()) await host.update(); }), stop: () => void withWallpaper(host => host.stop()) } } } : {}), leave: () => { void goHome(); }, settings: () => setSettings(true) }}>
    <div className="flex h-dvh flex-col overflow-hidden bg-paper text-ink">
      <div style={embedLayout || desktop ? { display: 'none' } : undefined} className="flex h-12 shrink-0 items-center gap-1 border-b border-ink/10 bg-surface px-2">
        <IconButton label="My projects" disabled={(!ready && !error) || filming.busy || filming.studio.rendering} onClick={() => void goHome()}><House className="size-4" /></IconButton>
        <span className="truncate text-xs font-bold">Local Studio</span>{options.liveBridge ? <span role="status" aria-label="Live MCP connection" className="rounded-full border border-ink/10 px-2 py-1 text-[10px]">{liveConnected ? 'MCP connected' : 'MCP connecting'}</span> : null}{agentCount !== null ? <span className="text-xs" role="status">{agentCount} agents</span> : null}
        <span className="min-w-0 flex-1 truncate text-xs text-ink/60" role="status">{saved}</span>
        <IconButton label="Save project" disabled={!ready} onClick={() => void save()}><Save className="size-4" /></IconButton>
        <IconButton label="Export project" disabled={!ready} onClick={() => { try { download(snapshot()); } catch (error) { setError(message(error)); } }}><Download className="size-4" /></IconButton>
        {options.liveBridge ? <IconButton label="Avatar voice" disabled={!ready} onClick={() => { if (voicePicker) showVoiceTab(); else setVoiceOpen(value => !value); }}><Mic className="size-4" /></IconButton> : null}
        <IconButton label="Place settings" disabled={!ready} onClick={() => setSettings(true)}><Settings2 className="size-4" /></IconButton>
        {!desktop ? <><IconButton label="Avatar Live" onClick={()=>presentation.execute({kind:'display',open:true})}><Monitor className="size-4"/></IconButton><IconButton label="Share" onClick={openShare}><Share2 className="size-4"/></IconButton></>:null}
        {!desktop ? <IconButton label="Filming" disabled={!ready} onClick={() => { runtime.current?.setTool(null); setTab('filming'); }}><Clapperboard className="size-4" /></IconButton> : null}
      </div>
      {error ? <div role="alert" className="flex items-center gap-2 bg-coral px-3 py-2 text-sm text-white"><span className="flex-1">{error}</span><button aria-label="Dismiss error" onClick={() => setError(null)}><X className="size-4" /></button></div> : null}
      {voiceOpen && options.liveBridge ? <VoicePanel connection={options.liveBridge} projectId={initial.id} agents={presentationAgents} playerHost={setVoicePlayerHost} close={()=>setVoiceOpen(false)} /> : null}
      {shareOpen?<ShareDialog projectId={initial.id} layout={presentationState.display.layout} display={presentationState.display} preview={sharePreview} initialSurface={presentationState.display.open?'avatar-live':'world'} preparing={sharePreparing} previewError={sharePreviewError} requestPreview={()=>{if(liveStage.current)void openShare();else{sharePreviewPending.current=true;presentation.execute({kind:'display',open:true});}}} sharing={options.sharing} close={()=>setShareOpen(false)}/>:null}
      {presentationState.display.open ? <AvatarLive controller={presentation} recipe={liveRecipe} onStage={stage=>{liveStage.current=stage;if(stage&&sharePreviewPending.current){sharePreviewPending.current=false;void openShare();}}} projectId={initial.id} embedded={Boolean(embedLayout)} onShare={openShare} playerHost={setLivePlayerHost} worldViewport={container.current} onWorldRendered={canvas=>{const callback=worldPreview.current;if(callback){worldPreview.current=null;callback(canvas);}}} worldStorage={storage} currentProject={()=>project.current} characters={<LiveCharacters editor={sharedCharacter.current}/>} voice={<><QuickVoice filming={filming}/>{options.voiceSettings?<button className="mt-3 rounded border border-ink/20 p-2 text-xs" onClick={options.voiceSettings}>Voice settings</button>:<button className="mt-3 rounded border border-ink/20 p-2 text-xs" onClick={()=>setVoiceOpen(true)}>Open voice generator</button>}</>}/> : null}
      <main inert={presentationState.display.open||undefined} style={embedLayout?{display:'none'}:desktop ? studioGrid(layout, testing, tab === 'filming') : undefined} className="relative min-h-0 flex-1">
        <div className="relative min-h-0 min-w-0 overflow-hidden" style={desktop ? { gridArea: 'viewport', visibility: preview.model ? 'hidden' : undefined } : { height: '100%' }}>
          <div ref={container} className="h-full w-full" />
          {ready && !testing ? <BuildingNotice runtime={runtime} /> : null}

          {ready && (tab !== 'avatar' || testing) && options.presentation?.enabled !== false ? <PresentationViewport controller={presentation} agents={presentationAgents} /> : null}
          {!ready ? <p className="absolute inset-x-0 top-1/2 text-center text-sm">{error ? 'Could not open the world' : 'Loading world'}</p> : null}
        </div>
        <div style={{...(desktop?{gridArea:'viewport'}:{}),...(presentationState.display.open?{position:'fixed',left:0,right:0,bottom:0,zIndex:140}:{} )}} className={desktop?'pointer-events-none relative z-30 min-h-0 min-w-0':'pointer-events-none absolute inset-0 z-30'}><AvatarSpeechPlayer portal={voicePlayerHost??livePlayerHost} register={registerSpeech} mouth={(target,shape)=>{runtime.current?.setSpeechMouth(target,shape);if(target==='self'){presentationStage.current?.setMouth(shape);liveStage.current?.setMouth(shape);}}} recording={stream=>runtime.current?.setVoiceRecordingStream(stream)} /></div>
        {ready && desktop ? <StudioChrome onCharacter={editor=>{sharedCharacter.current=editor;}} runtime={runtime} filming={filming} placeId={initial.id} devices={metadata.play.devices} isOwner status={status}
          title={metadata.title} saveText={saved} style={runtime.current?.world.style.base ?? initial.world.style.base}
          layout={layout} onLayout={setLayout} tab={tab} onTab={next => { closeWallpaper(); setTab(next); setPreview(DEFAULT_PREVIEW); }} preview={preview} onPreview={next => {
            if (next.model && options.storage) { setError('Device preview requires the default local project storage.'); return; }
            void save().then(ok => { if (ok) setPreview(next); });
          }}
          testing={testing} onTesting={test} logs={logs} onClearLogs={() => setLogs([])} onStyle={() => changed()} lab={lab} labProjects={labProjects} /> : null}
        {preview.model && desktop ? <DeviceEmulator placeId={initial.id} model={preview.model} orientation={preview.orientation} zoom={preview.zoom} reloadKey={preview.reloadKey}
          source={`?studioPreview=${initial.id}&touch=${preview.model.kind === 'phone' || preview.model.kind === 'tablet' ? '1' : '0'}`} /> : null}
        {choosing && ready && !testing ? <div style={desktop ? { gridArea: 'viewport' } : undefined} className={desktop ? 'pointer-events-none relative z-40 min-h-0 min-w-0' : 'pointer-events-none absolute inset-0 z-40'}><WallpaperChooser painted={Boolean(painter.current)} movement={wallpaper.movement ?? 'still'} extras={wallpaper.depth !== undefined && wallpaper.frame !== undefined ? { depth: wallpaper.depth, frame: wallpaper.frame } : undefined} busy={wallpaperBusy} onCancel={closeWallpaper} onUse={useWallpaper} /></div> : null}
        {wallpaper.steps && desktop && ready && !testing && !choosing && !preview.model && !presentationState.display.open && (tab === 'build' || tab === 'items' || tab === 'wallpaper') && !(status.tool && status.tool !== 'select') && !status.selected
          ? <div style={{ gridArea: 'viewport' }} className="pointer-events-none relative z-30 min-h-0 min-w-0"><WallpaperStepRow steps={wallpaper.steps} onStep={options.wallpaper?.step ? step => void withWallpaper(host => host.step!(step)) : undefined} /></div> : null}
        {ready && !testing && !choosing && tab !== 'lab' && (desktop || tab !== 'filming') ? (desktop
          // Inside the 3D view (BUILD-B1): hints and the drawing bar never cover the docks.
          ? <div style={{ gridArea: 'viewport' }} className="pointer-events-none relative z-30 min-h-0 min-w-0"><BuildPanel runtime={runtime} status={status} studio contextMenu={tab === 'build' || tab === 'items'} placeId={initial.id} onTest={() => test(true)} /></div>
          : <BuildPanel runtime={runtime} status={status} studio={false} placeId={initial.id} onTest={() => test(true)} />) : null}
        {!desktop && testing && !wholeWorld ? <button className="absolute right-3 top-3 rounded-lg bg-surface px-3 py-2 font-bold" onClick={() => setTesting(false)}>Stop test</button> : null}
        {ready && !status.tool && (testing || (tab !== 'filming' && tab !== 'avatar' && tab !== 'lab')) && !preview.model ? <PlayControls runtime={runtime} raised={!desktop && !testing} forceTouch={!desktop} dash={testing && initial.play.view === 'side' && initial.play.moves.includes('dash')} /> : null}
        {ready && testing && !preview.model && !settings ? <TravelMenu runtime={runtime} /> : null}
        {wholeWorld && !settings ? <AgentView runtime={runtime} rows={viewRows} onStop={() => setTesting(false)} onSeen={setSeeing} onChat={options.onAgentChat ? id => options.onAgentChat!(id.slice(AGENT_PLAYER.length)) : undefined} /> : null}
        {ready && testing && !preview.model && !seeing ? <MoveKeys runtime={runtime} made={madeOnKeys} active /> : null}
        {!desktop && !testing && tab === 'filming' && ready ? <PhoneFilming filming={filming} onClose={() => setTab('build')} /> : null}
      </main>
      {desktop && !embedLayout && !wholeWorld ? (
        // ITEMS-I10: on the computer the top strip becomes a thin status bar at the bottom, like Dpro.
        <footer aria-label="Status bar" className="flex h-6 shrink-0 items-center gap-0.5 overflow-x-auto whitespace-nowrap border-t border-ink/10 bg-surface px-1.5 text-[11px] text-ink/60 [scrollbar-width:none] [&>*]:shrink-0">
          {options.liveBridge ? <span role="status" aria-label="Live MCP connection" className="inline-flex h-5 items-center gap-1.5 px-1.5"><span aria-hidden className={`size-1.5 rounded-full ${liveConnected ? 'bg-emerald-500' : 'bg-amber-500'}`} />{liveConnected ? 'MCP connected' : 'MCP connecting'}</span> : null}
          <span className="inline-flex h-5 items-center px-1.5">Local Studio</span>
          {agentCount !== null ? <span role="status" className="inline-flex h-5 items-center px-1.5">{agentCount} agents</span> : null}
          <span role="status" className="inline-flex h-5 min-w-0 items-center truncate px-1.5">{saved}</span>
          <button type="button" aria-pressed={layout.bottomOpen} onClick={() => setLayout({ ...layout, bottomOpen: !layout.bottomOpen })} title={layout.bottomOpen ? 'Fold the bottom panel' : 'Open the Debug panel'} className="inline-flex h-5 items-center gap-1 rounded px-1.5 hover:bg-ink/10 hover:text-ink">
            <ChevronUp className={`size-3 transition-transform ${layout.bottomOpen ? 'rotate-180' : ''}`} aria-hidden />Debug{logs.length ? ` · ${logs.length}` : ' · no messages'}
          </button>
          <span className="flex-1" />
          <button type="button" disabled={!ready} onClick={() => void save()} title="Save project (Ctrl+S)" className="inline-flex h-5 items-center gap-1 rounded px-1.5 hover:bg-ink/10 hover:text-ink disabled:opacity-40"><Save className="size-3" aria-hidden />Save</button>
          <button type="button" disabled={!ready} onClick={() => { try { download(snapshot()); } catch (error) { setError(message(error)); } }} title="Export project" className="inline-flex h-5 items-center gap-1 rounded px-1.5 hover:bg-ink/10 hover:text-ink disabled:opacity-40"><Download className="size-3" aria-hidden />Export</button>
          {options.liveBridge ? <button type="button" disabled={!ready} aria-pressed={voicePicker ? undefined : voiceOpen} onClick={() => { if (voicePicker) showVoiceTab(); else setVoiceOpen(value => !value); }} title="Avatar voice" className="inline-flex h-5 items-center gap-1 rounded px-1.5 hover:bg-ink/10 hover:text-ink disabled:opacity-40"><Mic className="size-3" aria-hidden />Voice</button> : null}
          <button type="button" disabled={!ready} onClick={() => setSettings(true)} title="Place settings" className="inline-flex h-5 items-center gap-1 rounded px-1.5 hover:bg-ink/10 hover:text-ink disabled:opacity-40"><Settings2 className="size-3" aria-hidden />Place settings</button>
          <button type="button" disabled={(!ready && !error) || filming.busy || filming.studio.rendering} onClick={() => void goHome()} title="My projects" className="inline-flex h-5 items-center gap-1 rounded px-1.5 hover:bg-ink/10 hover:text-ink disabled:opacity-40"><House className="size-3" aria-hidden />My projects</button>
        </footer>
      ) : null}
      {pendingDelete ? <DeleteConfirm key={pendingDelete.ids.join()} request={pendingDelete} answer={deleteGate.answer.bind(deleteGate)} /> : null}
      {settings ? <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setSettings(false)}>
        <section role="dialog" aria-modal="true" aria-label="Place settings" className="max-h-[90dvh] w-full max-w-xl overflow-auto rounded-lg bg-surface p-5 shadow-xl" onClick={event => event.stopPropagation()}>
          <div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-bold">Place settings</h2><IconButton label="Close settings" onClick={() => setSettings(false)}><X className="size-5" /></IconButton></div>
          <label className="mb-5 block text-sm font-bold">Name<input className="mt-2 w-full rounded border border-ink/20 bg-paper p-2" value={metadata.title} maxLength={120} onChange={event => updateMetadata({ ...project.current, title: event.target.value })} /></label>
          <PlaySettingsPicker value={metadata.play} onChange={play => updateMetadata({ ...project.current, play })} />
          <p className="mt-5 text-sm text-ink/60">Access: private local project</p>
          <p className="mt-2 text-xs text-ink/60">{metadata.play.view !== initial.play.view || JSON.stringify(metadata.play.moves) !== JSON.stringify(initial.play.moves) ? 'Saved play settings apply when this project is reopened.' : ''}</p>
        </section>
      </div> : null}
    </div>
  </StudioHostProvider>;
}

function App({ options, beforeClose }: { options: MountedOptions; beforeClose: BeforeClose }) {
  const [place, setPlace] = useState(() => options.openLive || location.hash === '#live' ? 'live' : location.hash === '#films' ? 'films' : 'games');
  useEffect(() => {
    const sync = async () => {
      if (place === 'live' && location.hash !== '#live' && !(await beforeClose.current())) {
        history.replaceState(history.state, '', '#live');
        return;
      }
      setPlace(location.hash === '#live' ? 'live' : location.hash === '#films' ? 'films' : 'games');
    };
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, [beforeClose, place]);
  const [storage] = useState(() => options.storage ?? browserStudioStorage());
  const [project, setProject] = useState<StudioProject | null>(null), [recent, setRecent] = useState<Array<{ id: string; title: string }>>([]);
  // An empty place opens on light squares; the object stays the same while this work is open.
  const shown = useMemo(() => project && withEmptyGround(project), [project]);
  const [error, setError] = useState<string | null>(null), picker = useRef<HTMLInputElement>(null);
  const refresh = () => { void storage.list().then(setRecent).catch(error => setError(message(error))); };
  useEffect(() => { refresh(); const id=new URLSearchParams(window.location.search).get('project')??options.initialProjectId; if(id)void open(id); else if(options.openLab)void openMyLab().catch(error => setError(message(error))); }, []);
  // A film or series made in a host's New film page, or by an agent, waits here for its lesson questions (E-Learning looks).
  const [lessonFor, setLessonFor] = useState<StudioProject | null>(null), [planning, setPlanning] = useState(false);
  const openFilm = async (next: StudioProject, lesson?: LessonSetup) => {
    await saveFilm(`sdk-studio:${next.id}`, { project: filmFromStart(next, lesson), assets: [] });
    // Look films are edited, not shot in the 3D world: open the Edit workspace.
    try { localStorage.setItem('genvr-film-workspace', startLook(next) ? 'edit' : 'shoot'); } catch { /* Optional storage. */ }
    setLessonFor(null); setProject(next);
  };
  const openProject = async (next: StudioProject) => {
    const film = next.lab ? undefined : await saveFilm(`sdk-studio:${next.id}`);
    if (!next.lab && !next.kind) {
      // Saved before kinds existed. A film that cannot be read is reported by Filming itself; its project still opens.
      let kind: StudioProject['kind'];
      try { kind = kindFromFilm(film ? migrate(film.project, film.plan) : undefined); } catch { kind = undefined; }
      if (kind && kind !== 'game') { next = { ...next, kind }; await storage.write(next); }
    }
    if (next.film && next.kind !== 'game' && !film) {
      if (startLook(next)?.group === 'elearning') { setLessonFor(next); return; }
      await openFilm(next); return;
    }
    setProject(next);
  };
  const open = async (id: string) => { try { await openProject(await storage.read(id)); setError(null); } catch (error) { setError(message(error)); } };
  // One motion lab (Mohamed, 2026-10-20): Motion lab opens mine, and makes it only the first time.
  const makeLab = async () => { const next = createLabProject(newLabData()); await storage.write(next); return next; };
  const openMyLab = async () => { const id = myLabId(await storage.list()); setProject(id ? await storage.read(id) : await makeLab()); setError(null); };
  const [filmStart, setFilmStart] = useState<string | null>(null);
  const create = async ({ style, worldKind, play }: CreationOptions) => {
    const next: StudioProject = { ...createStudioProject(style, worldKind, play), kind: 'game' }; await storage.write(next); setProject(next);
  };
  // Board FL3: Pick a style › Films. A plain place with no placed items, and an empty film whose look is
  // saved in Film settings; it opens on Filming. Nothing is generated until the person asks.
  const createFilm = async (look: FilmLook, lesson?: LessonSetup) => {
    const next: StudioProject = { ...createStudioProject('blocky', 'empty'), title: lesson?.topic ?? `${look.name} film`, kind: 'film' };
    // The look's example film opens straight in the editor (like Open project file); without one, the film starts empty.
    let film = emptyFilm(), assets: Array<{ id: string; blob: Blob }> = [];
    const folder = options.filmLookExamples === false ? null : options.filmLookExamples ?? '/film-looks/';
    // A lesson the teacher just described starts fresh: the example's own lesson must never replace their setup.
    if (folder && !lesson) try {
      const response = await fetch(`${folder}${look.id}.genvrfilm`);
      if (response.ok) {
        const example = readFilmFile(new Uint8Array(await response.arrayBuffer()));
        film = example.project; assets = example.assets.map(a => ({ id: a.id, blob: new Blob([a.bytes as BlobPart], { type: a.type }) }));
      }
    } catch { /* No example: an empty film in this look. */ }
    film.settings = { ...filmSettings(film), name: filmSettings(film).name || next.title.slice(0, 80), look: look.id };
    // Screen films (FL7) without an example: a short post is tall 9:16 with big captions; the first recording sets the size anyway.
    if (look.group === 'screen' && !film.media.length && look.id === 'screen-short-post') {
      film.size = { width: 1080, height: 1920 };
      film.settings = { ...film.settings, caption: { ...film.settings.caption, size: 'large' } };
    }
    // E-Learning films (EL2): the lesson the teacher described, its parts as scenes, captions in the chosen languages.
    if (lesson) {
      if (look.id === 'learn-short-clip' && !film.media.length) film.size = { width: 1080, height: 1920 };
      film = addLesson(film, lesson);
    }
    await saveFilm(`sdk-studio:${next.id}`, { project: film, assets });
    // Look films are edited, not shot in the 3D world: open the Edit workspace.
    try { localStorage.setItem('genvr-film-workspace', 'edit'); } catch { /* Optional storage. */ }
    await storage.write(next); setFilmStart(next.id); setProject(next);
  };
  const previewId = new URLSearchParams(location.search).get('studioPreview');
  if (previewId) return <PlayerPreview id={previewId} storage={storage} options={options} />;
  if (!project && place!=='live') beforeClose.current = async () => true;
  const lessonLook = lessonFor ? startLook(lessonFor) : undefined;
  if (lessonFor && lessonLook) {
    const plan = async (setup?: LessonSetup) => { setPlanning(true); try { await openFilm(lessonFor, setup); setError(null); } catch (error) { setError(message(error)); } finally { setPlanning(false); } };
    // Cancel opens the film without a lesson; the lesson can be planned later in Story.
    return <div className="min-h-dvh bg-paper text-ink"><NewLessonDialog look={lessonLook} startLanguages={lessonFor.film?.languages?.map(l => l.lang) ?? []} busy={planning} error={error} onPlan={setup => void plan(setup)} onCancel={() => void plan()} /></div>;
  }
  if (!project && place === 'live') return <><input ref={picker} type="file" hidden accept=".genvr-studio,.genvr-world,application/json" onChange={async event=>{
    const file=event.target.files?.[0];event.target.value='';if(!file)return;
    try{if(file.size>STUDIO_PROJECT_BYTES)throw Error('Project exceeds 64 MB.');const next={...importStudioProject(await file.text()),id:crypto.randomUUID()};await storage.write(next);setProject(next)}
    catch(e){setError(message(e))}
  }}/>{error&&<div role="alert">{error}</div>}<Live integration={options.liveHost} home={options.onHome} direct={typeof options.openLive==="object"&&"id" in options.openLive?options.openLive.id:undefined} look={typeof options.openLive==="object"&&"kit" in options.openLive?options.openLive.kit:undefined} beforeClose={beforeClose} host={options.liveStorage} embedded={!!options.onHome} bridge={options.liveBridge} importProject={()=>picker.current?.click()} lab={()=>void openMyLab().catch(e=>setError(message(e)))} leave={target => { if(options.onHome){options.onHome();return} location.hash = target; setPlace(target); }} /></>;
  return project && shown ? <Editor key={`${project.id}:${project.worlds?.current ?? ''}`} showWorld={setProject} initial={shown} storage={storage} options={options} beforeClose={beforeClose} startFilming={filmStart === project.id || project.kind === 'film' || project.kind === 'series'} leave={() => { if (options.onHome) { options.onHome(); return; } setProject(null); refresh(); }}
    openOther={async id => { if (id) { setProject(await storage.read(id)); return; } setProject(await makeLab()); }} /> : options.onHome && (!options.showCreateFlow || options.initialProjectId || options.openLab) ? <div className="min-h-dvh bg-paper text-ink">{error ? <p role="alert" className="mx-auto max-w-4xl p-4 text-coral">{error}</p> : null}</div> : <div className="min-h-dvh bg-paper text-ink">
    <header className="flex min-h-14 flex-wrap items-center gap-3 border-b border-ink/10 bg-surface px-4 py-2">
      <strong>Genvr Studio</strong>
      {recent.length ? <select aria-label="Open project" className="min-w-0 max-w-full rounded border border-ink/20 bg-paper p-2 text-sm" value="" onChange={event => void open(event.target.value)}><option value="" disabled>My projects</option>{recent.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select> : null}
      <IconButton label="Import project" onClick={() => picker.current?.click()}><FolderOpen className="size-4" /></IconButton>
      <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-ink/20 px-3 py-1.5 text-xs font-bold" title="My motion lab: a test world for making and training motion (made the first time)" onClick={async () => { try { await openMyLab(); } catch (error) { setError(message(error)); } }}><FlaskConical className="size-4" aria-hidden />Motion lab</button>
    </header>
    <input ref={picker} type="file" accept=".genvr-studio,.genvr-world,application/json" className="hidden" aria-label="Project file" onChange={async event => {
      const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
      try { if (file.size > STUDIO_PROJECT_BYTES) throw new Error('Studio project exceeds 64 MB.'); const next = { ...importStudioProject(await file.text()), id: crypto.randomUUID() }; await storage.write(next); setProject(next); setError(null); }
      catch (error) { setError(message(error)); }
    }} />
    {error ? <p role="alert" className="mx-auto max-w-4xl p-4 text-coral">{error}</p> : null}
    <CreateFlow onLive={() => { location.hash = 'live'; setPlace('live'); }} startInFilms={place === 'films'} onCreate={create} onCreateFilm={createFilm} onImport={() => picker.current?.click()} />
  </div>;
}

function PlayerPreview({ id, storage, options }: { id: string; storage: StudioStorage; options: StudioOptions }) {
  const container = useRef<HTMLDivElement>(null), [error, setError] = useState<string | null>(null);
  const player = useRef<GenvrRuntime | null>(null), [project, setProject] = useState<StudioProject | null>(null);
  const touch = new URLSearchParams(location.search).get('touch') === '1';
  useEffect(() => {
    const abort = new AbortController(); let runtime: GenvrRuntime | undefined, loaded: StudioProject | null = null;
    void storage.read(id).then(project => { setProject(project); loaded = project; return createRuntime({ container: container.current!, world: project.world, terrainChunks: project.terrainChunks,
      editable: false, playView: project.play.view, sideMoves: project.play.moves, forceWebGL: options.forceWebGL, loadSignal: abort.signal,
      emulateTouch: touch,
      fetchPackage: async id => { const asset = project.assets.find(a => a.id === id); if (!asset) throw new Error('Local asset missing.');
        return { id, manifest: asset.manifest, files: asset.files.map(f => ({ path: f.path, contentType: f.contentType, size: atob(f.data).length, url: `data:${f.contentType};base64,${f.data}` })) }; },
    }); }).then(view => { if (abort.signal.aborted) view.dispose(); else { runtime = view; player.current = view;
      // Board M19: the place's made motions on keys and instead of base moves.
      view.setMadeMoves((loaded?.madeMoves ?? []).map(m => ({ id: m.id, motion: m.motion, once: m.once, slot: m.slot, replaces: m.replaces }))); } }).catch(error => { if (!abort.signal.aborted) setError(message(error)); });
    return () => { abort.abort(); runtime?.dispose(); player.current = null; };
  }, [id]);
  return <div className="relative h-dvh w-full"><div ref={container} className="h-full w-full" />{error ? <p role="alert">{error}</p> : null}
    {project ? <PlayControls runtime={player} raised={false} forceTouch={touch} dash={project.play.view === 'side' && project.play.moves.includes('dash')} /> : null}
    {project ? <MoveKeys runtime={player} made={Object.fromEntries((project.madeMoves ?? []).flatMap(m => m.slot !== undefined ? [[m.slot, m.name]] : []))} active /> : null}</div>;
}

let mounted = false;
/** A local Studio owns its isolated bundled platform transport until disposed. */
export { mountMarket, type MarketOptions } from './market';
export function mountStudio(container: HTMLElement, options: StudioOptions = {}) {
  if (mounted) throw new Error('Only one Studio can be mounted per SDK module. Dispose it before mounting another.');
  mounted = true;
  const chatStore = options.chat ? createChatStore(options.chat) : undefined;
  const wallpaperStore = options.wallpaper ? createWallpaperStore(options.wallpaper) : undefined;
  const mountedOptions: MountedOptions = { ...options, ...(wallpaperStore ? { wallpaperStore } : {}), userLibrary: options.userLibrary ?? { scope: 'genvr-user-library' }, liveBridge: options.liveBridge ?? liveStudioOptions(), ...(chatStore ? { chatStore } : {}) };
  const restoreMotions = options.motionLibrary ? registerAvatarMotionLibrary(options.motionLibrary) : undefined;
  keepMediaIn(options.recordings ?? null);
  const restore = setPlatformEnabled(false), root = createRoot(container);
  const beforeClose: BeforeClose = { current: async () => true };
  root.render(<App options={mountedOptions} beforeClose={beforeClose} />);
  return {
    /** Board W1: what the host's chat shows now (its folder, who answers); needs the chat option. */
    chatBeside: true as const,
    setChat(info: unknown) { if (!chatStore) throw new Error('Mount the Studio with the chat option first.'); chatStore.set(info); },
    /** True when this Studio has the wallpaper button. */
    wallpaper: true as const,
    /** What the wallpaper button shows now; needs the wallpaper option. */
    setWallpaper(state: StudioWallpaperState) { if (!wallpaperStore) throw new Error('Mount the Studio with the wallpaper option first.'); wallpaperStore.set(state); },
    async dispose() { if (!(await beforeClose.current())) return false; root.unmount(); keepMediaIn(null); restoreMotions?.(); restore(); mounted = false; return true; } };
}


/** Mount the same legacy presentation over an existing room or background avatar viewport. */
export function mountAvatarPresentation(container: HTMLElement, runtime: Pick<GenvrRuntime, 'presentAnimation' | 'presentExpression'>, options: AvatarPresentationOptions = {}) {
  const controller = new AvatarPresentation(() => runtime, options);
  const root = createRoot(container);
  root.render(<PresentationViewport controller={controller} />);
  const unsubscribe = options.subscribe?.('', controller.execute);
  return { execute: controller.execute, controller, dispose() { unsubscribe?.(); root.unmount(); controller.dispose(); } };
}

function LiveCharacters({editor}:{editor:CharacterEditor|null}){
 const host=useStudioHost();
 if(!editor)return <p className="text-xs">Character controls are loading.</p>;
 return <><BodySection editor={editor}/>{host.userAvatarControls?.('characters','',body=>editor.change(recipe=>({...recipe,body})))}</>;
}

export interface AvatarLiveOptions extends AvatarPresentationOptions { recipe?: import('@genvr/contracts').CharacterRecipe; display?: Partial<import('@genvr/assistant').AvatarLiveDisplay>; projectId?: string;
 /** The agent this face belongs to (shown in Settings → Agent). */
 agent?: { name: string; detail?: string };
 /** Host hooks: when given, the embedded avatar shows the same Settings window as the Avatar Live page. */
 host?: Omit<AvatarLiveHost,'settingsRequest'>;
}
/** Mount an independent direct avatar viewer, without loading the world editor. */
export function mountAvatarLive(container: HTMLElement, options: AvatarLiveOptions = {}) {
 let stage: CharacterStage|null=null, speech:AvatarSpeechPlayback|null=null, recipe=options.recipe??DEFAULT_CHARACTER_RECIPE, agent=options.agent, host:AvatarLiveHost|undefined=options.host?{...options.host}:undefined, settingsRequest=0;
 const controller=new AvatarPresentation(()=>stage?{presentAnimation:(target,id)=>target==='self'&&(stage?.presentAnimation(id)??false),presentExpression:(target,expression)=>target==='self'&&(stage?.presentExpression(expression)??false),importAvatarMotion:async(target,id,data)=>target==='self'&&Boolean(await stage?.importAvatarMotion(id,data))}:null,options);
 controller.execute({kind:'display',...options.display,open:true});
 const root=createRoot(container);
 const draw=()=>root.render(<><AvatarLive controller={controller} recipe={recipe} onStage={value=>{stage=value;}} projectId={options.projectId??'avatar'} embedded agent={agent} host={host?{...host,settingsRequest}:undefined}/><AvatarSpeechPlayer register={value=>{speech=value;}} mouth={(_target,shape)=>stage?.setMouth(shape)} recording={()=>{}}/></>);
 draw();const unsubscribe=options.subscribe?.(options.projectId??'',controller.execute);
 return {execute:controller.execute,controller,setRecipe(next:import('@genvr/contracts').CharacterRecipe){recipe=next;draw();},
  /** Update the agent or the host hooks (for example a new voice list or the chosen voice). */
  setHost(next:{agent?:{name:string;detail?:string};host?:Partial<Omit<AvatarLiveHost,'settingsRequest'>>}){if(next.agent)agent=next.agent;if(next.host)host={...host,...next.host};draw();},
  /** Open the Settings window (needs `host`). */
  openSettings(){if(!host)throw new Error('Settings need the host option.');settingsRequest++;draw();},speak(input:Parameters<AvatarSpeechPlayback['load']>[0]){if(!speech)throw new Error('Avatar speech player is loading.');return speech.load(input);},speechControl(command:string,value?:number){if(!speech)throw new Error('Avatar speech player is loading.');return speech.control(command,value);},snapshot:()=>({display:controller.snapshot().display,avatar:stage?.info,speech:speech?.snapshot()}),dispose(){unsubscribe?.();root.unmount();controller.dispose();}};
}
export { AVATAR_LIVE_LAYOUTS, avatarLiveEmbed } from '../src/avatar-live-embed';
/** Hosts read a saved or partial character recipe with GenVR's defaults filled in. */
export { readCharacterRecipe };
export { createCharacterStage, mountAvatarFilePreview, type AvatarFilePreview, type AvatarFilePreviewOptions } from './avatar-file-preview';

export const liveHostVersion = 1;
