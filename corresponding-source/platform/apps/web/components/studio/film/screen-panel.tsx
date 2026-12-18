'use client';
import { useRef } from 'react';
import { Crosshair, FileUp, ListTree, MousePointer2, Trash2, ZoomIn } from 'lucide-react';
import { DEFAULT_SCREEN, filmLook, filmSettings, frameFor, toSeconds, type FilmProject, type ScreenFrame } from '@genvr/film';
import type { StudioFilming } from '../../../lib/use-studio-filming';

const button = 'inline-flex items-center justify-center gap-1.5 rounded-md border border-ink/10 bg-paper px-2.5 py-1.5 text-xs font-semibold hover:bg-ink/10 disabled:opacity-35';
const primary = 'inline-flex items-center justify-center gap-1.5 rounded-md bg-ink px-3 py-1.5 text-xs font-bold text-paper hover:opacity-90 disabled:opacity-35';
const chip = (on: boolean) => `rounded-full border px-2 py-0.5 text-[11px] font-semibold ${on ? 'border-ink bg-ink text-paper' : 'border-ink/15 hover:bg-ink/10'}`;
const heading = 'flex items-center gap-1.5 px-1 pb-1 text-[11px] font-bold tracking-wide text-ink/60 uppercase';
const DEPTHS = [1.25, 1.5, 1.8] as const;
const FRAMES: { id: ScreenFrame; label: string }[] = [
  { id: 'auto', label: 'From the recording' }, { id: 'none', label: 'None' }, { id: 'laptop', label: 'Laptop' }, { id: 'phone', label: 'Phone' }, { id: 'browser', label: 'Browser' },
];

/** A Screen film (FL7): its look is in the Screen group, or it holds a screen recording. */
export const isScreenFilm = (project: FilmProject) => filmLook(filmSettings(project).look)?.group === 'screen' || project.media.some((m) => m.screen);

