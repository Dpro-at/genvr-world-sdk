'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CircleSlash, Crop, GalleryVerticalEnd, Gauge, Proportions, RotateCcw, Star, Timer, type LucideIcon } from 'lucide-react';
import { VIDEO_SHAPES, filmSettings, framingOf, outputSizes, qualityOf, shapeOf, storyParts, toSeconds, type VideoQuality, type VideoShape } from '@genvr/film';
import type { StudioFilming } from '../../../lib/use-studio-filming';
import { drawAt } from '../../../lib/video-studio/render';
import { DragNumber } from './drag-number';

const button = 'inline-flex items-center justify-center gap-1.5 rounded-md border border-ink/10 bg-paper px-2.5 py-1.5 text-xs font-semibold hover:bg-ink/10 disabled:opacity-35';
const label = 'flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-ink/50';
const QUALITIES: ReadonlyArray<readonly [VideoQuality, string]> = [['hd', 'HD'], ['fullhd', 'Full HD'], ['4k', '4K']];
export const shapeName = (shape: VideoShape | null) => { const s = VIDEO_SHAPES.find((x) => x.id === shape); return s ? `${s.name} ${s.ratio}` : 'Own size'; };
/** The outline of a shape, drawn inside a 40 x 30 box. */
export function ShapeIcon({ width, height, small }: { width: number; height: number; small?: boolean }) {
  const k = small ? 1 : Math.min(40 / width, 30 / height);
  return <span aria-hidden className="inline-block rounded-sm border border-current" style={{ width: width * k, height: height * k }} />;
}

const Heading = ({ icon: Icon }: { icon: LucideIcon }) => <Icon aria-hidden className="size-3.5" />;
/** A small outline for a button. */
const boxOf = (shape: VideoShape) => { const [w, h] = VIDEO_SHAPES.find((s) => s.id === shape)!.ratio.split(':').map(Number) as [number, number]; const k = 14 / Math.max(w, h); return { width: w * k, height: h * k, small: true }; };

