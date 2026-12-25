'use client';

import { useEffect, useState } from 'react';
import { AlignLeft, ArrowDown, ArrowUp, Bot, Camera, Check, CircleDot, Copy, Film, ListChecks, MapPin, MessageSquare, Music, PenLine, Plus, Trash2, Users, X, type LucideIcon } from 'lucide-react';
import { SceneWorld } from './world-menu';
import { PawPrint } from 'lucide-react';
import { useFilmPeople } from '../../../lib/video-studio/film-cast';
import { filmWorlds } from '../../../lib/video-studio/film-worlds';
import { ACT_ICONS, actName, freeName } from './group-card';
import { Portrait } from './portrait';
import { partLabel, sceneLines, scenePreparation, sceneSeconds, sceneState, toSeconds, type PlannedShot, type Scene } from '@genvr/film';
import type { StudioFilming } from '../../../lib/use-studio-filming';
import { DragNumber } from './drag-number';
import { PREPARED, Face, StateChip, Still, blobOf, clock, filmAgain, filmScene, hasParts, mainLanguage, partNumber, partScenes, useBlobUrl } from './scene-work';

const button = 'inline-flex items-center justify-center gap-1.5 rounded-md bg-ink/10 px-3 py-2 text-xs font-bold hover:bg-ink/15 disabled:opacity-35';
const primary = 'inline-flex items-center justify-center gap-1.5 rounded-md bg-ink px-3 py-2 text-xs font-bold text-paper hover:bg-ink/85 disabled:opacity-35';
const icon = 'inline-flex size-7 shrink-0 items-center justify-center rounded-md hover:bg-ink/10 disabled:opacity-35';
const field = 'w-full rounded-md border border-transparent bg-transparent px-1.5 py-1 text-xs hover:border-ink/15 focus:border-ink/30 focus:bg-paper focus:outline-none';

