'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { ArrowDown, ArrowRight, ArrowUp, Camera, ChevronDown, ChevronRight, Clapperboard, Copy, Film, Info, Layers, MapPin, MoreHorizontal, Plus, TextCursorInput, Trash2, Users, Volume2, Workflow, X } from 'lucide-react';
import { SceneWorld } from './world-menu';
import { goToSceneWorld } from '../../../lib/video-studio/film-worlds';
import { filmSettings, isSeries, partLabel, partWord, sceneLines, sceneState, seasons, toSeconds, type Episode, type FilmProject, type Scene } from '@genvr/film';
import type { StudioFilming } from '../../../lib/use-studio-filming';
import { sceneSelection, useChosenEpisode, useSceneSelection, useWorkflowOpen } from '../../../lib/video-studio/scene-selection';
import { atPointer, belowButton, copyName, lineMenuItems, openCharacter, type OpenMenu } from './cast-panel';
import { WORK_LIMITS } from '@genvr/contracts';
import { DragNumber } from './drag-number';
import { PartDot, STATES, openWorkPart, partNumber, partState, sceneTime } from './scene-work';
import { EpisodesList } from './series-director';
import { castSelection } from './cast-selection';
import { ContextMenu, type MenuItem } from './context-menu';

const button = 'inline-flex items-center justify-center gap-1.5 rounded-md border border-ink/10 bg-paper px-2.5 py-1.5 text-xs font-semibold hover:bg-ink/10 disabled:opacity-35';
const icon = 'inline-flex size-7 items-center justify-center rounded-md hover:bg-ink/10 disabled:opacity-35';
const input = 'mt-1 w-full rounded-md border border-ink/10 bg-paper px-2 py-1.5 text-xs';
const num = 'w-16 rounded-md border border-ink/10 bg-paper px-1.5 py-1 font-mono text-xs';
const Help = ({ text }: { text: string }) => <span title={text} aria-label={text} className="inline-flex text-ink/45"><Info className="size-3.5" /></span>;

