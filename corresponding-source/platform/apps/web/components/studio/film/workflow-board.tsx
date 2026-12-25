'use client';

import { useFilmPeople, type LibraryPerson } from '../../../lib/video-studio/film-cast';
import { Portrait } from './portrait';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeftRight, Bot, Check, ChevronDown, Clapperboard, Clock, Copy, Film, Layers, ListOrdered, Loader, MapPin, Maximize, Mic, Minus, MoreHorizontal, Music, Play, Plus, RefreshCw, Rows3, Search, ShieldCheck, Square, Users, Workflow, type LucideIcon } from 'lucide-react';
import { isSeries, partLabel, partWord, sceneLines, scenePreparation, sceneState, seasons, toSeconds, type DirectorRun, type FilmProject, type Scene, type SceneState } from '@genvr/film';
import type { StudioFilming } from '../../../lib/use-studio-filming';
import { useStudioHost } from '../../../lib/studio-host';
import { filmWorlds, useFilmWorlds } from '../../../lib/video-studio/film-worlds';
import { sceneSelection, useSceneSelection } from '../../../lib/video-studio/scene-selection';
import { atPointer, belowButton, openCharacter, type OpenMenu } from './cast-panel';
import { castSelection } from './cast-selection';
import { ContextMenu, type MenuItem } from './context-menu';
import { ScenePage } from './scene-page';
import { openSceneSheet, sceneMenuItems } from './scenes-panel';
import { Face, PREPARED, STATES, StateChip, Still, blobOf, castColour, hasParts, lineText, openWorkPart, partNumber, partScenes, partState, partTitle, sceneText, sceneTime } from './scene-work';

const button = 'inline-flex h-8 items-center justify-center gap-1.5 rounded-md bg-ink/10 px-2.5 text-xs font-bold hover:bg-ink/15 disabled:opacity-35';
const primary = 'inline-flex h-8 items-center justify-center gap-1.5 rounded-md bg-ink px-3 text-xs font-bold text-paper hover:bg-ink/85 disabled:opacity-35';
const icon = 'inline-flex size-7 shrink-0 items-center justify-center rounded-md hover:bg-ink/10 disabled:opacity-35';
const BLUE = '#3B82F6';
const CARD_W = 236, CARD_H = 202, GAP_X = 17, GAP_Y = 14, LEFT = 18, TOP = 16, TILE = 74, TILE_GAP = 8, TILE_H = 64, CHIP_W = 112, CHIP_H = 32;

/** The head both views share: Board or Lanes, and which episode or chapter is on the table. */
export function WorkflowHead({ filming, mode, setMode, children }: { filming: StudioFilming; mode: 'board' | 'lanes'; setMode: (m: 'board' | 'lanes') => void; children: ReactNode }) {
  const project = filming.studio.project, [menu, setMenu] = useState<OpenMenu | null>(null), number = partNumber(project), part = project.episodes?.[number - 1];
  const items = (): MenuItem[] => { const groups = seasons(project), chosen = groups.find((g) => g.parts.some((p) => p.number === number));
    const rows = (g: (typeof groups)[number]): MenuItem[] => g.parts.map((p): MenuItem => { const s = partState(project, p.part, p.number);
      return { label: `${p.inSeason} · ${p.part.title}`, icon: p.number === number ? Check : s.state === 'done' ? Film : ListOrdered, keys: s.text, run: () => { openWorkPart(filming, p.part.id); } }; });
    // A series with more seasons first shows the open one; the others are one step away.
    return groups.length < 2 ? rows(groups[0]!) : [...rows(chosen ?? groups[0]!), 'divider', ...groups.filter((g) => g !== (chosen ?? groups[0])).map((g): MenuItem => ({ label: `Season ${g.season}`, icon: Layers, keys: String(g.parts.length),
      run: () => setMenu((m) => ({ at: m?.at ?? { x: 0, y: 0 }, title: `Season ${g.season}`, items: rows(g) })) }))]; };
  return <div className="flex min-h-12 flex-wrap items-center gap-2 border-b border-ink/10 px-3 py-2">
    <Workflow className="size-4" /><h2 className="text-sm font-bold">Workflow</h2>
    <div role="radiogroup" aria-label="Workflow view" className="inline-flex rounded-md bg-ink/10 p-0.5">{([['board', 'Board', Workflow, 'Every scene as a card'], ['lanes', 'Lanes', Rows3, 'Shots of every scene in a row, with their links']] as const).map(([id, name, Icon, tip]) =>
      <button key={id} type="button" role="radio" aria-checked={mode === id} title={tip} data-film-id={`film.workflow.${id}`} onClick={() => setMode(id)} className={`inline-flex h-7 items-center gap-1.5 rounded px-2.5 text-xs font-bold ${mode === id ? 'bg-ink text-paper' : 'text-ink/60 hover:text-ink'}`}><Icon className="size-3.5" />{name}</button>)}</div>
    {part ? <button type="button" className={button} aria-haspopup="menu" title={`Choose the ${partWord(project).toLowerCase()} you work on`} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setMenu(menu ? null : { at: { x: r.left, y: r.bottom + 4 }, items: items() }); }}>
      <Copy className="size-3.5" />{partLabel(project, number)}<ChevronDown className="size-3" /></button> : null}
    {children}
    {menu ? <ContextMenu key={menu.title ?? ''} at={menu.at} title={menu.title} items={menu.items} close={() => setMenu(null)} /> : null}
  </div>;
}