function Part({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return <section aria-label={title} className="flex gap-2 px-3 py-2"><Icon className="mt-1 size-3.5 shrink-0 text-ink/50" /><div className="min-w-0 flex-1"><div className="flex min-h-6 items-center text-[11px] text-ink/60"><span className="flex-1">{title}</span>{action}</div>{children}</div></section>;
}

/** Board G28: the extras and animals of the scene's world. All of them, until the scene chooses. */
function BehindThem({ filming, scene, off }: { filming: StudioFilming; scene: Scene; off: boolean }) {
  const studio = filming.studio, people = useFilmPeople() ?? [], first = filmWorlds.get()?.list[0]?.id, world = scene.world ?? first;
  const here = (studio.project.groups ?? []).filter((g) => (g.world ?? first) === world), behind = scene.groups ?? here.map((g) => ({ group: g.id, job: '' })), free = here.filter((g) => !behind.some((b) => b.group === g.id));
  const run = (id: string, args: object) => { const result = studio.run(id, args); if (!result.ok) studio.setMessage(result.reason); return result.ok ? result.result : undefined; };
  const set = (groups: typeof behind) => run('scene.set', { scene: scene.id, groups });
  if (!here.length) return null;
  // One of them becomes a main character of this scene and keeps its look.
  const up = (id: string) => { const made = run('group.promote', { group: id, name: freeName(filming, 'Character') }); if (typeof made === 'string') run('scene.set', { scene: scene.id, who: [...scene.who, { cast: made, job: '' }] }); };
  return <Part icon={PawPrint} title="Behind them" action={free.length ? <span className="relative inline-flex" title="Add a group"><Plus className="pointer-events-none absolute left-1.5 top-1.5 size-3.5" /><select aria-label="Add a group" className="size-7 cursor-pointer appearance-none rounded-md bg-transparent text-transparent hover:bg-ink/10" disabled={off} value="" onChange={(e) => { if (e.target.value) set([...behind, { group: e.target.value, job: '' }]); }}>
    <option value="" />{free.map((g) => <option key={g.id} value={g.id} className="text-black">{g.name}</option>)}</select></span> : null}>
    {behind.map((b, i) => { const g = here.find((x) => x.id === b.group); if (!g) return null; const Act = ACT_ICONS[g.act]; return <div key={g.id} className="group flex items-center gap-2 py-0.5"><Portrait people={people} body={g.looks[0]} kind={g.kind} size={22} /><b className="max-w-24 truncate text-xs">{g.name}</b><Act className="size-3 shrink-0 text-ink/50" aria-label={actName(g)} />
      <input aria-label="What they do" dir="auto" maxLength={200} placeholder={actName(g).toLowerCase()} className={`${field} min-w-0 flex-1`} defaultValue={b.job} key={scene.id + g.id + b.job} disabled={off} onBlur={(e) => { if (e.target.value !== b.job) set(behind.map((x, j) => j === i ? { ...x, job: e.target.value } : x)); }} />
      <span className="rounded-full bg-ink/10 px-1.5 text-[10.5px] font-bold">{g.count}</span>
      <button type="button" className={`${icon} opacity-0 focus:opacity-100 group-hover:opacity-100`} aria-label="Move up: make one a main character" title="Move up: make one a main character" disabled={off || !g.looks.length} onClick={() => up(g.id)}><ArrowUp className="size-3.5" /></button>
      <button type="button" className={`${icon} opacity-0 focus:opacity-100 group-hover:opacity-100`} aria-label="Take out of scene" title="Take out of scene" disabled={off} onClick={() => set(behind.filter((_, j) => j !== i))}><X className="size-3.5" /></button></div>; })}
    {!behind.length ? <p className="text-xs text-ink/50">Nobody behind them.</p> : null}</Part>;
}

/** The scene's shots, one after another. */
function ScenePlayer({ filming, shots, at, setAt }: { filming: StudioFilming; shots: string[]; at: number; setAt: (n: number) => void }) {
  const media = filming.studio.project.media.find((m) => m.id === shots[at]), url = useBlobUrl(blobOf(filming, media?.asset)), [play, setPlay] = useState(false);
  return url ? <video key={url} src={url} controls playsInline autoPlay={play} onPlay={() => setPlay(true)} onPause={(e) => { if (!e.currentTarget.ended) setPlay(false); }} onEnded={() => { if (at + 1 < shots.length) setAt(at + 1); else { setPlay(false); setAt(0); } }}
    aria-label={media?.name} className="aspect-video w-full rounded-lg bg-black" /> : <div className="flex aspect-video w-full items-center justify-center rounded-lg bg-ink/10 text-xs text-ink/50">The recording is being read…</div>;
}

/** Board W3: a scene opened beside the board. Before filming its text and plan; after filming the video on top and everything written stays. */
export function ScenePage({ filming, scene, improve, details, close }: { filming: StudioFilming; scene: Scene; /** Ask an agent to prepare this scene. */ improve: () => void; details: () => void; close: () => void }) {
  const people = useFilmPeople() ?? [];
  const studio = filming.studio, project = studio.project, off = filming.busy || studio.rendering, cast = project.cast ?? [], lang = mainLanguage(project);
  const state = sceneState(project, scene), prepared = scenePreparation(project, scene), lines = sceneLines(project, scene), length = sceneSeconds(project, scene), plan = scene.plan ?? [];
  const [at, setAt] = useState(0), [say, setSay] = useState<{ cast: string; text: string } | null>(null), [open, setOpen] = useState<string | null>(null);
  useEffect(() => { setAt(0); setSay(null); setOpen(null); }, [scene.id]);
  const run = (id: string, args: unknown) => { const r = studio.run(id, args); if (!r.ok) studio.setMessage(r.reason); return r.ok; };
  const set = (patch: Record<string, unknown>) => run('scene.set', { scene: scene.id, ...patch });
  const number = partScenes(project).findIndex((s) => s.id === scene.id) + 1, shot = Math.min(at, Math.max(0, scene.shots.length - 1)), media = project.media.find((m) => m.id === scene.shots[shot]);
  const takes = media ? [...(media.takes ?? []).map((t) => ({ take: t.take, used: false, seconds: toSeconds(t.duration) })), { take: media.take ?? 1, used: true, seconds: toSeconds(media.duration) }].sort((a, b) => b.take - a.take) : [];
  const addLine = () => { if (say?.text.trim() && run('line.write', { cast: say.cast, text: { [lang]: say.text.trim() }, episode: scene.episode, scene: scene.id })) {
    if (!scene.who.some((w) => w.cast === say.cast)) set({ who: [...scene.who, { cast: say.cast, job: '' }] }); setSay({ cast: say.cast, text: '' }); } };
  const free = cast.filter((c) => !scene.who.some((w) => w.cast === c.id));
  const unplanned = scene.shots.filter((m) => !plan.some((p) => p.shot === m));
  return <aside aria-label={`Scene ${scene.name}`} data-film-id="film.workflow.scene" className="flex w-[23rem] max-w-[60%] shrink-0 flex-col border-l border-ink/10 bg-surface text-ink">
    <header className="flex items-center gap-2 border-b border-ink/10 px-3 py-2">
      <b className="flex size-6 shrink-0 items-center justify-center rounded-md bg-ink text-xs text-paper">{number}</b>
      <div className="min-w-0 flex-1"><input aria-label="Scene name" className="w-full bg-transparent text-sm font-bold focus:outline-none focus:ring-1 focus:ring-ink/30" maxLength={60} defaultValue={scene.name} key={scene.id + scene.name}
        onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== scene.name) set({ name }); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
        {hasParts(project) ? <span className="block text-[11px] text-ink/55">{partLabel(project, partNumber(project))}</span> : null}</div>
      <StateChip state={state} />
      <button type="button" className={icon} aria-label="Spots, own sound levels and exact moves" title="Spots, own sound levels and exact moves" onClick={details}><ListChecks className="size-4" /></button>
      <button type="button" className={icon} aria-label="Close scene" title="Close (Esc)" onClick={close}><X className="size-4" /></button>
    </header>
    <div className="min-h-0 flex-1 overflow-y-auto pb-2">
      {scene.shots.length ? <div className="px-3 pt-3"><ScenePlayer filming={filming} shots={scene.shots} at={shot} setAt={setAt} />
        <div className="mt-2 flex flex-wrap items-center gap-1.5">{takes.map((t) => <button key={t.take} type="button" aria-pressed={t.used} disabled={off || t.used && takes.length > 1} title={t.used ? 'This take is in the film' : 'Use this take in the film'}
          onClick={() => { if (!t.used) run('shot.take', { media: media!.id, take: t.take }); }} className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold ${t.used ? 'bg-ink text-paper' : 'bg-ink/10 hover:bg-ink/15'}`}><Copy className="size-3" />Take {t.take}{t.used ? ' · used' : ''}</button>)}
          <span className="flex-1" /><span className="text-xs text-ink/60">{media?.name} · {clock(toSeconds(media?.duration ?? 0))}</span></div></div>
        : <div className="flex flex-wrap items-center gap-1 px-3 pt-3" aria-label="What is ready">{PREPARED.map((p) => { const is = prepared[p.id];
          return <button key={p.id} type="button" disabled={off || is === 'ready'} aria-label={`${p.name}: ${is === 'ready' ? 'ready' : is === 'missing' ? 'missing' : 'not needed'}`}
            title={is === 'ready' ? `${p.name}: ready` : is === 'missing' ? `${p.missing}. Click if this scene does not need it.` : `Not needed in this scene. Click to need it again.`}
            onClick={() => set({ skip: is === 'missing' ? [...(scene.skip ?? []), p.id] : (scene.skip ?? []).filter((x) => x !== p.id) })}
            className={`inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[11px] font-semibold ${is === 'ready' ? 'bg-ink/15' : is === 'missing' ? 'bg-ink/5 text-ink/45 hover:bg-ink/10' : 'bg-ink/5 text-ink/45 line-through'}`}><p.icon className="size-3.5" />{p.name}</button>; })}</div>}
      <Part icon={AlignLeft} title="What happens"><textarea aria-label="What happens" dir="auto" rows={3} maxLength={2000} placeholder="One sentence is enough to begin…" className={`${field} -ml-1.5 resize-none text-[13px] leading-snug`} defaultValue={scene.instructions} key={scene.id + scene.instructions}
        disabled={off} onBlur={(e) => { if (e.target.value !== scene.instructions) set({ instructions: e.target.value }); }} /></Part>
      <Part icon={MessageSquare} title="What they say" action={cast.length ? <button type="button" className={icon} aria-label="Add a line" title="Add a line" disabled={off} onClick={() => setSay(say ? null : { cast: scene.who[0]?.cast ?? cast[0]!.id, text: '' })}><Plus className="size-3.5" /></button> : null}>
        {lines.map((l) => <div key={l.id} className="group flex items-start gap-1.5"><b className="w-16 shrink-0 truncate pt-1 text-xs">{cast.find((c) => c.id === l.cast)?.name}</b>
          <textarea aria-label={`What ${cast.find((c) => c.id === l.cast)?.name ?? 'they'} says`} dir="auto" rows={1} maxLength={500} className={`${field} min-w-0 flex-1 resize-none`} style={{ fieldSizing: 'content' } as React.CSSProperties} defaultValue={l.text[lang] ?? Object.values(l.text)[0] ?? ''} key={l.id + JSON.stringify(l.text)} disabled={off}
            onBlur={(e) => { const words = e.target.value, key = l.text[lang] === undefined ? Object.keys(l.text)[0] ?? lang : lang; if (words !== (l.text[key] ?? '')) run('line.set', { line: l.id, text: { [key]: words } }); }} />
          <button type="button" className={`${icon} ${l.status === 'approved' ? 'text-green-500' : 'text-ink/45'}`} aria-pressed={l.status === 'approved'} disabled={off} aria-label={l.status === 'approved' ? 'Approved' : 'Approve this line'} title={l.status === 'approved' ? 'Approved. Click = back to draft' : 'Approve this line (only you can)'} onClick={() => run('line.approve', { line: l.id, approved: l.status !== 'approved' })}><Check className="size-3.5" /></button>
          <button type="button" className={`${icon} opacity-0 focus:opacity-100 group-hover:opacity-100`} aria-label="Delete line" title="Delete line" disabled={off} onClick={() => run('line.remove', { line: l.id })}><Trash2 className="size-3.5" /></button></div>)}
        {!lines.length && !say ? <p className="text-xs text-ink/50">{cast.length ? 'Nobody speaks yet.' : 'Add characters in the Cast tab first.'}</p> : null}
        {say ? <div className="mt-1 flex gap-1"><select aria-label="Who speaks" className="w-20 rounded-md border border-ink/15 bg-paper px-1 text-xs" value={say.cast} onChange={(e) => setSay({ ...say, cast: e.target.value })}>{cast.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <input autoFocus aria-label="New line" dir="auto" maxLength={500} placeholder="What do they say?" className="min-w-0 flex-1 rounded-md border border-ink/15 bg-paper px-2 py-1.5 text-xs" value={say.text} onChange={(e) => setSay({ ...say, text: e.target.value })}
            onKeyDown={(e) => { if (e.key === 'Enter') addLine(); if (e.key === 'Escape') { e.stopPropagation(); setSay(null); } }} /><button type="button" className={icon} aria-label="Save line" title="Save (Enter)" disabled={off || !say.text.trim()} onClick={addLine}><Check className="size-4" /></button></div> : null}</Part>
      <Part icon={Users} title="Who is in it" action={free.length ? <span className="relative inline-flex" title="Add a character"><Plus className="pointer-events-none absolute left-1.5 top-1.5 size-3.5" /><select aria-label="Add a character" className="size-7 cursor-pointer appearance-none rounded-md bg-transparent text-transparent hover:bg-ink/10" disabled={off} value="" onChange={(e) => { if (e.target.value) set({ who: [...scene.who, { cast: e.target.value, job: '' }] }); }}>
        <option value="" />{free.map((c) => <option key={c.id} value={c.id} className="text-black">{c.name}</option>)}</select></span> : null}>
        {scene.who.map((w, i) => <div key={w.cast} className="group flex items-center gap-2 py-0.5">{cast.find((c) => c.id === w.cast)?.look ? <Portrait people={people} body={cast.find((c) => c.id === w.cast)!.look!.body} size={22} /> : <Face cast={cast} id={w.cast} size={22} />}<b className="text-xs">{cast.find((c) => c.id === w.cast)?.name}</b>
          <input aria-label="What they do" dir="auto" maxLength={200} placeholder="what they do" className={`${field} min-w-0 flex-1`} defaultValue={w.job} key={scene.id + w.cast + w.job} disabled={off} onBlur={(e) => { if (e.target.value !== w.job) set({ who: scene.who.map((x, j) => j === i ? { ...x, job: e.target.value } : x) }); }} />
          <button type="button" className={`${icon} opacity-0 focus:opacity-100 group-hover:opacity-100`} aria-label="Take out of scene" title="Take out of scene" disabled={off} onClick={() => set({ who: scene.who.filter((_, j) => j !== i) })}><X className="size-3.5" /></button></div>)}
        {!scene.who.length ? <p className="text-xs text-ink/50">Nobody yet.</p> : null}</Part>
      <BehindThem filming={filming} scene={scene} off={off} />
      <div className="grid grid-cols-2">
        <Part icon={MapPin} title="Place"><SceneWorld filming={filming} scene={scene} className="mb-1" /><input aria-label="Place" dir="auto" maxLength={120} placeholder="Where?" className={`${field} -ml-1.5`} defaultValue={scene.place} key={scene.id + 'p' + scene.place} disabled={off} onBlur={(e) => { if (e.target.value !== scene.place) set({ place: e.target.value }); }} />
          <input aria-label="When" dir="auto" maxLength={60} placeholder="night, light rain" className={`${field} -ml-1.5`} defaultValue={scene.when} key={scene.id + 'w' + scene.when} disabled={off} onBlur={(e) => { if (e.target.value !== scene.when) set({ when: e.target.value }); }} /></Part>
        <Part icon={Music} title="Sound"><button type="button" className={`${field} -ml-1.5 text-left`} title="Change the sound of this scene" onClick={details}>{scene.sound.mode === 'own' ? `Its own: nature ${scene.sound.ambience}, steps ${scene.sound.steps}` : 'Same as the world'}</button></Part></div>
      <Part icon={Camera} title={`Shots${length.filmed ? ` · ${clock(length.filmed)} filmed` : ''}${length.planned ? ` · ${clock(length.planned)} planned` : ''}`} action={<button type="button" className={icon} aria-label="Plan a shot" title="Plan a shot" disabled={off} onClick={() => run('scene.plan.add', { scene: scene.id, name: `Shot ${plan.length + 1}`, seconds: 5 })}><Plus className="size-3.5" /></button>}>
        <ol className="space-y-1">{plan.map((p, i) => <ShotRow key={p.id} filming={filming} scene={scene} plan={p} index={i} last={i === plan.length - 1} open={open === p.id} toggle={() => setOpen(open === p.id ? null : p.id)} show={() => { const n = scene.shots.indexOf(p.shot ?? ''); if (n >= 0) setAt(n); }} run={run} />)}
          {unplanned.map((id) => { const m = project.media.find((x) => x.id === id); return <li key={id}><button type="button" className="flex w-full items-center gap-2.5 rounded-md p-1 text-left hover:bg-ink/5" onClick={() => setAt(scene.shots.indexOf(id))}><Still media={m} blob={blobOf(filming, m?.asset)} className="h-9 w-16 shrink-0 rounded" />
            <span className="min-w-0 flex-1"><b className="block truncate text-xs">{m?.name}</b><span className="block truncate text-[11px] text-ink/55">{m?.camera?.preset ?? 'player view'}</span></span><span className="text-[11px] text-ink/55">{Math.round(toSeconds(m?.duration ?? 0))} s</span></button></li>; })}</ol>
        {!plan.length && !scene.shots.length ? <p className="text-xs text-ink/50">No shot planned yet.</p> : null}</Part>
    </div>
    <footer className="flex items-center gap-2 border-t border-ink/10 px-3 py-2.5">
      {state === 'filmed' ? <><button type="button" className={button} disabled={off || !media} title="Films the shown shot again; the take you have is kept" onClick={() => filmAgain(filming, media!.id)}><CircleDot className="size-3.5" />Film again</button><span className="flex-1" />
        <button type="button" className={primary} disabled={!media} onClick={() => { const clip = project.tracks.flatMap((t) => t.clips).find((c) => c.type === 'media' && c.media === media!.id); close(); studio.setWorkspace('edit'); if (clip) { studio.select(clip.id); studio.setPlayhead(toSeconds(clip.start)); } }} data-film-id="film.workflow.timeline"><Film className="size-3.5" />Open in timeline</button></>
        : <><button type="button" className={button} disabled={off} onClick={improve}><Bot className="size-3.5" />{state === 'idea' ? 'Prepare with an agent' : 'Improve with an agent'}</button><span className="flex-1" />
          <button type="button" className={primary} disabled={off} onClick={() => filmScene(filming, scene)}><CircleDot className="size-3.5" />{state === 'filming' ? 'Film the next shot' : 'Film this scene'}</button></>}
    </footer>
  </aside>;
}

/** One planned shot: its picture when it is filmed; the pencil opens its words, length and camera. */
function ShotRow({ filming, scene, plan: p, index, last, open, toggle, show, run }: { filming: StudioFilming; scene: Scene; plan: PlannedShot; index: number; last: boolean; open: boolean; toggle: () => void; show: () => void; run: (id: string, args: unknown) => boolean }) {
  const project = filming.studio.project, m = project.media.find((x) => x.id === p.shot), off = filming.busy || filming.studio.rendering;
  const set = (patch: Record<string, unknown>) => run('scene.plan.set', { scene: scene.id, plan: p.id, ...patch });
  const line = [p.camera, p.action].filter(Boolean).join(' · ');
  return <li className="rounded-md hover:bg-ink/5"><div className="flex items-center gap-2.5 p-1"><button type="button" className="flex min-w-0 flex-1 items-center gap-2.5 text-left" onClick={() => m ? show() : toggle()}><Still media={m} blob={blobOf(filming, m?.asset)} className="h-9 w-16 shrink-0 rounded" />
    <span className="min-w-0 flex-1"><b className="block truncate text-xs">{p.name}</b><span className="block truncate text-[11px] text-ink/55">{line || 'No camera yet'}</span></span></button>
    <span className="text-[11px] text-ink/55">{m ? Math.round(toSeconds(m.duration)) : p.seconds} s</span><button type="button" className={icon} aria-expanded={open} aria-label={`Change ${p.name}`} title="Change this shot" onClick={toggle}><PenLine className="size-3.5" /></button></div>
    {open ? <div className="space-y-1 px-1 pb-2"><input aria-label="Shot name" className="w-full rounded-md border border-ink/15 bg-paper px-2 py-1.5 text-xs" maxLength={60} defaultValue={p.name} onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== p.name) set({ name }); }} />
      <textarea aria-label="What happens in this shot" dir="auto" rows={2} placeholder="What happens in this shot" className="w-full resize-none rounded-md border border-ink/15 bg-paper px-2 py-1.5 text-xs" maxLength={600} defaultValue={p.action} onBlur={(e) => { if (e.target.value !== p.action) set({ action: e.target.value }); }} />
      <input aria-label="Camera of this shot" dir="auto" placeholder="Camera: follows from behind" className="w-full rounded-md border border-ink/15 bg-paper px-2 py-1.5 text-xs" maxLength={120} defaultValue={p.camera ?? ''} onBlur={(e) => { if (e.target.value !== (p.camera ?? '')) set({ camera: e.target.value }); }} />
      <div className="flex items-center gap-1"><DragNumber label="Length" value={p.seconds} min={0.5} max={180} step={0.5} unit="s" width="w-28" disabled={off} commit={(seconds) => set({ seconds })} /><span className="flex-1" />
        <button type="button" className={icon} aria-label="Move up" title="Move up" disabled={off || !index} onClick={() => run('scene.plan.move', { scene: scene.id, plan: p.id, index: index - 1 })}><ArrowUp className="size-3.5" /></button>
        <button type="button" className={icon} aria-label="Move down" title="Move down" disabled={off || last} onClick={() => run('scene.plan.move', { scene: scene.id, plan: p.id, index: index + 1 })}><ArrowDown className="size-3.5" /></button>
        <button type="button" className={icon} aria-label="Delete planned shot" title="Delete planned shot" disabled={off} onClick={() => run('scene.plan.remove', { scene: scene.id, plan: p.id })}><Trash2 className="size-3.5" /></button></div></div> : null}</li>;
}
