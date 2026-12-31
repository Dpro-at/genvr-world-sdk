import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Activity, Ban, Box, Check, ChevronDown, Flag, Frame, Image as ImageIcon, MousePointer2, Orbit, Pencil, RefreshCw, Square, User, Users, X } from 'lucide-react';
import type { StudioWallpaperBar } from '../../../apps/web/lib/studio-host';

/** How the picture moves on the desktop. */
export type WallpaperMovement = 'still' | 'turns' | 'follows';
/** Only for a still picture. `depth`: it shifts a little with the pointer. `frame`: a frame stands around it and an agent may step over it. */
export interface WallpaperExtras { depth: 'off' | 'pointer'; frame: boolean }
/** Where the desktop looks from and to, in metres; `fov` is the height of the picture in degrees. */
export interface WallpaperShot { position: [number, number, number]; target: [number, number, number]; fov: number; movement: WallpaperMovement; /** Missing when the host does not know them. */ depth?: WallpaperExtras['depth']; frame?: boolean; /** 1280 x 720 JPEG (a data address); missing when the picture could not be taken. */ picture?: string }
/** The way to a finished wallpaper. Every step can be opened at any time. */
export type WallpaperStep = 'plan' | 'build' | 'movement' | 'agents' | 'ready';
export interface WallpaperSteps { now: WallpaperStep; done: readonly WallpaperStep[] }
export interface StudioWallpaperState { /** Where the work stands; without it the Studio shows no steps. */ steps?: WallpaperSteps; /** This world runs on the desktop now. */ running: boolean; movement?: WallpaperMovement; /** What was chosen last. The Studio offers Depth and Frame only when the host sends both. */ depth?: WallpaperExtras['depth']; frame?: boolean; /** Why the host cannot use it here, shown on the button. */ unavailable?: string; /** false: an ordinary world. There is no Use it, only the Live wallpaper tab that offers to make it one. */ made?: boolean; /** With them the Live wallpaper tab can be used. */ settings?: WallpaperRoomSettings; /** The cities the host knows, and the one it takes when none is chosen. */ cities?: readonly string[]; here?: string; /** Where agents may be: the kinds of the saved places. */ places?: readonly string[] }
/** What the wallpaper shows; the host keeps it. `built` = the light the world was built with. */
export interface WallpaperRoomSettings { real: boolean; city: string | null; time: 'day' | 'sunset' | 'night' | 'built'; weather: 'clear' | 'rain' | 'snow'; agents: boolean; me: boolean }
/** `view` is the movement of the picture. */
export type WallpaperChange = Partial<WallpaperRoomSettings & WallpaperExtras & { view: WallpaperMovement }>;
/** A host that can show this world as a live wallpaper. A rejected promise shows its message; the view stays open. */
export interface StudioWallpaperOptions extends StudioWallpaperState { use(shot: WallpaperShot): Promise<void>; /** Show the saved changes with the view chosen before. */ update(): Promise<void>; stop(): Promise<void>; /** The person opened a step; the host keeps it and sends the new state. */ step?(step: WallpaperStep): Promise<void>; /** A setting was changed in the Live wallpaper tab. */ set?(change: WallpaperChange): Promise<void>; /** The person wants this ordinary world to be a live wallpaper. */ make?(): Promise<void> }

/** The one blue button of the page; the same blue on light and dark. */
const MAIN = 'bg-[#2563eb] text-white';
export const WALLPAPER_RATIO = 16 / 9;
/** The part of the 3D view the desktop shows: in the middle, so the camera of the frame is the camera of the view. */
export function wallpaperFrame(width: number, height: number) {
  const w = Math.max(160, Math.min(width - 28, (height - 136) * WALLPAPER_RATIO)), h = w / WALLPAPER_RATIO;
  return { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h };
}
/** The frame is a part of the view, so its picture angle is smaller. */
export function frameFov(fov: number, frameHeight: number, height: number) {
  return Math.atan(Math.tan(fov * Math.PI / 360) * frameHeight / height) * 360 / Math.PI;
}
/** The other way round: the angle of the whole view when the frame has to show this one. */
export const viewFov = (fov: number, frameHeight: number, height: number) => frameFov(fov, height, frameHeight);
/** Cuts the frame out of a picture of the whole view. */
export async function framePicture(source: string, width: number, height: number): Promise<string | undefined> {
  const image = new Image(); image.src = source; await image.decode();
  const frame = wallpaperFrame(width, height), scale = image.width / width, out = document.createElement('canvas');
  out.width = 1280; out.height = 720;
  out.getContext('2d')!.drawImage(image, frame.x * scale, frame.y * scale, frame.width * scale, frame.height * scale, 0, 0, 1280, 720);
  const picture = out.toDataURL('image/jpeg', 0.86);
  return picture.startsWith('data:image/jpeg') ? picture : undefined;
}

