'use client';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { MousePointer2, ZoomIn } from 'lucide-react';
import { toSeconds, type FilmProject } from '@genvr/film';
import type { StudioFilming } from '../../../lib/use-studio-filming';
import { TL } from './timeline-parts';

/** Height of the Zoom and Pointer lanes of a Screen film (board FL7b). */
export const SCREEN_LANE = 30;

/** Pointer marks of screen recordings on the timeline, on the film's clock (seconds). */
export function pointerMarks(project: FilmProject): Array<{ at: number; kind: 'down' | 'scroll' | 'key'; media: string }> {
  const out: Array<{ at: number; kind: 'down' | 'scroll' | 'key'; media: string }> = [];
  for (const track of project.tracks) {
    if (track.kind !== 'picture' || track.hidden) continue;
    for (const clip of track.clips) {
      if (clip.type !== 'media') continue;
      const screen = project.media.find((m) => m.id === clip.media)?.screen; if (!screen) continue;
      const from = toSeconds(clip.in) * 1000, to = toSeconds(clip.in + clip.duration) * 1000;
      for (const e of screen.pointer) if (e.kind !== 'move' && e.kind !== 'up' && e.at >= from && e.at < to)
        out.push({ at: toSeconds(clip.start) + (e.at - from) / 1000, kind: e.kind, media: clip.media });
    }
  }
  return out;
}

export function ScreenLaneHeads() {
  const row = 'flex items-center gap-1.5 px-2 text-[11px] font-semibold';
  return <>
    <div className={row} style={{ height: SCREEN_LANE, color: TL.text, borderBottom: `1px solid ${TL.line}` }} data-film-id="film.timeline.zoom-lane"><ZoomIn className="size-3.5" />Zoom</div>
    <div className={row} style={{ height: SCREEN_LANE, color: TL.text, borderBottom: `1px solid ${TL.line}` }} data-film-id="film.timeline.pointer-lane"><MousePointer2 className="size-3.5" />Pointer</div>
  </>;
}

type Drag = { zoom: string; mode: 'move' | 'start' | 'end'; x: number; start: number; end: number; dx: number };

/**
 * The Zoom lane (one block per zoom: drag to move, drag an edge to change it, Delete removes it, Undo brings it back)
 * and the Pointer lane (the recorded clicks, scrolls and keys; a click on a mark moves the playhead there).
 * Every change is a screen.zoom.* command, the same an agent runs through MCP.
 */