function attempt(filming: StudioFilming, id: string, args: unknown) {
  const result = filming.studio.run(id, args);
  if (!result.ok) filming.studio.setMessage(result.reason);
  return result.ok ? (result.result ?? true) : undefined;
}
const mediaName = (project: FilmProject, id: string) => project.media.find((m) => m.id === id)?.name ?? 'missing shot';
const sceneSeconds = (project: FilmProject, scene: Scene) => scene.shots.reduce((n, id) => n + toSeconds(project.media.find((m) => m.id === id)?.duration ?? 0), 0);
const time = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(0).padStart(2, '0')}`;

/** What the scene sheet should open next (a tab, or the name to rename), asked for by a menu item. */
type SceneRequest = { tab?: 'who' | 'lines' | 'sound'; focus?: 'name' };
let request: SceneRequest | null = null;
const requestListeners = new Set<() => void>();
const subscribeRequest = (l: () => void) => { requestListeners.add(l); return () => { requestListeners.delete(l); }; };
/** Open a scene's sheet on the right, on a tab or with its name ready to rename. */
export function openSceneSheet(id: string, next: SceneRequest = {}) {
  castSelection.set(null); sceneSelection.setShot(null); sceneSelection.set(id); request = { ...next }; requestListeners.forEach((l) => l());
}

/** Select the scene's first shot on the timeline and move the playhead to it. */
function goToFirstShot(filming: StudioFilming, scene: Scene) {
  const studio = filming.studio, first = scene.shots[0];
  const clip = first ? studio.project.tracks.flatMap((t) => t.clips).find((c) => c.type === 'media' && c.media === first) : undefined;
  if (!clip) { studio.setMessage('The first shot of this scene is not on the timeline yet; place it from the Shots tab.'); return; }
  studio.select(clip.id); studio.setPlayhead(toSeconds(clip.start)); sceneSelection.setWorkflow(false);
}
function duplicateScene(filming: StudioFilming, scene: Scene) {
  // A recording belongs to one scene, so the copy keeps everything but the shots.
  const { id: _id, shots: _shots, plan, ...rest } = scene, fields = { ...rest, ...(plan ? { plan: plan.map(({ shot: _shot, ...p }) => p) } : {}) }, names = (filming.studio.project.scenes ?? []).map((s) => s.name);
  const id = attempt(filming, 'scene.add', { ...fields, shots: [], name: copyName(scene.name, names) });
  if (typeof id === 'string') openSceneSheet(id, { focus: 'name' });
}
function removeScene(filming: StudioFilming, scene: Scene) {
  if (scene.shots.length && !window.confirm(`Delete scene “${scene.name}”? Its ${scene.shots.length} shot${scene.shots.length === 1 ? '' : 's'} stay in Shots.`)) return;
  if (attempt(filming, 'scene.remove', { scene: scene.id, confirm: true }) && sceneSelection.get() === scene.id) sceneSelection.set(null);
}

/** Board 30 · right-click a scene (Scenes tab, the sheet's ⋯, a Workflow lane): most used first, Delete last in red. */
export function sceneMenuItems(filming: StudioFilming, scene: Scene): MenuItem[] {
  const studio = filming.studio, off = filming.busy || studio.rendering, project = studio.project, scenes = project.scenes ?? [], index = scenes.findIndex((s) => s.id === scene.id);
  // In a work with episodes or chapters a scene moves among the scenes of its own part.
  const near = (step: -1 | 1) => { for (let i = index + step; i >= 0 && i < scenes.length; i += step) if (!project.episodes?.length || scenes[i]!.episode === scene.episode) return i; return -1; };
  const wait = 'Wait for the studio';
  return [
    { label: 'Open scene sheet', icon: Clapperboard, keys: 'Enter', run: () => openSceneSheet(scene.id) },
    { label: 'Rename', icon: TextCursorInput, keys: 'F2', run: () => openSceneSheet(scene.id, { focus: 'name' }) },
    'divider',
    { label: 'Go to first shot', icon: ArrowRight, disabled: !scene.shots.length, why: 'This scene has no shots yet', run: () => goToFirstShot(filming, scene) },
    { label: 'Record a new shot here', icon: Camera, disabled: off, why: wait, run: () => { castSelection.set(null); sceneSelection.set(scene.id); sceneSelection.setWorkflow(false); studio.setWorkspace('shoot'); goToSceneWorld(scene, {}, studio.setMessage); } },
    { label: 'Scene sound ▸', icon: Volume2, run: () => openSceneSheet(scene.id, { tab: 'sound' }) },
    'divider',
    { label: 'Duplicate', icon: Copy, keys: '⌘D', disabled: off, why: wait, run: () => duplicateScene(filming, scene) },
    { label: 'Move up', icon: ArrowUp, disabled: off || near(-1) < 0, why: off ? wait : 'Already the first scene', run: () => attempt(filming, 'scene.move', { scene: scene.id, index: near(-1) }) },
    { label: 'Move down', icon: ArrowDown, disabled: off || near(1) < 0, why: off ? wait : 'Already the last scene', run: () => attempt(filming, 'scene.move', { scene: scene.id, index: near(1) }) },
    'divider',
    { label: 'Delete scene…', icon: Trash2, keys: '⌫', danger: true, disabled: off, why: wait, run: () => removeScene(filming, scene) },
  ];
}
/** F2 = rename, ⌘D = duplicate, Delete = delete, on a focused scene row (the keys the menu shows). */
function sceneRowKeys(e: KeyboardEvent, filming: StudioFilming, scene: Scene) {
  const key = e.key.toLowerCase(), mod = e.metaKey || e.ctrlKey, off = filming.busy || filming.studio.rendering;
  const act = key === 'f2' ? () => openSceneSheet(scene.id, { focus: 'name' })
    : mod && key === 'd' && !off ? () => duplicateScene(filming, scene)
    : (key === 'delete' || key === 'backspace') && !off ? () => removeScene(filming, scene) : null;
  if (!act) return;
  e.preventDefault(); e.stopPropagation(); act();
}

/** One scene in the Scenes list: click = its sheet, right-click = menu; `label` is its number (1, or 1.2 in a series). */
function SceneRow({ filming, scene, label, chosen, setMenu, drag, part }: { filming: StudioFilming; scene: Scene; label: string; chosen: string | null; setMenu: (m: OpenMenu) => void; drag?: boolean; /** Its episode or chapter, opened with it. */ part?: string }) {
  const project = filming.studio.project, state = sceneState(project, scene), { icon: State, name, tone } = STATES[state], time = sceneTime(project, scene);
  return <button type="button" aria-pressed={chosen === scene.id} draggable={drag}
    onDragStart={(e) => { e.dataTransfer.setData('text/x-genvr-scene', scene.id); e.dataTransfer.effectAllowed = 'move'; }}
    onClick={() => { if (part && !openWorkPart(filming, part)) return; castSelection.set(null); sceneSelection.setEpisode(null); sceneSelection.set(chosen === scene.id ? null : scene.id); }}
    onContextMenu={(e) => setMenu({ at: atPointer(e), title: `${label} · ${scene.name}`, items: sceneMenuItems(filming, scene) })} onKeyDown={(e) => sceneRowKeys(e, filming, scene)}
    title={drag ? 'Click = open its sheet · drag onto another episode = move it there · right-click = more' : 'Click = open its sheet · right-click = more'}
    className="flex w-full items-center gap-2 rounded-lg px-1.5 py-1.5 text-left text-xs hover:bg-ink/5 aria-pressed:bg-ink/10 aria-pressed:ring-1 aria-pressed:ring-ink/40">
    <b className="flex h-5 min-w-5 items-center justify-center rounded bg-ink/10 px-0.5 text-[10px]">{label}</b>
    <span className="min-w-0 flex-1"><b className="block truncate">{scene.name}</b><span className="text-ink/55">{state === 'filmed' ? time : name.toLowerCase()}</span></span>
    <State aria-label={name} className={`size-3.5 shrink-0 text-ink/60 ${tone}`} />
  </button>;
}

/**
 * Boards G15 and W1: the episodes of a series, by season, or the chapters of a long film. A click puts one on the
 * table; the open one shows its scenes (1.1, 1.2 …). Dragging a scene onto another one moves it there.
 */
function EpisodeTree({ filming, setMenu }: { filming: StudioFilming; setMenu: (m: OpenMenu) => void }) {
  const studio = filming.studio, project = studio.project, episodes = project.episodes ?? [], scenes = project.scenes ?? [], word = partWord(project), low = word.toLowerCase(), groups = seasons(project);
  const chosen = useSceneSelection(), chosenEpisode = useChosenEpisode(), off = filming.busy || studio.rendering, open = partNumber(project);
  const [folds, setFolds] = useState<Record<string, boolean>>({}), [adding, setAdding] = useState<{ episode: number; name: string } | null>(null), [over, setOver] = useState<string | null>(null);
  // Open by default: the part on the table and its season; the person's own folds win.
  const isOpen = (id: string, n: number) => folds[id] ?? n === open, seasonOpen = (g: (typeof groups)[number]) => folds[`season:${g.season}`] ?? g.parts.some((p) => p.number === open);
  const go = (id: string, details: boolean) => { castSelection.set(null); if (!openWorkPart(filming, id)) return; setFolds((f) => ({ ...f, [id]: true })); sceneSelection.set(null); sceneSelection.setEpisode(details ? id : null); };
  const addEpisode = (season?: number) => { const near = groups.find((g) => g.season === (season ?? groups.find((x) => x.parts.some((p) => p.number === open))?.season)) ?? groups.at(-1), like = near?.parts.at(-1)?.part;
    const id = attempt(filming, 'episode.add', { title: `${word} ${(near?.parts.length ?? 0) + 1}`, ...(near && isSeries(project) ? { season: near.season } : {}), ...(like?.seconds ? { seconds: like.seconds } : {}) }); if (typeof id === 'string') go(id, true); };
  const addSeason = () => { const last = groups.at(-1), season = (last?.season ?? 0) + 1, like = last?.parts.at(-1)?.part;
    const id = attempt(filming, 'episode.add', { title: 'Episode 1', season, ...(like?.seconds ? { seconds: like.seconds } : {}) }); if (typeof id === 'string') { setFolds((f) => ({ ...f, [`season:${season}`]: true })); go(id, true); } };
  const addScene = () => { if (!adding?.name.trim()) return; const id = attempt(filming, 'scene.add', { name: adding.name.trim(), episode: adding.episode });
    if (typeof id === 'string') { setAdding(null); castSelection.set(null); sceneSelection.set(id); } };
  const drop = (sceneId: string, n: number) => { const scene = scenes.find((s) => s.id === sceneId); if (scene && scene.episode !== n) attempt(filming, 'scene.set', { scene: sceneId, episode: n }); };
  const partMenu = (part: Episode, inSeason: number, count: number): MenuItem[] => { const wait = 'Wait for the studio'; return [
    { label: `Open this ${low}`, icon: Clapperboard, keys: 'Enter', disabled: off, why: wait, run: () => go(part.id, false) },
    { label: 'Name, outline and cast', icon: TextCursorInput, disabled: off, why: wait, run: () => { go(part.id, true); sceneSelection.askDetails(); } }, 'divider',
    { label: 'Move up', icon: ArrowUp, disabled: off || inSeason <= 1, why: off ? wait : `Already the first ${low}`, run: () => attempt(filming, 'episode.move', { episode: part.id, index: inSeason - 2 }) },
    { label: 'Move down', icon: ArrowDown, disabled: off || inSeason >= count, why: off ? wait : `Already the last ${low}`, run: () => attempt(filming, 'episode.move', { episode: part.id, index: inSeason }) }, 'divider',
    { label: `Delete ${low}…`, icon: Trash2, danger: true, disabled: off, why: wait, run: () => { if (window.confirm(`Delete “${part.title}”? Its scenes move to ${low} 1 and its recordings stay in Shots.`)) attempt(filming, 'episode.remove', { episode: part.id, confirm: true }); } }]; };
  const row = (part: Episode, n: number, inSeason: number, count: number) => {
    const own = scenes.filter((s) => s.episode === n), shown = isOpen(part.id, n), info = partState(project, part, n);
    return <li key={part.id} data-film-id={`film.episode.${n}`} onDragOver={(e) => { if (e.dataTransfer.types.includes('text/x-genvr-scene')) { e.preventDefault(); setOver(part.id); } }}
      onDragLeave={() => setOver((o) => o === part.id ? null : o)} onDrop={(e) => { e.preventDefault(); setOver(null); drop(e.dataTransfer.getData('text/x-genvr-scene'), n); }} className={`rounded-lg ${over === part.id ? 'ring-1 ring-cyan-500' : ''}`}>
      <div className={`flex items-center rounded-lg ${n === open ? 'bg-ink/15' : 'hover:bg-ink/5'}`} onContextMenu={(e) => setMenu({ at: atPointer(e), title: `${partLabel(project, n)} · ${part.title}`, items: partMenu(part, inSeason, count) })}>
        <button type="button" className="inline-flex size-6 shrink-0 items-center justify-center rounded-md hover:bg-ink/10" aria-expanded={shown} aria-label={shown ? `Fold ${low} ${inSeason}` : `Show the scenes of ${low} ${inSeason}`} onClick={() => setFolds({ ...folds, [part.id]: !shown })}>{shown ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}</button>
        <button type="button" aria-current={n === open || undefined} disabled={off && n !== open} title={`Click = work on this ${low} · right-click = more`} onClick={() => go(part.id, n === open && chosenEpisode !== part.id)} className="flex min-w-0 flex-1 items-center gap-2 py-2 pr-2 text-left text-xs">
          <Film className="size-3.5 shrink-0 text-ink/60" /><b className="min-w-0 flex-1 truncate font-semibold">{inSeason} · {part.title}</b><span className="shrink-0 text-[11px] tabular-nums text-ink/60">{info.text}</span><PartDot state={info.state} /></button></div>
      {shown ? <div className="pl-5">
        <ol className="space-y-0.5 pt-0.5">{own.map((scene, j) => <li key={scene.id}><SceneRow filming={filming} scene={scene} label={`${inSeason}.${j + 1}`} chosen={chosen} setMenu={setMenu} drag part={part.id} /></li>)}</ol>
        {adding?.episode === n ? <div className="flex gap-1 py-1"><input aria-label={`New scene name in ${low} ${inSeason}`} autoFocus className={`${input} mt-0`} maxLength={60} placeholder="Scene name" value={adding.name}
          onChange={(e) => setAdding({ episode: n, name: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') addScene(); if (e.key === 'Escape') setAdding(null); }} />
          <button type="button" className={button} disabled={!adding.name.trim()} onClick={addScene}>Add</button></div>
          : <button type="button" disabled={off} onClick={() => setAdding({ episode: n, name: '' })} className="flex items-center gap-1 rounded px-1.5 py-1 text-[11px] text-ink/55 hover:text-ink disabled:opacity-35"><Plus className="size-3" />Scene</button>}
      </div> : null}
    </li>; };
  const lost = scenes.filter((s) => s.episode > episodes.length);
  return <section aria-label={`${word}s and scenes`} className="px-2 pb-2">
    <div className="flex items-center gap-1 px-1 pb-1"><span className="flex-1 text-xs font-bold uppercase tracking-wide text-ink/60">{word}s · {episodes.length}</span>
      <button type="button" className={icon} aria-label={`Add ${low} or season`} title="Add" aria-haspopup="menu" disabled={off} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => isSeries(project) ? setMenu({ at: belowButton(e), items: [{ label: 'Episode', icon: Film, run: () => addEpisode() }, { label: 'Season', icon: Layers, disabled: groups.length >= WORK_LIMITS.seasons, why: `At most ${WORK_LIMITS.seasons} seasons`, run: addSeason }] }) : addEpisode()}><Plus className="size-4" /></button></div>
    {groups.length > 1 ? groups.map((g) => { const shown = seasonOpen(g), done = g.parts.filter((p) => partState(project, p.part, p.number).state === 'done').length, begun = g.parts.some((p) => partState(project, p.part, p.number).state !== 'planned');
      return <div key={g.season}><button type="button" aria-expanded={shown} onClick={() => setFolds({ ...folds, [`season:${g.season}`]: !shown })} className="flex w-full items-center gap-1.5 rounded-lg px-1 py-2 text-left text-xs hover:bg-ink/5">
        {shown ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}<b className="flex-1">Season {g.season}</b><span className="text-[11px] text-ink/60">{begun ? `${done} of ${g.parts.length} done` : `${g.parts.length} planned`}</span></button>
        {shown ? <ol className="space-y-0.5">{g.parts.map((p) => row(p.part, p.number, p.inSeason, g.parts.length))}</ol> : null}</div>; })
      : <ol className="space-y-0.5">{(groups[0]?.parts ?? []).map((p) => row(p.part, p.number, p.inSeason, groups[0]!.parts.length))}</ol>}
    {lost.length ? <p className="mt-1 px-1 text-[11px] text-amber-600">{lost.length} scene{lost.length === 1 ? '' : 's'} belong to a {low} that is gone; open one and set its {low}.</p> : null}
  </section>;
}

/** Scenes tab (boards 7 and 8): Timeline | Workflow, the scenes in story order; click one to open its sheet on the right. */
export function ScenesList({ filming }: { filming: StudioFilming }) {
  const studio = filming.studio, project = studio.project, scenes = project.scenes ?? [], chosen = useSceneSelection(), workflow = useWorkflowOpen();
  const off = filming.busy || studio.rendering, series = filmSettings(project).kind === 'series';
  const [adding, setAdding] = useState(''), [open, setOpen] = useState(false), [menu, setMenu] = useState<OpenMenu | null>(null);
  const add = () => { const name = adding.trim(); if (!name) return; const id = attempt(filming, 'scene.add', { name }) as string | undefined;
    if (typeof id === 'string') { setAdding(''); setOpen(false); castSelection.set(null); sceneSelection.set(id); } };
  return <div>
    <div className="p-2"><div role="radiogroup" aria-label="Scenes view" className="flex gap-0.5 rounded-md border border-ink/10 p-0.5">
      {([[false, 'Timeline', Clapperboard], [true, 'Workflow', Workflow]] as const).map(([value, label, Icon]) => <button key={label} type="button" role="radio" aria-checked={workflow === value}
        onClick={() => sceneSelection.setWorkflow(value)} className={`flex flex-1 items-center justify-center gap-1.5 rounded py-1 text-xs font-bold ${workflow === value ? 'bg-ink text-paper' : 'hover:bg-ink/10'}`}><Icon className="size-3.5" />{label}</button>)}
    </div></div>
    {(project.episodes ?? []).length ? <><EpisodeTree filming={filming} setMenu={setMenu} />
      {chosen && scenes.some((x) => x.id === chosen) ? <p className="mx-3 mb-2 rounded-md bg-red-500/10 px-2 py-1 text-[11px] text-red-500">● New takes join “{scenes.find((x) => x.id === chosen)!.name}”</p> : null}
      {menu ? <ContextMenu at={menu.at} title={menu.title} items={menu.items} close={() => setMenu(null)} /> : null}</> : <>
    {series ? <EpisodesList filming={filming} /> : null}
    <section aria-label="Scenes" className="px-2 pb-2">
      <div className="flex items-center gap-1 px-1 pb-1"><span className="flex-1 text-xs font-bold uppercase tracking-wide text-ink/60">Scenes · {scenes.length} <span className="ml-1 rounded-full bg-cyan-700 px-1.5 text-[9px] text-cyan-50">New</span></span>
        <button type="button" className={icon} aria-label="Add a scene" title="Add a scene" disabled={off} onClick={() => setOpen(!open)}><Plus className="size-4" /></button>
        <Help text="A scene holds its shots, who is in it, the director's instructions, named spots and its sound. New takes join the chosen scene." /></div>
      {open ? <div className="flex gap-1 px-1 pb-2"><input aria-label="New scene name" autoFocus className={`${input} mt-0`} maxLength={60} placeholder="Scene name" value={adding}
        onChange={(e) => setAdding(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') add(); if (e.key === 'Escape') setOpen(false); }} />
        <button type="button" className={button} disabled={!adding.trim()} onClick={add}>Add</button></div> : null}
      {scenes.length ? <ol className="space-y-0.5">{scenes.map((scene, i) => <li key={scene.id}><SceneRow filming={filming} scene={scene} label={String(i + 1)} chosen={chosen} setMenu={setMenu} /></li>)}</ol> : <p className="px-1 text-xs text-ink/60">No scenes yet. A scene groups the shots of one place and moment.</p>}
      <p className="mt-2 flex gap-3 px-1 text-[11px] text-ink/50"><span>Click = edit</span><span>Esc = none</span><span>Right-click = more</span></p>
      {chosen && scenes.some((x) => x.id === chosen) ? <p className="mt-1 rounded-md bg-red-500/10 px-2 py-1 text-[11px] text-red-500">● New takes join “{scenes.find((x) => x.id === chosen)!.name}”</p> : null}
      {menu ? <ContextMenu at={menu.at} title={menu.title} items={menu.items} close={() => setMenu(null)} /> : null}
    </section></>}
  </div>;
}

/** Board 8 / 8b / 8c: the chosen scene's sheet on the right with Who · Lines · Sound. */
export function SceneInspector({ filming }: { filming: StudioFilming }) {
  const studio = filming.studio, project = studio.project, chosen = useSceneSelection(), off = filming.busy || studio.rendering;
  const scene = project.scenes?.find((x) => x.id === chosen);
  const [tab, setTab] = useState<'who' | 'lines' | 'sound'>('who'), [menu, setMenu] = useState<OpenMenu | null>(null);
  const root = useRef<HTMLDivElement>(null), asked = useSyncExternalStore(subscribeRequest, () => request, () => null);
  const handled = useRef<SceneRequest | null>(null), sceneId = scene?.id;
  // A menu item asked for a tab or the name: open it, then focus the name once it is on screen.
  useEffect(() => {
    if (!asked || !sceneId || handled.current === asked) return;
    handled.current = asked; request = null;
    if (asked.tab) setTab(asked.tab);
    if (asked.focus === 'name') window.setTimeout(() => { const el = root.current?.querySelector<HTMLInputElement>('input[aria-label="Scene name"]'); el?.focus(); el?.select(); }, 0);
  }, [asked, sceneId]);
  if (!scene) return null;
  const set = (patch: Record<string, unknown>) => attempt(filming, 'scene.set', { scene: scene.id, ...patch });
  const cast = project.cast ?? [], lines = sceneLines(project, scene);
  const selectedMedia = (() => { const clip = project.tracks.flatMap((t) => t.clips).find((c) => c.id === studio.selected); return clip?.type === 'media' ? clip.media : null; })();
  const cues = scene.shots.flatMap((m) => (project.media.find((x) => x.id === m)?.cues ?? []).map((c) => ({ ...c, shot: m })));
  const spotName = (x: number, z: number) => scene.spots.find((s) => Math.abs(s.x - x) < 0.05 && Math.abs(s.z - z) < 0.05)?.name;
  const scenes = project.scenes ?? [], title = `${scenes.findIndex((s) => s.id === scene.id) + 1} · ${scene.name}`;
  return <div ref={root} className="text-ink" aria-label={`Scene ${scene.name}`}>
    <div className="flex items-center gap-2 border-b border-ink/10 px-3 py-2" onContextMenu={(e) => { if (!(e.target as HTMLElement).closest('input')) setMenu({ at: atPointer(e), title, items: sceneMenuItems(filming, scene) }); }}>
      <span className="flex size-8 items-center justify-center rounded-lg bg-ink/10"><Clapperboard className="size-4" /></span>
      <div className="min-w-0 flex-1"><div className="text-[10px] font-semibold uppercase tracking-wide text-ink/50">Scene · {scene.shots.length} shot{scene.shots.length === 1 ? '' : 's'} · {time(sceneSeconds(project, scene))}</div>
        <input aria-label="Scene name" className="w-full bg-transparent text-sm font-bold outline-none focus:ring-1 focus:ring-ink/30" maxLength={60} defaultValue={scene.name} key={scene.id + scene.name}
          onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== scene.name) set({ name }); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} /></div>
      <button type="button" className={icon} aria-label="More for this scene" title="More (same as right-click)" aria-haspopup="menu" aria-expanded={Boolean(menu)}
        onPointerDown={(e) => e.stopPropagation()} onClick={(e) => setMenu(menu ? null : { at: belowButton(e), title, items: sceneMenuItems(filming, scene) })}><MoreHorizontal className="size-4" /></button>
      {menu ? <ContextMenu at={menu.at} title={menu.title} items={menu.items} close={() => setMenu(null)} /> : null}
      <button type="button" className={icon} aria-label="Close scene" title="Close (Esc)" onClick={() => sceneSelection.set(null)}><X className="size-4" /></button>
    </div>
    <div className="space-y-2 border-b border-ink/10 px-3 py-2">
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-ink/60">Place<input aria-label="Scene place" className={input} maxLength={120} defaultValue={scene.place} key={scene.id + 'pl'} onBlur={(e) => { if (e.target.value !== scene.place) set({ place: e.target.value }); }} /></label>
        <label className="text-xs text-ink/60">When<input aria-label="Scene time" className={input} maxLength={60} placeholder="night · light rain" defaultValue={scene.when} key={scene.id + 'wh'} onBlur={(e) => { if (e.target.value !== scene.when) set({ when: e.target.value }); }} /></label>
      </div>
      <SceneWorld filming={filming} scene={scene} />
      {project.episodes?.length ? <div className="flex items-center gap-2 text-xs text-ink/60"><DragNumber label={partWord(project)} value={scene.episode} min={1} max={Math.max(1, project.episodes?.length ?? 1)} step={1} width="w-28" disabled={off} commit={(episode) => set({ episode })} />
        <span>{project.episodes?.[scene.episode - 1]?.title ?? ''}</span></div> : null}
      <label className="block text-xs text-ink/60"><span className="flex items-center gap-1.5">Director's instructions<Help text="Agents read these before they write lines or set moves for this scene." /></span>
        <textarea aria-label="Director's instructions" rows={2} maxLength={2000} className={input} defaultValue={scene.instructions} key={scene.id + 'in'} onBlur={(e) => { if (e.target.value !== scene.instructions) set({ instructions: e.target.value }); }} /></label>
    </div>
    <div role="tablist" className="flex gap-0.5 border-b border-ink/10 p-1.5">
      {([['who', `Who · ${scene.who.length}`, Users], ['lines', `Lines · ${lines.length}`, ArrowRight], ['sound', scene.sound.mode === 'own' ? 'Sound · own' : 'Sound', Volume2]] as const).map(([id, label, Icon]) =>
        <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-bold ${tab === id ? 'bg-ink text-paper' : 'text-ink/60 hover:bg-ink/5'}`}><Icon className="size-3.5" />{label}</button>)}
    </div>
    {tab === 'who' ? <div className="divide-y divide-ink/10">
      <section className="space-y-1.5 px-3 py-3">
        {scene.who.map((w, i) => <div key={w.cast + i} className="flex items-center gap-1.5">
          <select aria-label="Character in scene" className={`${input} mt-0 w-28`} value={w.cast} disabled={off} onChange={(e) => set({ who: scene.who.map((x, j) => j === i ? { ...x, cast: e.target.value } : x) })}>
            {cast.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <input aria-label="Job in this scene" className={`${input} mt-0 flex-1`} maxLength={200} placeholder="their job in this scene" defaultValue={w.job} key={scene.id + w.cast + i}
            onBlur={(e) => { if (e.target.value !== w.job) set({ who: scene.who.map((x, j) => j === i ? { ...x, job: e.target.value } : x) }); }} />
          <button type="button" className={icon} aria-label="Take out of scene" disabled={off} onClick={() => set({ who: scene.who.filter((_, j) => j !== i) })}><X className="size-3.5" /></button>
        </div>)}
        {cast.length ? <button type="button" className={button} disabled={off || scene.who.length >= 20} onClick={() => { const free = cast.find((c) => !scene.who.some((w) => w.cast === c.id)) ?? cast[0]!; set({ who: [...scene.who, { cast: free.id, job: '' }] }); }}><Plus className="size-3.5" />Character</button>
          : <p className="text-xs text-ink/60">Add characters in the Cast tab first.</p>}
      </section>
      <section className="space-y-1.5 px-3 py-3"><h3 className="flex items-center gap-2 text-xs font-bold"><MapPin className="size-3.5" />Spots<Help text="Named places of this scene (world metres) so cues and agents use exact spots." /></h3>
        {scene.spots.map((spot, i) => <div key={spot.name + i} className="flex items-center gap-1.5 text-xs">
          <input aria-label="Spot name" className={`${input} mt-0 flex-1`} maxLength={40} defaultValue={spot.name} key={scene.id + 'sn' + i + spot.name}
            onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== spot.name) set({ spots: scene.spots.map((x, j) => j === i ? { ...x, name } : x) }); }} />
          <DragNumber label="x" value={spot.x} step={0.1} width="w-20" disabled={off} commit={(x) => set({ spots: scene.spots.map((s, j) => j === i ? { ...s, x } : s) })} />
          <DragNumber label="z" value={spot.z} step={0.1} width="w-20" disabled={off} commit={(z) => set({ spots: scene.spots.map((s, j) => j === i ? { ...s, z } : s) })} />
          <button type="button" className={icon} aria-label="Delete spot" disabled={off} onClick={() => set({ spots: scene.spots.filter((_, j) => j !== i) })}><X className="size-3.5" /></button>
        </div>)}
        <button type="button" className={button} disabled={off || scene.spots.length >= 20} onClick={() => set({ spots: [...scene.spots, { name: `Spot ${scene.spots.length + 1}`, x: 0, z: 0 }] })}><Plus className="size-3.5" />Spot</button>
      </section>
      <section className="space-y-1 px-3 py-3"><h3 className="text-xs font-bold">Moves in this scene · exact cues</h3>
        {cues.length ? cues.map((c) => <p key={c.shot + c.id} role="button" tabIndex={0} title="Edit this cue" onClick={() => { sceneSelection.set(null); sceneSelection.setCue({ id: c.id, media: c.shot }); }} className="cursor-pointer rounded font-mono text-[11px] text-ink/70 hover:bg-ink/5">{c.label} · {c.action === 'none' ? 'say' : c.action} · {toSeconds(c.start).toFixed(1)}–{toSeconds(c.end).toFixed(1)} s
          {c.at ? ` · at ${spotName(c.at.x, c.at.z) ?? ''} (x ${c.at.x.toFixed(1)}, z ${c.at.z.toFixed(1)})` : ''}{c.to?.length ? ` → ${c.to.map((t) => spotName(t.x, t.z) ?? `x ${t.x.toFixed(1)}, z ${t.z.toFixed(1)}`).join(' → ')}` : ''}</p>)
          : <p className="text-xs text-ink/60">The cues of this scene's shots show here once they are recorded.</p>}
      </section>
      <section className="space-y-1 px-3 py-3"><h3 className="text-xs font-bold">Shots · {scene.shots.length}</h3>
        {scene.shots.map((m) => <div key={m} className="flex items-center gap-1.5 text-xs"><span className="flex-1 truncate">{mediaName(project, m)}</span>
          <button type="button" className={icon} aria-label="Take shot out of scene" disabled={off} onClick={() => attempt(filming, 'scene.shot', { scene: scene.id, media: m, remove: true })}><X className="size-3.5" /></button></div>)}
        <button type="button" className={button} disabled={off || !selectedMedia || scene.shots.includes(selectedMedia)} title={selectedMedia ? 'Put the shot selected on the timeline into this scene' : 'Select a shot on the timeline first'}
          onClick={() => selectedMedia && attempt(filming, 'scene.shot', { scene: scene.id, media: selectedMedia })}><Plus className="size-3.5" />Selected shot</button>
      </section>
    </div> : null}
    {tab === 'lines' ? <section className="space-y-1.5 px-3 py-3">
      {lines.length ? lines.map((l) => { const who = cast.find((c) => c.id === l.cast); const lang = Object.keys(l.text)[0];
        const edit = () => openCharacter(l.cast, { tab: 'story', line: l.id });
        return <button key={l.id} type="button" onClick={() => { sceneSelection.set(null); castSelection.set(l.cast); }} title="Click = open the character · right-click = more"
          onContextMenu={(e) => setMenu({ at: atPointer(e), title: `${who?.name ?? 'Line'} says`, items: lineMenuItems(filming, l, lang ?? 'en', edit) })} className="block w-full rounded-lg border border-ink/10 p-2 text-left text-xs hover:bg-ink/5">
          <span className="flex items-center gap-1.5 text-[10px] text-ink/55"><b className="text-ink">{who?.name}</b><span className={`rounded px-1 font-bold ${l.status === 'approved' ? 'bg-green-500/15 text-green-600' : 'bg-amber-400/20 text-amber-600'}`}>{l.status}</span>
            {Object.keys(l.text).map((k) => <span key={k}>{k.toUpperCase()}</span>)}</span>
          <span dir="auto" className="mt-1 block">{lang ? l.text[lang] : ''}</span></button>; })
        : <p className="text-xs text-ink/60">Lines of the characters in this scene (episode {scene.episode}) show here. Write them in the character's Story &amp; script.</p>}
    </section> : null}
    {tab === 'sound' ? <section className="space-y-3 px-3 py-3 text-xs">
      <div role="radiogroup" aria-label="Scene sound" className="inline-flex rounded-md border border-ink/10 p-0.5">{([['world', 'Same as the world'], ['own', "This scene's own"]] as const).map(([v, t]) =>
        <button key={v} type="button" role="radio" aria-checked={scene.sound.mode === v} disabled={off} onClick={() => set({ sound: { mode: v } })} className={`rounded px-2.5 py-1 font-semibold ${scene.sound.mode === v ? 'bg-ink text-paper' : 'hover:bg-ink/10'}`}>{t}</button>)}</div>
      {scene.sound.mode === 'own' ? <>
        {([['ambience', 'Nature and weather'], ['steps', 'Footsteps and effects']] as const).map(([key, label]) => <label key={key} className="block"><span className="flex justify-between"><span>{label}</span><span className="font-mono">{scene.sound[key]}</span></span>
          <input aria-label={label} type="range" min={0} max={100} value={scene.sound[key]} disabled={off} onChange={(e) => set({ sound: { [key]: Number(e.target.value) } })} className="w-full" /></label>)}
        <p className="text-ink/55">Used while takes of this scene record. Rain, wind and birds follow the world's weather; this sets how loud they are.</p>
      </> : <p className="text-ink/55">Takes of this scene use the world's own sound.</p>}
    </section> : null}
  </div>;
}