/** What the agent is told; the project itself holds the run, so the message only points to it. */
const ORDER = 'Work on the film that is open in the Studio. Read it first, claim the waiting director run (director.claim), then write one scene after another: name, what happens, who is in it, the place, the lines and the planned shots with camera and seconds. Report each step with director.step. When every scene is written, report the step "prepared" as done and stop: nothing is filmed before the owner allows it. Never publish, share or start anything that costs money.';

/** Sends work to the host's chat agent. Without one the run waits for an agent that is connected through MCP. */
function useAgent(filming: StudioFilming) {
  const host = useStudioHost(), send = host.chat?.send, [busy, setBusy] = useState(false), stop = useRef<AbortController | null>(null), studio = useRef(filming.studio); studio.current = filming.studio;
  const ask = async (text: string) => {
    if (!send) { studio.current.setMessage('Waiting for an agent. Connect one through MCP; it finds this work by itself.'); return; }
    const control = new AbortController(); stop.current?.abort(); stop.current = control; setBusy(true);
    try { await send(text, { onDelta: () => undefined }, control.signal);
      if (!control.signal.aborted && studio.current.project.director?.status === 'waiting_for_agent') studio.current.setMessage('The agent answered in the chat but did not start yet. Read its answer there.'); }
    catch (e) { if (!control.signal.aborted) studio.current.setMessage(e instanceof Error ? e.message : 'The agent could not be reached.'); }
    finally { if (stop.current === control) { stop.current = null; setBusy(false); } }
  };
  return { ask, busy, chat: !!send, cancel: () => { stop.current?.abort(); stop.current = null; setBusy(false); } };
}

const AUTONOMY: Array<[DirectorRun['autonomy'], string]> = [['before_filming', 'Ask me before filming'], ['each', 'Ask me at every step']];
const LENGTHS = [1, 2, 3, 5, 10, 20, 30, 60];
const scenesFor = (minutes: number) => Math.max(1, Math.min(60, Math.round(minutes * 60 / 26)));
const going = (run: DirectorRun | undefined) => !!run && ['waiting_for_agent', 'running', 'paused'].includes(run.status);

/** Board W4: the idea, how long, and what waits for the owner. */
function IdeaBox({ filming, start, close }: { filming: StudioFilming; start: (idea: string, minutes: number, autonomy: DirectorRun['autonomy']) => void; close?: () => void }) {
  const project = filming.studio.project, part = project.episodes?.[partNumber(project) - 1], has = partScenes(project).length;
  const planned = part?.seconds ? Math.max(1, Math.round(part.seconds / 60)) : 3;
  const [idea, setIdea] = useState(''), [minutes, setMinutes] = useState(planned), [autonomy, setAutonomy] = useState<DirectorRun['autonomy']>('before_filming');
  useEffect(() => setMinutes(planned), [part?.id, planned]);
  const lengths = LENGTHS.includes(minutes) ? LENGTHS : [...LENGTHS, minutes].sort((a, b) => a - b), n = scenesFor(minutes), off = filming.busy || filming.studio.rendering;
  const ready = !off && (!!idea.trim() || has > 0), go = () => { if (ready) start(idea.trim(), minutes, autonomy); };
  const choice = (Icon: LucideIcon, label: string, value: string, options: Array<[string, string]>, change: (v: string) => void) => <span className="relative inline-flex h-8 items-center gap-1.5 rounded-md bg-ink/5 px-2.5 text-xs font-bold hover:bg-ink/10"><Icon className="size-3.5" />{options.find(([v]) => v === value)?.[1]}<ChevronDown className="size-3" />
    <select aria-label={label} className="absolute inset-0 cursor-pointer opacity-0" value={value} onChange={(e) => change(e.target.value)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></span>;
  return <form aria-label="Write the scenes with an agent" data-film-id="film.workflow.idea" className="w-[min(46rem,calc(100%-2rem))] space-y-3 rounded-xl border border-ink/15 bg-surface p-4 shadow-2xl" onSubmit={(e) => { e.preventDefault(); go(); }}
    onKeyDown={(e) => { if (e.key === 'Escape' && close) { e.stopPropagation(); close(); } if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); go(); } }}>
    <h3 className="flex items-center gap-2 text-sm font-bold"><Bot className="size-4" />{has ? 'What should the agent prepare?' : part ? `What happens in ${partLabel(project, partNumber(project))}?` : 'What is the film about?'}</h3>
    <textarea autoFocus={!!close} aria-label="The idea" dir="auto" rows={2} maxLength={1500} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder={has ? 'Leave empty: the agent fills what the scenes still miss.' : 'A girl hears a call from an old tower. Three friends follow it…'} className="w-full resize-none rounded-lg bg-paper px-3 py-2.5 text-[13px] focus:outline-none focus:ring-1 focus:ring-ink/30" />
    <div className="flex flex-wrap items-center gap-2">
      {has ? null : choice(Clock, 'Length', String(minutes), lengths.map((m) => [String(m), m === 60 ? '1 hour' : `${m} min`]), (v) => setMinutes(Number(v)))}
      {choice(ShieldCheck, 'What waits for you', autonomy, AUTONOMY, (v) => setAutonomy(v as DirectorRun['autonomy']))}
      <span className="min-w-0 flex-1 text-right text-[11px] text-ink/55">{has ? 'Your text stays. Nothing is filmed yet.' : `About ${n} scene${n === 1 ? '' : 's'} will be written first. Nothing is filmed yet.`}</span>
      {close ? <button type="button" className={button} onClick={close}>Cancel</button> : null}
      <button type="submit" className={primary} disabled={!ready} data-film-id="film.workflow.write"><Bot className="size-3.5" />{has ? 'Prepare the scenes' : 'Write the scenes'}</button>
    </div>
  </form>;
}