const MOVEMENTS: { id: WallpaperMovement; label: string; note: string; Icon: typeof Check }[] = [
  { id: 'still', label: 'Still', note: 'The picture stays where it is', Icon: ImageIcon },
  { id: 'turns', label: 'Turns', note: 'Looks around slowly', Icon: Orbit },
  { id: 'follows', label: 'Follows me', note: 'Walks behind your figure', Icon: User },
];

const STEPS: { id: WallpaperStep; label: string; note: string; Icon: typeof Check }[] = [
  { id: 'plan', label: 'Plan', note: 'What goes where, drawn as lines', Icon: Pencil },
  { id: 'build', label: 'Build', note: 'The lines become real things', Icon: Box },
  { id: 'movement', label: 'Movement', note: 'What moves in it', Icon: Activity },
  { id: 'agents', label: 'Agents', note: 'Where your agents may be', Icon: Users },
  { id: 'ready', label: 'Ready', note: 'Look at it once more, then Use it', Icon: Flag },
];
/** The steps under the open world. In a narrow view only the open step keeps its name. */
export function WallpaperStepRow({ steps, onStep }: { steps: WallpaperSteps; onStep?: (step: WallpaperStep) => void }) {
  return <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-2 @container">
    <ol aria-label="Steps of this wallpaper" className="pointer-events-auto flex gap-1 rounded-xl bg-[#0e1016]/95 p-1 text-xs font-bold text-white shadow-xl">
      {STEPS.map(({ id, label, note, Icon }) => {
        const now = id === steps.now, done = !now && steps.done.includes(id), Shown = done ? Check : Icon;
        return <li key={id}><button type="button" aria-current={now ? 'step' : undefined} aria-label={done ? `${label}, done` : label} title={`${label}: ${note}`} disabled={!onStep}
          onClick={event => { event.currentTarget.blur(); if (!now) onStep?.(id); }}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 ${now ? 'bg-white text-[#0b0d12]' : done ? 'hover:bg-white/10' : 'text-white/65 hover:bg-white/10'}`}>
          <Shown aria-hidden className="size-4" /><span className={now ? '' : 'hidden @min-[480px]:inline'}>{label}</span></button></li>;
      })}
    </ol>
  </div>;
}

/** Choosing what the desktop shows, over the open world. The world stays free to move in. */
export function WallpaperChooser({ painted, movement: first, extras: firstExtras, busy, onCancel, onUse }: { /** The view stands where the picture of the room was painted from. */ painted?: boolean; movement: WallpaperMovement; extras?: WallpaperExtras; busy: boolean; onCancel: () => void; onUse: (movement: WallpaperMovement, extras?: WallpaperExtras) => void }) {
  const box = useRef<HTMLDivElement>(null), [size, setSize] = useState<{ width: number; height: number } | null>(null), [movement, setMovement] = useState(first), [extras, setExtras] = useState(firstExtras);
  useEffect(() => {
    const read = () => { if (box.current) setSize({ width: box.current.clientWidth, height: box.current.clientHeight }); };
    read(); const watch = new ResizeObserver(read); watch.observe(box.current!); return () => watch.disconnect();
  }, []);
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape' && !busy) { event.stopPropagation(); onCancel(); } };
    window.addEventListener('keydown', key, true); return () => window.removeEventListener('keydown', key, true);
  });
  const frame = size && wallpaperFrame(size.width, size.height), more = movement === 'still' ? extras : undefined;
  return <div ref={box} role="group" aria-label="Choose what your desktop shows" className="pointer-events-none relative h-full min-h-0 min-w-0 overflow-hidden text-white">
    {frame ? <>
      <div aria-hidden className="absolute rounded-lg border-2 border-white" style={{ left: frame.x, top: frame.y, width: frame.width, height: frame.height, boxShadow: '0 0 0 2000px rgb(8 10 14 / .62)' }}>
        {/* The place of the frame; the real one stands in the world on the desktop. */}
        {more?.frame ? <div className="size-full rounded-md border-solid border-[#2b3558]" style={{ borderWidth: `${frame.height * .085}px ${frame.width * .055}px ${frame.height * .225}px`, borderBottomColor: '#3a4672' }} /> : null}
      </div>
      <p className="absolute inset-x-0 text-center text-sm font-bold" style={{ top: Math.max(6, frame.y - 40) }}><span className="rounded-lg bg-black/80 px-3 py-1.5">This is what your desktop shows</span></p>
      <div className="absolute inset-x-0 flex flex-col items-center gap-1.5" style={frame.y > 150 ? { top: frame.y + frame.height + 10 } : { bottom: Math.max(6, frame.y - 58) }}>
        <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#15171c] p-1.5 text-xs font-bold shadow-xl">
          <div role="radiogroup" aria-label="Movement of the picture" className="flex gap-1">
            {MOVEMENTS.map(({ id, label, note, Icon }) => <button key={id} type="button" role="radio" aria-checked={movement === id} title={note} disabled={busy} onClick={() => setMovement(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 ${movement === id ? 'bg-white/20' : 'hover:bg-white/10'}`}><Icon aria-hidden className="size-4" />{label}</button>)}
          </div>
          {more ? <div className="flex items-center gap-1 border-x border-white/15 px-1.5">
            <span className="inline-flex items-center gap-1.5 px-1 text-white/70"><Box aria-hidden className="size-4" />Depth</span>
            <div role="radiogroup" aria-label="Depth" className="flex gap-1">
              {([['off', 'Off', 'The picture stands still', Ban], ['pointer', 'Pointer', 'The room shifts with your pointer', MousePointer2]] as const).map(([id, label, note, Icon]) => <button key={id} type="button" role="radio" aria-checked={more.depth === id} title={note} disabled={busy} onClick={() => setExtras({ ...more, depth: id })}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 ${more.depth === id ? 'bg-white/20' : 'hover:bg-white/10'}`}><Icon aria-hidden className="size-4" />{label}</button>)}
            </div>
            <button type="button" role="switch" aria-checked={more.frame} title="Agents may step over it" disabled={busy} onClick={() => setExtras({ ...more, frame: !more.frame })}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 ${more.frame ? 'bg-white/20' : 'hover:bg-white/10'}`}>{more.frame ? <Check aria-hidden className="size-4" /> : <Frame aria-hidden className="size-4" />}Frame</button>
          </div> : null}
          <button type="button" disabled={busy} onClick={onCancel} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 hover:bg-white/10"><X aria-hidden className="size-4" />Cancel</button>
          <button type="button" disabled={busy} onClick={() => onUse(movement, extras)} className={`${MAIN} inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 disabled:opacity-60`}><Check aria-hidden className="size-4" />{busy ? 'Putting it on' : 'Put it on my desktop'}</button>
        </div>
        <p className="rounded bg-black/70 px-2 py-0.5 text-[11px]">{painted ? 'Seen from where your room was painted' : 'Move around as always, then choose'}</p>
      </div>
    </> : null}
  </div>;
}