export function ScreenLanes({ filming, zoom, width }: { filming: StudioFilming; zoom: number; width: number }) {
  const studio = filming.studio, project = studio.project, off = studio.rendering || filming.busy;
  const zooms = project.screen?.zooms ?? [];
  const [chosen, setChosen] = useState<string | null>(null);
  // The drag lives in a ref (a fast drag moves before React re-renders) and in state (to draw the block while it moves).
  const dragRef = useRef<Drag | null>(null);
  const [drag, setDragState] = useState<Drag | null>(null);
  const setDrag = (next: Drag | null) => { dragRef.current = next; setDragState(next); };
  useEffect(() => {
    if (!chosen) return;
    const key = (e: KeyboardEvent) => {
      if ((e.key !== 'Delete' && e.key !== 'Backspace') || (e.target as HTMLElement)?.closest('input,textarea,select,[contenteditable=true]')) return;
      e.preventDefault(); e.stopPropagation();
      if (zooms.some((z) => z.id === chosen)) studio.run('screen.zoom.remove', { zoom: chosen });
      setChosen(null);
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [chosen, zooms]);

  const begin = (e: ReactPointerEvent, id: string, mode: Drag['mode'], start: number, end: number) => {
    if (off) return;
    e.stopPropagation(); e.preventDefault(); setChosen(id);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ zoom: id, mode, x: e.clientX, start, end, dx: 0 });
  };
  const span = (d: Drag) => {
    const shift = d.dx / zoom, length = studio.length;
    if (d.mode === 'move') { const w = d.end - d.start, start = Math.max(0, Math.min(length - w, d.start + shift)); return { start, end: start + w }; }
    if (d.mode === 'start') return { start: Math.max(0, Math.min(d.end - 0.5, d.start + shift)), end: d.end };
    return { start: d.start, end: Math.min(length, Math.max(d.start + 0.5, d.end + shift)) };
  };
  const finish = (e: ReactPointerEvent) => {
    const d = dragRef.current; if (!d) return;
    const done = { ...d, dx: e.clientX - d.x }, next = span(done);
    if (Math.abs(done.dx) > 2) studio.run('screen.zoom.set', { zoom: d.zoom, start: next.start, end: next.end });
    setDrag(null);
  };
  const marks = pointerMarks(project);

  return <>
    <div className="relative" style={{ height: SCREEN_LANE, width, borderBottom: `1px solid ${TL.line}` }} aria-label="Zoom lane"
      onPointerDown={() => setChosen(null)}>
      {zooms.map((z) => {
        const at = drag?.zoom === z.id ? span(drag) : { start: toSeconds(z.start), end: toSeconds(z.end) };
        const on = chosen === z.id;
        return <div key={z.id} role="button" tabIndex={0} aria-pressed={on} data-film-id={`film.timeline.zoom.${z.id}`}
          title={`Zoom ${z.depth}× (${z.auto ? 'from clicks' : 'by hand'}). Drag to move, drag an edge to change, Delete removes.`}
          className="absolute top-[4px] bottom-[4px] flex items-center overflow-hidden rounded text-[10px] font-semibold"
          style={{ left: at.start * zoom, width: Math.max(6, (at.end - at.start) * zoom), background: on ? '#f472b6' : '#f9a8d4', color: '#0b0d12',
            boxShadow: on ? '0 0 0 2px #fff' : undefined, cursor: off ? 'default' : 'grab' }}
          onFocus={() => setChosen(z.id)}
          onPointerDown={(e) => begin(e, z.id, 'move', at.start, at.end)}
          onPointerMove={(e) => { const d = dragRef.current; if (d?.zoom === z.id) setDrag({ ...d, dx: e.clientX - d.x }); }}
          onPointerUp={finish} onPointerCancel={() => setDrag(null)}
          onDoubleClick={() => studio.setPlayhead(at.start + 0.5)}>
          <span className="absolute inset-y-0 left-0 w-1.5 cursor-ew-resize" onPointerDown={(e) => begin(e, z.id, 'start', at.start, at.end)} />
          <span className="pointer-events-none truncate px-2">{z.depth}×</span>
          <span className="absolute inset-y-0 right-0 w-1.5 cursor-ew-resize" onPointerDown={(e) => begin(e, z.id, 'end', at.start, at.end)} />
        </div>;
      })}
    </div>
    <div className="relative" style={{ height: SCREEN_LANE, width, borderBottom: `1px solid ${TL.line}` }} aria-label="Pointer lane">
      {marks.map((m, i) => <button key={`${m.media}-${i}`} type="button" aria-label={`${m.kind === 'down' ? 'Click' : m.kind === 'scroll' ? 'Scroll' : 'Key'} at ${m.at.toFixed(1)} s`}
        title={`${m.kind === 'down' ? 'Click' : m.kind === 'scroll' ? 'Scroll (never makes a zoom)' : 'Key'} at ${m.at.toFixed(1)} s`}
        className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{ left: m.at * zoom, width: m.kind === 'down' ? 9 : 6, height: m.kind === 'down' ? 9 : 12, borderRadius: m.kind === 'down' ? 999 : 2,
          background: m.kind === 'down' ? '#f2f3f5' : m.kind === 'scroll' ? '#7dd3fc' : '#c4b5fd' }}
        onClick={() => studio.setPlayhead(m.at)} />)}
    </div>
  </>;
}