/** While an agent works: what it does now, what waits for the owner, and Stop. */
function RunBar({ filming, run, allow, stop, look }: { filming: StudioFilming; run: DirectorRun; allow: (step: string) => void; stop: () => void; look: () => void }) {
  const waits = run.steps.find((s) => s.state === 'waiting'), last = run.steps.at(-1), off = filming.busy || filming.studio.rendering, n = partScenes(filming.studio.project).length;
  return <div role="status" aria-label="The agent's work" className="flex w-[min(46rem,calc(100%-2rem))] items-center gap-2 rounded-xl border border-ink/15 bg-surface px-4 py-3 text-xs shadow-2xl">
    {waits ? <ShieldCheck className="size-4 shrink-0" /> : <Loader className="size-4 shrink-0 animate-spin" />}
    <span className="min-w-0 flex-1"><b className="block truncate text-[13px]">{waits ? waits.op === 'prepared' ? `${n} scene${n === 1 ? ' is' : 's are'} written` : waits.label : run.status === 'waiting_for_agent' ? 'Waiting for the agent' : run.status === 'paused' ? 'Paused' : last?.label ?? 'The agent begins'}</b>
      <span className="text-ink/55">{waits ? waits.op === 'prepared' ? 'Read them on the board. Filming begins only when you allow it.' : 'This step waits for you.' : run.by ? `${run.by} is working` : 'The scenes appear here one by one'}</span></span>
    {run.status === 'waiting_for_agent' ? <button type="button" className={button} disabled={off} onClick={look}><RefreshCw className="size-3.5" />Ask again</button> : null}
    <button type="button" className={button} disabled={off} onClick={stop}><Square className="size-3 fill-current" />Stop</button>
    {waits ? <button type="button" className={primary} disabled={off} onClick={() => allow(waits.id)} data-film-id="film.workflow.allow"><Check className="size-3.5" />{waits.op === 'prepared' ? 'Allow filming' : 'Allow'}</button> : null}
  </div>;
}

type Item = { id: string; name: string; used: boolean; x: number; y: number; w: number; h: number; picture: ReactNode; open: () => void };
type Group = { id: string; name: string; icon: LucideIcon; x: number; y: number; w: number; h: number; items: Item[] };