/** The button in the top bar: Use it, or Running with what can be done now. */
export function WallpaperButton({ bar, className }: { bar: StudioWallpaperBar; className: string }) {
  const button = useRef<HTMLButtonElement>(null), panel = useRef<HTMLDivElement>(null), [at, setAt] = useState<{ top: number; right: number } | null>(null);
  useEffect(() => {
    if (!at) return;
    panel.current?.querySelector('button')?.focus();
    const close = () => setAt(null);
    const outside = (event: PointerEvent) => { if (!panel.current?.contains(event.target as Node) && !button.current?.contains(event.target as Node)) close(); };
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.stopPropagation(); close(); button.current?.focus(); return; }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault(); event.stopPropagation();
      const rows = [...panel.current?.querySelectorAll('button') ?? []], next = rows.indexOf(document.activeElement as HTMLButtonElement) + (event.key === 'ArrowDown' ? 1 : -1);
      rows[(next + rows.length) % rows.length]?.focus();
    };
    document.addEventListener('pointerdown', outside); window.addEventListener('keydown', key, true); window.addEventListener('resize', close);
    return () => { document.removeEventListener('pointerdown', outside); window.removeEventListener('keydown', key, true); window.removeEventListener('resize', close); };
  }, [at]);
  const open = () => { if (at) { setAt(null); return; } const r = button.current!.getBoundingClientRect(); setAt({ top: r.bottom + 6, right: Math.max(8, innerWidth - r.right) }); };
  const row = (icon: ReactNode, label: string, run: () => void) => <button type="button" role="menuitem" onClick={() => { setAt(null); run(); }} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-ink/10 focus-visible:bg-ink/10">{icon}{label}</button>;
  if (!bar.running) return <button type="button" disabled={bar.busy || bar.choosing || !!bar.unavailable} title={bar.unavailable ?? 'Show this world on your desktop'} onClick={event => { event.currentTarget.blur(); bar.choose(); }} className={`${className} ${MAIN} disabled:opacity-50`}><ImageIcon aria-hidden className="size-4" />Use it</button>;
  return <>
    <button ref={button} type="button" aria-haspopup="menu" aria-expanded={!!at} disabled={bar.busy || bar.choosing} title="This world is on your desktop" onClick={open} className={`${className} border border-ink/20 bg-surface disabled:opacity-60`}><Check aria-hidden className="size-4" />Running<ChevronDown aria-hidden className="size-3" /></button>
    {at ? createPortal(<div ref={panel} role="menu" aria-label="Live wallpaper" style={{ position: 'fixed', top: at.top, right: at.right, zIndex: 130 }} className="w-60 rounded-xl border border-ink/10 bg-surface p-1.5 text-sm text-ink shadow-xl">
      {row(<RefreshCw aria-hidden className="size-4" />, 'Show my last changes', bar.update)}
      {row(<ImageIcon aria-hidden className="size-4" />, 'Choose another view', bar.choose)}
      {row(<Square aria-hidden className="size-4" />, 'Stop', bar.stop)}
    </div>, document.body) : null}
  </>;
}