const time = (ticks: number) => { const s = toSeconds(ticks); return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`; };

/**
 * Screen films (boards FL7, FL7b, FL7c): add a recording from Girru, zoom from clicks, the pointer look and the device
 * frame. Every control runs a film command an agent can run through MCP too (screen.*).
 */
export function ScreenPanel({ filming }: { filming: StudioFilming }) {
  const studio = filming.studio, project = studio.project, off = studio.rendering || filming.busy;
  const files = useRef<HTMLInputElement>(null);
  const screen = { ...DEFAULT_SCREEN, ...project.screen, pointer: { ...DEFAULT_SCREEN.pointer, ...project.screen?.pointer } };
  const recordings = project.media.filter((m) => m.screen);
  const onTimeline = new Set(project.tracks.flatMap((t) => t.kind === 'picture' ? t.clips.flatMap((c) => c.type === 'media' ? [c.media] : []) : []));
  const clicks = recordings.filter((m) => onTimeline.has(m.id)).reduce((n, m) => n + m.screen!.pointer.filter((e) => e.kind === 'down').length, 0);
  const device = recordings[0]?.screen?.device;
  const add = (list: FileList | null) => {
    if (!list?.length) return;
    void studio.addScreenRecording([...list]).catch((e: unknown) => studio.setMessage(e instanceof Error ? e.message : 'Could not add the recording.'));
  };
  const zoomHere = () => {
    const at = studio.playhead, end = Math.min(studio.length, at + 2);
    if (end - at < 0.5) { studio.setMessage('Move the playhead inside the film first.'); return; }
    studio.run('screen.zoom.add', { start: at, end });
  };

  return <section aria-label="Screen film" data-film-id="film.screen" className="space-y-4 px-3 pb-4 text-ink">
    <div className="space-y-2">
      <h3 className={heading}><FileUp className="size-3.5" />Recordings</h3>
      {recordings.length ? <ul className="space-y-1 text-xs">{recordings.map((m) => <li key={m.id} className="flex items-center gap-2 rounded-md border border-ink/10 px-2 py-1.5">
        <span className="min-w-0 flex-1 truncate font-semibold" title={m.name}>{m.name}</span>
        <span className="text-ink/55">{toSeconds(m.duration).toFixed(0)} s · {m.screen!.pointer.filter((e) => e.kind === 'down').length} clicks · {m.screen!.steps.length} steps</span>
        {m.screen!.steps.length ? <button type="button" className={button} disabled={off} data-film-id={`film.screen.steps.${m.id}`} title="Cut into scenes at each page change, plan each step and write a first English caption"
          onClick={() => studio.run('screen.steps.apply', { media: m.id })}><ListTree className="size-3.5" />Scenes</button> : null}
      </li>)}</ul>
        : <p className="text-xs leading-relaxed text-ink/60">Record a page in Girru (Capture › Record this tab) and add the video with its <code>.pointer.json</code> and <code>.steps.json</code> files. Zoom and a clear pointer are made from the clicks; scenes and captions from the steps.</p>}
      <button type="button" className={primary} disabled={off} data-film-id="film.screen.add" onClick={() => files.current?.click()}><FileUp className="size-3.5" />Add a recording</button>
      <input ref={files} type="file" multiple accept="video/*,.json,application/json" className="hidden" aria-label="Recording video and its pointer and steps files"
        onChange={(e) => { const list = e.target.files; add(list); e.target.value = ''; }} />
    </div>

    <div className="space-y-2" data-film-id="film.screen.zoom">
      <h3 className={heading}><ZoomIn className="size-3.5" />Zoom</h3>
      <div className="flex flex-wrap gap-1">
        <button type="button" className={button} disabled={off || !clicks} data-film-id="film.screen.zoom.auto" title="First 2.5 s and last second stay wide; clicks under 3 s apart share one zoom"
          onClick={() => studio.run('screen.zoom.auto', {})}><ZoomIn className="size-3.5" />Make zooms from clicks</button>
        <button type="button" className={button} disabled={off || !project.media.length} data-film-id="film.screen.zoom.add" onClick={zoomHere}><Crosshair className="size-3.5" />Zoom here</button>
      </div>
      {screen.zooms.length ? <ul className="space-y-1">{screen.zooms.map((z) => <li key={z.id} className="flex items-center gap-1.5 rounded-md border border-ink/10 px-2 py-1 text-xs">
        <button type="button" className="font-mono text-[11px] hover:underline" title="Go to this zoom" onClick={() => studio.setPlayhead(toSeconds(z.start) + 0.5)}>{time(z.start)}–{time(z.end)}</button>
        <span className="text-[10px] text-ink/45">{z.auto ? 'from clicks' : 'by hand'}</span><span className="flex-1" />
        {DEPTHS.map((d) => <button key={d} type="button" className={chip(Math.abs(z.depth - d) < 0.01)} disabled={off} aria-pressed={Math.abs(z.depth - d) < 0.01}
          data-film-id={`film.screen.zoom.${z.id}.depth`} onClick={() => studio.run('screen.zoom.set', { zoom: z.id, depth: d })}>{d}×</button>)}
        <button type="button" className="rounded p-1 hover:bg-ink/10" disabled={off} title="Remove zoom (Undo brings it back)" aria-label={`Remove zoom at ${time(z.start)}`}
          data-film-id={`film.screen.zoom.${z.id}.remove`} onClick={() => studio.run('screen.zoom.remove', { zoom: z.id })}><Trash2 className="size-3.5" /></button>
      </li>)}</ul> : <p className="text-xs text-ink/55">No zooms yet.</p>}
    </div>

    <div className="space-y-2" data-film-id="film.screen.pointer">
      <h3 className={heading}><MousePointer2 className="size-3.5" />Pointer</h3>
      <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Pointer">
        {([['shown', 'Shown'], ['hidden', 'Hidden']] as const).map(([id, label]) =>
          <button key={id} type="button" role="radio" aria-checked={screen.pointer.look === id} className={chip(screen.pointer.look === id)} disabled={off}
            data-film-id={`film.screen.pointer.${id}`} onClick={() => studio.run('screen.pointer.set', { look: id })}>{label}</button>)}
      </div>
      <label className="block text-xs text-ink/60">Size {screen.pointer.size.toFixed(1)}×
        <input type="range" min={0.5} max={3} step={0.1} defaultValue={screen.pointer.size} key={`s${screen.pointer.size}`} disabled={off} className="w-full"
          data-film-id="film.screen.pointer.size" onPointerUp={(e) => studio.run('screen.pointer.set', { size: Number(e.currentTarget.value) })}
          onKeyUp={(e) => studio.run('screen.pointer.set', { size: Number(e.currentTarget.value) })} /></label>
      <label className="flex items-center gap-2 text-xs text-ink/60"><input type="checkbox" disabled={off} checked={screen.pointer.smooth} data-film-id="film.screen.pointer.smooth"
        onChange={(e) => studio.run('screen.pointer.set', { smooth: e.target.checked })} />Smooth movement</label>
      <label className="flex items-center gap-2 text-xs text-ink/60"><input type="checkbox" disabled={off} checked={screen.pointer.ring} data-film-id="film.screen.pointer.ring"
        onChange={(e) => studio.run('screen.pointer.set', { ring: e.target.checked })} />Ring on each click</label>
    </div>

    <label className="block space-y-1 text-xs" data-film-id="film.screen.frame">
      <span className={heading}>Device frame</span>
      <select className="w-full rounded-md border border-ink/10 bg-paper px-2 py-1.5 text-xs" disabled={off} value={screen.frame}
        onChange={(e) => studio.run('screen.frame.set', { frame: e.target.value as ScreenFrame })}>
        {FRAMES.map((f) => <option key={f.id} value={f.id}>{f.id === 'auto' && device ? `From the recording (${frameFor('auto', device)})` : f.label}</option>)}
      </select>
    </label>
  </section>;
}