/** The people, places and sounds of these scenes, below the cards. */
function references(filming: StudioFilming, scenes: Scene[], chosen: Scene | undefined, width: number, top: number, library: LibraryPerson[]): { groups: Group[]; bottom: number } {
  const project = filming.studio.project, cast = project.cast ?? [], speaks = new Set(chosen ? sceneLines(project, chosen).map((l) => l.cast) : []);
  const places = new Map<string, Scene[]>(); for (const s of scenes) { const key = s.place.trim(); if (key) places.set(key.toLowerCase(), [...(places.get(key.toLowerCase()) ?? []), s]); }
  const first = (list: Scene[]) => list.flatMap((s) => s.shots).map((m) => project.media.find((x) => x.id === m)).find((m) => m?.kind === 'video');
  const people = cast.filter((c) => scenes.some((s) => s.who.some((w) => w.cast === c.id)) || cast.length <= 6);
  const sounds = project.media.filter((m) => m.kind === 'audio' && project.tracks.some((t) => t.kind === 'sound' && t.clips.some((c) => 'media' in c && c.media === m.id))).slice(0, 8);
  const raw = [
    { id: 'cast', name: 'Characters', icon: Users, w: TILE, h: TILE_H, per: 4, items: people.map((c) => ({ id: c.id, name: c.name, used: !!chosen?.who.some((w) => w.cast === c.id), open: () => openCharacter(c.id, { tab: 'details' }),
      picture: c.look && c.actor === c.id && library?.some((p) => p.body === c.look!.body && p.picture) ? <span className="flex h-full w-full items-center justify-center" style={{ background: `${castColour(cast, c.id)}33` }}><Portrait people={library} body={c.look.body} size={36} /></span> : <span className="flex h-full w-full items-center justify-center text-xl font-black" style={{ background: `${castColour(cast, c.id)}33`, color: castColour(cast, c.id) }}>{c.name.slice(0, 1).toUpperCase()}</span> })) },
    { id: 'places', name: 'Places', icon: MapPin, w: TILE, h: TILE_H, per: 4, items: [...places.values()].slice(0, 12).map((list) => { const m = first(list), s = list[0]!;
      return { id: s.place, name: s.place, used: !!chosen && list.includes(chosen), open: () => { castSelection.set(null); sceneSelection.set(s.id); },
        picture: m ? <Still media={m} blob={blobOf(filming, m.asset)} className="h-full w-full" /> : <span className="flex h-full w-full items-center justify-center bg-ink/10 text-ink/40"><MapPin className="size-4" /></span> }; }) },
    { id: 'sound', name: 'Sound', icon: Music, w: CHIP_W, h: CHIP_H, per: 2, items: [...sounds.map((m) => ({ id: m.id, name: m.name, used: false, picture: <Music className="size-3.5" />, open: () => { const clip = project.tracks.flatMap((t) => t.clips).find((c) => 'media' in c && c.media === m.id); sceneSelection.setWorkflow(false); filming.studio.setWorkspace('sound'); if (clip) filming.studio.select(clip.id); } })),
      ...people.filter((c) => Object.keys(c.voices).length).map((c) => ({ id: `voice:${c.id}`, name: `${c.name} voice`, used: speaks.has(c.id), picture: <Mic className="size-3.5" />, open: () => openCharacter(c.id, { focus: 'voice' }) }))] },
  ].filter((g) => g.items.length);
  let x = LEFT, y = top, row = 0; const groups: Group[] = [];
  for (const g of raw) {
    const per = Math.min(g.per, g.items.length), w = Math.max(120, per * (g.w + TILE_GAP) + 12), lines = Math.ceil(g.items.length / g.per), h = 30 + lines * (g.h + 8) + 4;
    if (x > LEFT && x + w > width) { x = LEFT; y += row + GAP_Y; row = 0; }
    groups.push({ id: g.id, name: g.name, icon: g.icon, x, y, w, h, items: g.items.map((item, i) => ({ ...item, w: g.w, h: g.h, x: x + 10 + (i % g.per) * (g.w + TILE_GAP), y: y + 28 + Math.floor(i / g.per) * (g.h + 8) })) });
    x += w + GAP_X; row = Math.max(row, h);
  }
  return { groups, bottom: y + row };
}