function Choice<T extends string | number>({ name, value, options, onChange, disabled }: { name: string; value: T | null; options: ReadonlyArray<readonly [T, string, ReactNode?]>; onChange: (v: T) => void; disabled: boolean }) {
  return <div role="radiogroup" aria-label={name} className="inline-flex gap-0.5 rounded-md border border-ink/10 bg-paper p-0.5">
    {options.map(([v, text, icon]) => <button key={v} type="button" role="radio" aria-checked={value === v} disabled={disabled} onClick={() => onChange(v)}
      className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-semibold disabled:opacity-35 ${value === v ? 'bg-ink text-paper' : 'hover:bg-ink/10'}`}>{icon}{text}</button>)}
  </div>;
}

/**
 * Film settings › Video (boards G6, G7 and G11): the sizes this film is made in, the framing of each size beside the
 * main one, and the parts of a film made as stories. Every change is a film command, so it can be undone and agents
 * make the same change.
 */
export function VideoSection({ filming, disabled }: { filming: StudioFilming; disabled: boolean }) {
  const studio = filming.studio, project = studio.project, sizes = outputSizes(project), settings = filmSettings(project);
  const [error, setError] = useState(''), [framed, setFramed] = useState<VideoShape | null>(null), [oneShot, setOneShot] = useState(false);
  const run = (id: string, args: unknown) => { const result = studio.run(id, args); setError(result.ok ? '' : result.reason); };
  const main = shapeOf(project.size), quality = qualityOf(project.size);
  const more = sizes.filter((s) => !s.main).map((s) => s.shape!), picked = [...(main ? [main] : []), ...more];
  const setSizes = (nextMain: VideoShape, nextMore: VideoShape[], nextQuality: VideoQuality = quality) => run('project.sizes', { main: nextMain, more: nextMore, quality: nextQuality });
  const toggle = (shape: VideoShape) => {
    if (!main) return setSizes(shape, more.filter((s) => s !== shape));
    if (!picked.includes(shape)) return setSizes(main, [...more, shape]);
    const left = picked.filter((s) => s !== shape);
    if (left.length) setSizes(left[0]!, left.slice(1));
  };

  const shape = framed && more.includes(framed) ? framed : more[0] ?? null;
  const at = studio.playhead;
  const clip = project.tracks.filter((t) => t.kind === 'picture' && !t.hidden).flatMap((t) => t.clips).find((c) => toSeconds(c.start) <= at && toSeconds(c.start + c.duration) > at);
  const forShot = oneShot && !!clip, framing = shape ? framingOf(project, shape, forShot ? clip!.id : undefined) : null;
  const frame = (patch: { zoom?: number; x?: number; y?: number; reset?: boolean }) => run('size.framing', { size: shape, ...(forShot ? { clip: clip!.id } : {}), ...patch });
  const size = sizes.find((s) => s.shape === shape), parts = storyParts(project);

  const canvas = useRef<HTMLCanvasElement>(null), drawing = useRef({ busy: false, again: false });
  useEffect(() => {
    if (!size || !studio.length || disabled) return;
    const d = drawing.current; d.again = true;
    if (d.busy) return;
    d.busy = true;
    void (async () => {
      // A change while a frame is drawn draws once more, always with the newest film.
      while (d.again && canvas.current) {
        d.again = false;
        const now = studio.snapshot();
        try { await drawAt(now.project, now.assets, canvas.current, at, new AbortController().signal); }
        catch (e) { setError(e instanceof Error ? e.message : 'The picture is not available.'); }
      }
      d.busy = false;
    })();
  }, [project, at, shape, studio.length, disabled]);

  return <div className="space-y-4">
    <div>
      <p className={`${label} mb-1.5`}><Heading icon={Proportions} />Video sizes · choose one or more</p>
      <div role="group" aria-label="Video sizes" className="grid grid-cols-5 gap-2">
        {VIDEO_SHAPES.map((s) => { const on = picked.includes(s.id), [w, h] = s.ratio.split(':').map(Number) as [number, number];
          return <button key={s.id} type="button" aria-pressed={on} disabled={disabled} title={on && picked.length === 1 ? 'A film needs at least one size' : undefined} onClick={() => toggle(s.id)}
            className={`relative flex flex-col items-center gap-1 rounded-md border p-2 text-xs disabled:opacity-35 ${on ? 'border-ink bg-ink/10' : 'border-ink/10 hover:bg-ink/5'}`}>
            {main === s.id ? <span className="absolute right-1 top-1 rounded bg-ink px-1 text-[9px] font-semibold text-paper">Main</span> : null}
            <span className="flex h-8 items-center"><ShapeIcon width={w} height={h} /></span><b>{s.name} {s.ratio}</b><span className="text-center text-[10px] text-ink/50">{s.use}</span></button>; })}
      </div>
      {!main ? <p className="mt-1.5 text-xs text-ink/60">This film has its own size now, {project.size.width}×{project.size.height}, for example from a screen recording.</p> : null}
      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs"><span className="flex items-center gap-1.5 text-ink/60"><Heading icon={Gauge} />Quality</span>
        <Choice name="Quality" value={main ? quality : null} options={QUALITIES} disabled={disabled || !main} onChange={(q) => main && setSizes(main, more, q)} />
        {more.length ? <label className="flex items-center gap-1.5 text-ink/60"><Heading icon={Star} />Main size
          <select aria-label="Main size" className="rounded-md border border-ink/10 bg-paper px-2 py-1 text-xs text-ink" value={main ?? ''} disabled={disabled}
            onChange={(e) => { const next = e.target.value as VideoShape; setSizes(next, picked.filter((s) => s !== next)); }}>
            {picked.map((s) => <option key={s} value={s}>{shapeName(s)}</option>)}</select></label> : null}
        <DragNumber label="New shot" value={settings.shotSeconds} min={1} max={30} step={1} unit="s" width="w-36" disabled={disabled} title="How long a new shot records; a shot can be up to 30 seconds." commit={(shotSeconds) => run('project.settings', { shotSeconds })} />
      </div>
    </div>

    {shape && framing && size ? <div>
      <p className={`${label} mb-1.5`}><Heading icon={Crop} />Framing · what stays in view</p>
      <div className="flex gap-3">
        <div className="flex h-44 w-44 shrink-0 items-center justify-center rounded-md bg-black">
          {studio.length ? <canvas ref={canvas} width={Math.round(size.width / 4) * 2} height={Math.round(size.height / 4) * 2} aria-label={`${shapeName(shape)} preview`} className="max-h-full max-w-full object-contain" />
            : <p className="p-3 text-center text-[11px] text-white/70">Add a shot to see it here.</p>}</div>
        <div className="min-w-0 flex-1 space-y-2">
          <Choice name="Size to frame" value={shape} disabled={disabled} options={more.map((s) => [s, shapeName(s), <ShapeIcon key={s} {...boxOf(s)} />] as const)} onChange={setFramed} />
          <div className="flex flex-wrap items-center gap-2">
            <DragNumber label="Zoom" value={framing.zoom} min={0.2} max={4} step={0.05} disabled={disabled} commit={(zoom) => frame({ zoom })} />
            <DragNumber label="Left / right" value={framing.x} min={-1} max={1} step={0.05} width="w-36" disabled={disabled} commit={(x) => frame({ x })} />
            <DragNumber label="Up / down" value={framing.y} min={-1} max={1} step={0.05} width="w-36" disabled={disabled} commit={(y) => frame({ y })} />
            <button type="button" className={button} disabled={disabled} title="Fill the frame from the middle again" onClick={() => frame({ reset: true })}><RotateCcw className="size-3.5" />Reset</button>
          </div>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={forShot} disabled={disabled || !clip} onChange={(e) => setOneShot(e.target.checked)} />Only for the shot at the playhead</label>
        </div>
      </div>
    </div> : null}

    <div>
      <p className={`${label} mb-1.5`}><Heading icon={GalleryVerticalEnd} />Stories</p>
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <Choice name="Length of each part" value={settings.stories?.seconds ?? 0} disabled={disabled} options={[[0, 'Off', <Heading key="off" icon={CircleSlash} />], ...([15, 30, 60] as const).map((s) => [s, `${s} s`, <Heading key={s} icon={Timer} />] as const)]} onChange={(s) => run('stories.set', { seconds: s || null })} />
        <span className="text-ink/60">{settings.stories ? 'The longest a part may be. The film is cut into parts by itself.' : 'One film, not cut into parts.'}</span></div>
      {parts.length ? <ol aria-label="Story parts" className="mt-2 flex flex-wrap gap-2">
        {parts.map((p, i) => <li key={p.number} className="flex items-center gap-2 rounded-md border border-ink/10 px-2 py-1 text-xs">
          <b>{p.number}</b><span className="text-ink/60">{Math.round(toSeconds(p.end - p.start) * 10) / 10} s</span>
          {i < parts.length - 1 ? <><DragNumber label="Ends at" value={toSeconds(p.end)} min={toSeconds(p.start) + 1} max={toSeconds(p.start) + settings.stories!.seconds} step={0.1} unit="s" width="w-32" disabled={disabled} commit={(v) => run('stories.cut', { part: p.number, at: v })} />
            {p.moved ? <button type="button" className={button} title="Let the program choose this cut" aria-label={`Reset the end of part ${p.number}`} disabled={disabled} onClick={() => run('stories.cut', { part: p.number, at: null })}><RotateCcw className="size-3.5" /></button> : null}</> : null}
        </li>)}</ol> : null}
    </div>
    {error ? <p role="status" className="text-xs text-ink/70">{error}</p> : null}
  </div>;
}