/** One scene: its picture once a shot is filmed, its text and what is ready before. */
function SceneCard({ filming, scene, number, chosen, dim, open, menu, grab, drop, style }: { filming: StudioFilming; scene: Scene; number: number; chosen: boolean; dim: boolean; open: () => void; menu: (at: { x: number; y: number }) => void; grab: () => void; drop: () => void; style: React.CSSProperties }) {
  const project = filming.studio.project, cast = project.cast ?? [], state = sceneState(project, scene), ready = scenePreparation(project, scene), words = sceneText(scene), line = sceneLines(project, scene)[0];
  const media = scene.shots.map((m) => project.media.find((x) => x.id === m)).find((m) => m?.kind === 'video'), takes = scene.shots.reduce((n, m) => n + 1 + (project.media.find((x) => x.id === m)?.takes?.length ?? 0), 0) - Math.max(0, scene.shots.length - 1);
  const done = PREPARED.filter((p) => ready[p.id] !== 'missing').length, world = useFilmWorlds()?.list.find((w) => w.id === scene.world);
  return <article aria-label={`Scene ${number}: ${scene.name}, ${STATES[state].name}`} draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/x-genvr-scene', scene.id); grab(); }} onDragOver={(e) => { if (e.dataTransfer.types.includes('text/x-genvr-scene')) e.preventDefault(); }} onDrop={(e) => { e.preventDefault(); drop(); }}
    onContextMenu={(e) => menu(atPointer(e))} data-scene-card={scene.id} className={`absolute flex flex-col rounded-xl border p-2 text-left transition-opacity ${chosen ? '' : 'border-ink/10 bg-surface hover:border-ink/25'}`}
    style={{ ...style, width: CARD_W, height: CARD_H, opacity: dim ? 0.3 : 1, ...(chosen ? { borderColor: BLUE, boxShadow: `0 0 0 1px ${BLUE}`, background: `color-mix(in srgb, ${BLUE} 18%, rgb(var(--surface-rgb, 24 26 31)))` } : {}) }}>
    <button type="button" aria-pressed={chosen} aria-label={`Open scene ${number}: ${scene.name}`} title="Click = open · drag = change the order · right-click = more" onClick={open} className="absolute inset-0 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500" />
    <div className="flex items-center gap-2"><b className="flex h-[18px] min-w-[18px] items-center justify-center rounded bg-ink px-1 text-[10px] text-paper">{number}</b><b className="min-w-0 flex-1 truncate text-xs">{scene.name}</b>
      <button type="button" className={`${icon} relative z-10 size-6`} aria-label={`More for ${scene.name}`} title="More (same as right-click)" aria-haspopup="menu" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => menu(belowButton(e))}><MoreHorizontal className="size-4" /></button></div>
    {world ? <span title="World of this scene" className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-ink/70"><MapPin className="size-3 shrink-0" /><span dir="auto" className="truncate">{world.title}</span></span> : null}
    {media ? <><div className={`pointer-events-none relative mt-1.5 ${world ? 'h-[82px]' : 'h-[99px]'} shrink-0 overflow-hidden rounded-lg`}><Still media={media} blob={blobOf(filming, media.asset)} className="h-full w-full" />
        {state === 'filmed' ? <span className="absolute left-1/2 top-1/2 flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white"><Play className="size-3 fill-current" /></span> : null}
        <span className="absolute bottom-1 right-1 flex items-center gap-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-bold text-white"><Copy className="size-2.5" />{takes} take{takes === 1 ? '' : 's'}</span></div>
        <p dir="auto" className="mt-1.5 truncate text-[11px] text-ink/85">{words || 'No text yet'}</p></>
      : <><p dir="auto" className={`mt-1.5 line-clamp-2 text-[11px] leading-snug ${words ? 'text-ink/85' : 'text-ink/45'}`}>{words || 'Write what happens…'}</p>
        {line ? <p dir="auto" className="mt-1.5 truncate rounded-md bg-ink/10 px-2 py-1.5 text-[11px]">{cast.find((c) => c.id === line.cast)?.name}: {lineText(project, line.text)}</p> : null}
        <div className="mt-auto flex items-center gap-1 pb-1.5">{PREPARED.map((p) => <span key={p.id} title={`${p.name}: ${ready[p.id] === 'ready' ? 'ready' : ready[p.id] === 'missing' ? p.missing : 'not needed'}`} aria-label={`${p.name} ${ready[p.id] === 'missing' ? 'missing' : 'ready'}`}
          className={`relative z-10 flex size-[21px] items-center justify-center rounded ${ready[p.id] === 'missing' ? 'bg-ink/5 text-ink/30' : 'bg-ink/15 text-ink'}`} onClick={open}><p.icon className="size-3" /></span>)}
          <span className="ml-auto text-[10px] text-ink/60">{done} of 5</span></div></>}
    <div className="mt-auto flex items-center gap-1.5"><StateChip state={state} /><span className="flex-1" /><span className="flex -space-x-1.5">{scene.who.slice(0, 4).map((w) => <Face key={w.cast} cast={cast} id={w.cast} size={19} />)}</span>
      <span className="text-[10px] tabular-nums text-ink/70">{sceneTime(project, scene)}</span></div>
  </article>;
}
const Skeleton = ({ number, style }: { number: number; style: React.CSSProperties }) => <div aria-hidden className="absolute animate-pulse space-y-2 rounded-xl border border-ink/10 bg-surface/60 p-2" style={{ ...style, width: CARD_W, height: CARD_H }}>
  <div className="flex items-center gap-2"><b className="flex size-[18px] items-center justify-center rounded bg-ink/40 text-[10px] text-paper">{number}</b><span className="h-2.5 flex-1 rounded bg-ink/10" /></div><div className="h-2.5 rounded bg-ink/10" /><div className="h-2.5 rounded bg-ink/10" /><div className="h-2.5 w-3/5 rounded bg-ink/10" /></div>;

/** Board W1 to W4: every scene of the open episode, chapter or film as a card, joined in story order. */
export function WorkflowBoard({ filming, setMode }: { filming: StudioFilming; setMode: (m: 'board' | 'lanes') => void }) {
  const studio = filming.studio, project = studio.project, off = filming.busy || studio.rendering, chosenId = useSceneSelection();
  const library = useFilmPeople() ?? [];
  const scenes = partScenes(project), chosen = scenes.find((s) => s.id === chosenId), director = project.director, live = going(director), agent = useAgent(filming);
  const [state, setState] = useState<SceneState | 'all'>('all'), [query, setQuery] = useState(''), [menu, setMenu] = useState<OpenMenu | null>(null), [asking, setAsking] = useState(false), [zoom, setZoom] = useState(1);
  const area = useRef<HTMLDivElement>(null), search = useRef<HTMLInputElement>(null), [room, setRoom] = useState({ width: 1060, height: 600 }), moved = useRef<string | null>(null), pan = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  // The agent's scenes: how many are still to come, from the length it was asked for.
  const coming = live && director!.autonomy !== 'auto' && ['waiting_for_agent', 'running'].includes(director!.status) && !director!.steps.some((s) => s.op === 'prepared') ? Math.max(0, Math.min(4, scenesFor(director!.minutes) - scenes.length)) : 0;
  useEffect(() => { const el = area.current; if (!el) return; const read = () => setRoom({ width: el.clientWidth, height: el.clientHeight }); read(); const watch = new ResizeObserver(read); watch.observe(el); return () => watch.disconnect(); }, []);
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.defaultPrevented || (e.target as HTMLElement | null)?.closest('input,textarea,select,[role="menu"]')) return;
    if (e.key === '/') { e.preventDefault(); search.current?.focus(); } if (e.key === 'Escape' && sceneSelection.get()) { e.preventDefault(); sceneSelection.set(null); } };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); }, []);
  const run = (id: string, args: unknown) => { const r = studio.run(id, args); if (!r.ok) studio.setMessage(r.reason); return r.ok ? r.result ?? true : undefined; };
  const cols = Math.max(1, Math.min(6, Math.floor((room.width / zoom - LEFT * 2 + GAP_X) / (CARD_W + GAP_X)))), total = scenes.length + coming, rows = Math.ceil(total / cols);
  const place = (i: number) => ({ left: LEFT + (i % cols) * (CARD_W + GAP_X), top: TOP + Math.floor(i / cols) * (CARD_H + GAP_Y) });
  const wide = LEFT * 2 + cols * (CARD_W + GAP_X) - GAP_X, refs = references(filming, scenes, chosen, wide, TOP + rows * (CARD_H + GAP_Y) + 8, library), height = (refs.groups.length ? refs.bottom : TOP + rows * (CARD_H + GAP_Y)) + 90;
  const width = Math.max(wide, ...refs.groups.map((g) => g.x + g.w + LEFT));
  const q = query.trim().toLowerCase(), matches = (s: Scene) => (state === 'all' || sceneState(project, s) === state) && (!q || [s.name, s.instructions, s.place, filmWorlds.of(s)?.title ?? '', ...s.who.map((w) => (project.cast ?? []).find((c) => c.id === w.cast)?.name ?? ''), ...sceneLines(project, s).flatMap((l) => Object.values(l.text))].some((t) => t.toLowerCase().includes(q)));
  const threads = Array.from({ length: Math.max(0, total - 1) }, (_, i) => { const a = place(i), b = place(i + 1);
    return a.top === b.top ? `M${a.left + CARD_W} ${a.top + CARD_H / 2} H${b.left}` : `M${a.left + CARD_W / 2} ${a.top + CARD_H} V${b.top - GAP_Y / 2} H${b.left + CARD_W / 2} V${b.top}`; });
  const used = chosen ? refs.groups.flatMap((g) => g.items.filter((i) => i.used).map((i) => ({ x: i.x + i.w / 2, y: g.y }))) : [], at = chosen ? place(scenes.indexOf(chosen)) : null, bus = refs.groups.length ? Math.min(...refs.groups.map((g) => g.y)) - 7 : 0;
  const open = (s: Scene) => { castSelection.set(null); sceneSelection.setEpisode(null); sceneSelection.setShot(null); sceneSelection.set(chosenId === s.id ? null : s.id); };
  const addScene = () => { const id = run('scene.add', { name: `Scene ${scenes.length + 1}`, ...(hasParts(project) ? { episode: partNumber(project) } : {}) }); if (typeof id === 'string') sceneSelection.set(id); };
  const add = (e: React.MouseEvent<HTMLElement>) => { const target = chosen ?? scenes.at(-1); setMenu({ at: belowButton(e), items: [
    { label: 'Scene', icon: Clapperboard, disabled: off, why: 'Wait for the studio', run: addScene },
    { label: target ? `Shot in “${target.name}”` : 'Shot', icon: Film, disabled: off || !target, why: target ? 'Wait for the studio' : 'Add a scene first', run: () => { run('scene.plan.add', { scene: target!.id, name: `Shot ${(target!.plan?.length ?? 0) + 1}`, seconds: 5 }); sceneSelection.set(target!.id); } },
    { label: 'Link between shots', icon: ArrowLeftRight, disabled: !scenes.some((s) => s.shots.length), why: 'Film a shot first', run: () => setMode('lanes') },
    ...(hasParts(project) ? ['divider' as const, { label: partWord(project), icon: ListOrdered, disabled: off, why: 'Wait for the studio', run: () => { const part = project.episodes![partNumber(project) - 1]!, id = run('episode.add', { title: `${partWord(project)} ${project.episodes!.length + 1}`, ...(part.season ? { season: part.season } : {}), ...(part.seconds ? { seconds: part.seconds } : {}) }); if (typeof id === 'string') openWorkPart(filming, id); } }] : [])] }); };
  const states = (e: React.MouseEvent<HTMLElement>) => { const r = e.currentTarget.getBoundingClientRect(); setMenu({ at: { x: r.left, y: r.bottom + 4 }, items: [{ label: 'All states', icon: state === 'all' ? Check : Layers, keys: String(scenes.length), run: () => setState('all') }, 'divider',
    ...(Object.keys(STATES) as SceneState[]).map((id): MenuItem => ({ label: STATES[id].name, icon: state === id ? Check : STATES[id].icon, keys: String(scenes.filter((s) => sceneState(project, s) === id).length), run: () => setState(id) }))] }); };
  /** Starts a run that writes and stops before filming, then tells the agent. */
  const start = (idea: string, minutes: number, autonomy: DirectorRun['autonomy'], only?: Scene) => {
    const where = partTitle(project), series = isSeries(project), task = only ? `Prepare only scene “${only.name}”${where ? ` of ${where}` : ''}: fill what is missing, keep the owner's text.` : scenes.length ? `Prepare the scenes${where ? ` of ${where}` : ''}: fill what is missing, keep the owner's text.` : `Write the scenes${where ? ` of ${where}` : ''}, about ${scenesFor(minutes)}.`;
    if (!run('director.start', { idea: [task, idea].filter(Boolean).join('\n').slice(0, 2000), kind: series ? 'series' : 'film', episodes: 1, minutes: Math.max(1, Math.min(120, minutes)), autonomy, world: 'place' })) return;
    setAsking(false); void agent.ask(`${ORDER}\n\n${task}${idea ? `\nThe owner's idea: ${idea}` : ''}${only ? `\nScene id: ${only.id}` : ''}${autonomy === 'each' ? '\nThe owner approves every step.' : ''}`);
  };
  const stop = () => { agent.cancel(); run('director.stop', {}); };
  const allow = (step: string) => { const prepared = director?.steps.find((s) => s.id === step)?.op === 'prepared'; if (run('director.approve', { step })) void agent.ask(prepared ? 'I read the scenes and allow filming. Continue the director run: film the scenes one after another, and report each step.' : 'I approve this step. Continue the director run.'); };
  const fit = () => { const need = LEFT * 2 + Math.min(4, Math.max(1, total)) * (CARD_W + GAP_X), h = TOP + Math.ceil(total / Math.min(4, Math.max(1, total))) * (CARD_H + GAP_Y) + 180; setZoom(Math.max(0.5, Math.min(1, Math.floor(Math.min(room.width / need, room.height / h) * 20) / 20))); area.current?.scrollTo({ left: 0, top: 0 }); };
  const empty = !scenes.length && !live, float = live || asking || empty;
  return <div className="absolute inset-0 z-30 flex flex-col bg-paper text-ink" aria-label="Workflow">
    <WorkflowHead filming={filming} mode="board" setMode={setMode}>
      <button type="button" className={button} aria-haspopup="menu" title="Show only scenes in one state" onPointerDown={(e) => e.stopPropagation()} onClick={states}>{state === 'all' ? <RefreshCw className="size-3.5" /> : (() => { const I = STATES[state].icon; return <I className={`size-3.5 ${STATES[state].tone}`} />; })()}{state === 'all' ? 'All states' : STATES[state].name}<ChevronDown className="size-3" /></button>
      <span className="flex-1" />
      <label className="relative" title="Find a scene, a person, a place or words (/)"><Search className="absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-ink/45" /><input ref={search} type="search" aria-label="Find a scene" placeholder="Find /" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setQuery(''); e.currentTarget.blur(); } }}
        className="h-8 w-24 rounded-md bg-ink/10 pl-7 pr-2 text-xs focus:w-40 focus:outline-none focus:ring-1 focus:ring-ink/30" /></label>
      <button type="button" className={button} aria-haspopup="menu" disabled={off} onPointerDown={(e) => e.stopPropagation()} onClick={add}><Plus className="size-3.5" />Add<ChevronDown className="size-3" /></button>
      {scenes.length && !live ? <button type="button" className={primary} disabled={off} onClick={() => setAsking(!asking)} data-film-id="film.workflow.agent"><Bot className="size-3.5" />Prepare with an agent</button> : null}
    </WorkflowHead>
    {menu ? <ContextMenu at={menu.at} title={menu.title} items={menu.items} close={() => setMenu(null)} /> : null}
    <div className="flex min-h-0 flex-1"><div className="relative min-w-0 flex-1">
      <div ref={area} className="absolute inset-0 overflow-auto" style={{ backgroundImage: 'radial-gradient(rgb(127 127 127 / 0.16) 1px, transparent 1px)', backgroundSize: '18px 18px' }}
        onPointerDown={(e) => { if ((e.target as HTMLElement).closest('button,input,article')) return; const el = area.current!; pan.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { const p = pan.current, el = area.current; if (p && el) { el.scrollLeft = p.left - (e.clientX - p.x); el.scrollTop = p.top - (e.clientY - p.y); } }} onPointerUp={() => { pan.current = null; }}>
        <div style={{ width: width * zoom, height: (height + (float ? 120 : 0)) * zoom }}><div className="relative origin-top-left" style={{ width, height, transform: `scale(${zoom})` }}>
          <svg aria-hidden className="pointer-events-none absolute inset-0" width={width} height={height} fill="none">
            {threads.map((d, i) => <path key={i} d={d} stroke="currentColor" strokeOpacity={i >= scenes.length - 1 ? 0.15 : 0.4} strokeWidth={1.4} />)}
            {used.length && at ? <><path d={`M${at.left + CARD_W / 5} ${at.top + CARD_H} V${bus}`} stroke={BLUE} strokeWidth={1.8} /><path d={`M${Math.min(at.left + CARD_W / 5, ...used.map((u) => u.x))} ${bus} H${Math.max(at.left + CARD_W / 5, ...used.map((u) => u.x))}`} stroke={BLUE} strokeWidth={1.8} />{used.map((u, i) => <path key={i} d={`M${u.x} ${bus} V${u.y}`} stroke={BLUE} strokeWidth={1.8} />)}</> : null}
          </svg>
          {scenes.map((s, i) => <SceneCard key={s.id} filming={filming} scene={s} number={i + 1} chosen={chosen === s} dim={!matches(s)} open={() => open(s)} menu={(p) => setMenu({ at: p, title: `${i + 1} · ${s.name}`, items: sceneMenuItems(filming, s) })} grab={() => { moved.current = s.id; }}
            drop={() => { const id = moved.current; moved.current = null; if (id && id !== s.id) run('scene.move', { scene: id, index: (project.scenes ?? []).findIndex((x) => x.id === s.id) }); }} style={place(i)} />)}
          {Array.from({ length: coming }, (_, i) => <Skeleton key={i} number={scenes.length + i + 1} style={place(scenes.length + i)} />)}
          {refs.groups.map((g) => <section key={g.id} aria-label={g.name} className="absolute rounded-xl border border-ink/10 bg-surface" style={{ left: g.x, top: g.y, width: g.w, height: g.h }}><h3 className="flex items-center gap-1.5 px-2.5 pt-2 text-[10px] font-semibold text-ink/60"><g.icon className="size-3" />{g.name}</h3></section>)}
          {refs.groups.flatMap((g) => g.items.map((i) => <button key={g.id + i.id} type="button" aria-label={`${i.name}${i.used ? ', used in the chosen scene' : ''}`} title={i.name} onClick={i.open} className="absolute text-[10px] font-semibold" style={{ left: i.x, top: i.y, width: i.w, height: i.h }}>
            {g.id === 'sound' ? <span className="flex h-full w-full items-center gap-1.5 rounded-md bg-ink/10 px-2.5 hover:bg-ink/15" style={i.used ? { boxShadow: `0 0 0 2px ${BLUE}` } : undefined}>{i.picture}<span className="truncate">{i.name}</span></span>
              : <><span className="block h-[46px] w-full overflow-hidden rounded-md" style={i.used ? { boxShadow: `0 0 0 2px ${BLUE}` } : undefined}>{i.picture}</span><span className="mt-0.5 block truncate text-center">{i.name}</span></>}</button>))}
        </div></div>
      </div>
      {q || state !== 'all' ? scenes.length && !scenes.some(matches) ? <p role="status" className="absolute left-1/2 top-4 -translate-x-1/2 rounded-md bg-surface px-3 py-2 text-xs shadow">No scene matches. <button type="button" className="font-bold underline" onClick={() => { setQuery(''); setState('all'); }}>Show all</button></p> : null : null}
      {float ? <div className={`pointer-events-none absolute inset-x-0 flex justify-center [&>*]:pointer-events-auto ${empty ? 'top-1/4' : 'bottom-14'}`}>{live ? <RunBar filming={filming} run={director!} allow={allow} stop={stop} look={() => { void agent.ask(`${ORDER}\n\n${director!.idea}`); }} /> : <IdeaBox filming={filming} start={start} {...(empty ? {} : { close: () => setAsking(false) })} />}</div> : null}
      <div className="absolute bottom-3 right-3 flex items-center rounded-lg bg-surface p-0.5 shadow-lg ring-1 ring-ink/10"><button type="button" className={icon} aria-label="Zoom out" title="Zoom out" onClick={() => setZoom((z) => Math.max(0.5, Math.round((z - 0.1) * 10) / 10))}><Minus className="size-3.5" /></button>
        <button type="button" className="w-11 text-center text-[11px] font-bold tabular-nums" title="Real size" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
        <button type="button" className={icon} aria-label="Zoom in" title="Zoom in" onClick={() => setZoom((z) => Math.min(1.6, Math.round((z + 0.1) * 10) / 10))}><Plus className="size-3.5" /></button><button type="button" className={icon} aria-label="Fit" title="Fit all scenes" onClick={fit}><Maximize className="size-3.5" /></button></div>
    </div>
    {chosen ? <ScenePage filming={filming} scene={chosen} improve={() => { if (live) studio.setMessage('An agent is already working here; stop it first.'); else start('', Math.max(1, Math.round((project.episodes?.[partNumber(project) - 1]?.seconds ?? 60) / 60)), 'before_filming', chosen); }}
      details={() => { openSceneSheet(chosen.id, { tab: 'sound' }); sceneSelection.askDetails(); }} close={() => sceneSelection.set(null)} /> : null}</div>
  </div>;
}
