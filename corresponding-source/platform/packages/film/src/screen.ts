import { z } from 'zod';
import { fromSeconds, toSeconds, type Tick } from './time.js';

/**
 * Screen films (boards FL7, FL7b, FL7c): a page recorded in Girru's browser or its Chrome extension arrives as a
 * video plus two files saved beside it on the person's computer. The pointer file holds where the pointer went and
 * what it pressed; the steps file holds what happened, read from the page (never typed text, nothing from password
 * fields). Both stay local; GenVR keeps a thinned copy inside the film so zoom, pointer and scenes can be made again.
 */

const unit = z.number().finite().min(0).max(1);
const ms = z.number().int().min(0).max(24 * 3600 * 1000);
const label = z.string().max(120);

export const ScreenDevice = z.object({
  kind: z.enum(['phone', 'foldable', 'tablet', 'laptop', 'desktop', 'tv', 'custom']),
  w: z.number().int().min(1).max(10000), h: z.number().int().min(1).max(10000),
  orientation: z.enum(['portrait', 'landscape']),
}).strict();
export type ScreenDevice = z.infer<typeof ScreenDevice>;

/** The agent that drove a recording (kept as data; the video never shows its name). */
export const ScreenAgent = z.object({ id: label, name: label, engine: label }).strict();
export type ScreenAgent = z.infer<typeof ScreenAgent>;

/** Keys a pointer file may name: never a printable character, so what was typed can't be rebuilt from it. */
const NAMED_KEYS = new Set(['Enter', 'Tab', 'Escape', 'Backspace', 'Delete', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Home', 'End', 'PageUp', 'PageDown', ...Array.from({ length: 12 }, (_, i) => `F${i + 1}`)]);
/** A named key ("Enter"), or a shortcut with Ctrl, Alt or Meta ("Meta+S", "Ctrl+Shift+Z"); Shift alone with a character is typing. */
export function isAllowedKey(key: string): boolean {
  const parts = key.split('+');
  const last = parts.pop()!, mods = parts;
  if (!mods.length) return NAMED_KEYS.has(last);
  if (mods.some((m) => !['Ctrl', 'Alt', 'Meta', 'Shift'].includes(m)) || new Set(mods).size !== mods.length) return false;
  if (!mods.some((m) => m !== 'Shift')) return NAMED_KEYS.has(last);
  return NAMED_KEYS.has(last) || /^[A-Z0-9]$/.test(last);
}
const KeyName = z.string().max(24).refine(isAllowedKey, 'Only key names or shortcuts with Ctrl, Alt or Meta, never typed characters.');

/** A page address as the steps file must give it: http, https or file, without its query or hash. */
export function isCleanUrl(url: string): boolean {
  if (url.includes('?') || url.includes('#')) return false;
  try { return ['http:', 'https:', 'file:'].includes(new URL(url).protocol); } catch { return false; }
}

/** One pointer event; `at` is milliseconds from the start of the video, x and y are fractions of the page view. */
export const PointerEvent = z.object({
  at: ms, x: unit, y: unit, kind: z.enum(['move', 'down', 'up', 'scroll', 'key']),
  button: z.number().int().min(0).max(4).optional(),
  /** A key name (Enter, Tab) or a shortcut (Meta+S), never typed text. */
  key: KeyName.optional(),
  agent: ScreenAgent.optional(),
}).strict();
export type PointerEvent = z.infer<typeof PointerEvent>;

/** The pointer file Girru writes next to the video (`<name>.pointer.json`). */
export const PointerFile = z.object({
  v: z.literal(1), device: ScreenDevice, startedAt: z.string().max(40),
  events: z.array(PointerEvent).max(500_000),
}).strict();
export type PointerFile = z.infer<typeof PointerFile>;

/** One step of a recording, read from the page. A `type` step names the field only, never what was typed. */
export const ScreenStep = z.object({
  from: ms, to: ms, kind: z.enum(['page', 'click', 'type', 'pause', 'note']),
  target: z.object({ role: z.string().max(40), name: label }).strict().optional(),
  /** The page address without its query or hash, and its title. */
  page: z.object({ url: z.string().max(500).refine(isCleanUrl, 'Page addresses are http, https or file, without query or hash.'), title: label }).strict().optional(),
  headings: z.array(label).max(10).optional(),
  note: z.object({ text: z.string().max(300), agent: ScreenAgent.optional() }).strict().optional(),
}).strict();
export type ScreenStep = z.infer<typeof ScreenStep>;

/** The steps file Girru writes next to the video (`<name>.steps.json`). */
export const StepsFile = z.object({ v: z.literal(1), startedAt: z.string().max(40), steps: z.array(ScreenStep).max(2000) }).strict();
export type StepsFile = z.infer<typeof StepsFile>;

export const SCREEN_LIMITS = { events: 20_000, steps: 500, zooms: 200, moveHz: 30 } as const;

/** What a screen recording keeps inside the film: its device, its thinned pointer track and its steps. */
export const MediaScreen = z.object({
  device: ScreenDevice,
  pointer: z.array(PointerEvent).max(SCREEN_LIMITS.events),
  steps: z.array(ScreenStep).max(SCREEN_LIMITS.steps),
}).strict();
export type MediaScreen = z.infer<typeof MediaScreen>;

const tick = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
/** A zoom on the film's clock: fully in between `start` and `end` (ramps sit inside), centred on x/y of the picture. */
export const ScreenZoom = z.object({
  id: z.string().min(1).max(120), start: tick, end: tick,
  depth: z.number().finite().min(1).max(3), x: unit, y: unit,
  /** Made from clicks; "Make zooms from clicks" replaces these and keeps the ones a person or agent added. */
  auto: z.boolean(),
}).strict();
export type ScreenZoom = z.infer<typeof ScreenZoom>;

export const ScreenPointer = z.object({
  /** The pointer is shown as a plain arrow, or hidden. The video never names the agent that drove it (Mohamed, 2026-12-18). */
  look: z.enum(['shown', 'hidden']),
  size: z.number().finite().min(0.5).max(3), smooth: z.boolean(), ring: z.boolean(),
}).strict();
export type ScreenPointer = z.infer<typeof ScreenPointer>;

export const ScreenFrame = z.enum(['auto', 'none', 'laptop', 'phone', 'browser']);
export type ScreenFrame = z.infer<typeof ScreenFrame>;

export const FilmScreen = z.object({ zooms: z.array(ScreenZoom).max(SCREEN_LIMITS.zooms), pointer: ScreenPointer, frame: ScreenFrame }).strict();
export type FilmScreen = z.infer<typeof FilmScreen>;
export const DEFAULT_SCREEN: FilmScreen = { zooms: [], pointer: { look: 'shown', size: 1.5, smooth: true, ring: true }, frame: 'auto' };

/** Keeps every press, scroll and key, and at most `hz` moves a second, so a long recording fits in the film. */
export function thinPointer(events: readonly PointerEvent[], hz: number = SCREEN_LIMITS.moveHz): PointerEvent[] {
  const gap = 1000 / hz, out: PointerEvent[] = [];
  let lastMove = -Infinity;
  for (const event of [...events].sort((a, b) => a.at - b.at)) {
    if (event.kind === 'move') { if (event.at - lastMove < gap) continue; lastMove = event.at; }
    out.push(event);
  }
  if (out.length > SCREEN_LIMITS.events) throw new Error(`The pointer file has ${out.length} events after thinning; at most ${SCREEN_LIMITS.events} fit in a film.`);
  return out;
}

/** The parts of a screen recording a film keeps, from Girru's two files (either may be missing). */
/**
 * What a recording keeps in the film. `fallback` is the video's own size; a pointer file made on a screen of another
 * shape belongs to another video and is refused. Events and steps after the end of the video (`seconds`) are dropped,
 * and a step running past the end is cut there.
 */
export function mediaScreen(pointer: PointerFile | undefined, steps: StepsFile | undefined, fallback: ScreenDevice, seconds = Infinity): MediaScreen {
  if (steps && steps.steps.length > SCREEN_LIMITS.steps) throw new Error(`The steps file has ${steps.steps.length} steps; at most ${SCREEN_LIMITS.steps} fit in a film.`);
  if (pointer) {
    const a = pointer.device.w / pointer.device.h, b = fallback.w / fallback.h;
    if (Math.abs(a - b) / b > 0.05) throw new Error(`The pointer file was recorded on a ${pointer.device.w}×${pointer.device.h} screen, not this ${fallback.w}×${fallback.h} video. Choose the files that belong together.`);
  }
  const end = Math.floor(seconds * 1000);
  return {
    device: pointer?.device ?? fallback,
    pointer: pointer ? thinPointer(pointer.events.filter((e) => e.at <= end)) : [],
    steps: steps ? [...steps.steps].filter((s) => s.from < end).map((s) => (s.to > end ? { ...s, to: end } : s)).sort((a, b) => a.from - b.from) : [],
  };
}

/** Zoom rules (FL7b): wide at the start and end, nearby clicks share one zoom, fully in before the click. */
export const ZOOM_RULES = { wideStart: 2.5, wideEnd: 1, join: 3, lead: 0.5, hold: 1.5, ramp: 0.4, depth: 1.5 } as const;

export interface FilmClick { at: number; x: number; y: number }

/**
 * Zooms made from clicks (seconds on the film's clock). Clicks in the first 2.5 s or the last second make none;
 * clicks less than 3 s apart share one zoom centred between them; each zoom is fully in 0.5 s before its first click
 * and holds 1.5 s after its last. Zooms never overlap and stay inside the film.
 */
export function planZooms(clicks: readonly FilmClick[], length: number, depth: number = ZOOM_RULES.depth): Array<{ start: number; end: number; x: number; y: number; depth: number }> {
  const r = ZOOM_RULES;
  const usable = [...clicks].filter((c) => c.at >= r.wideStart && c.at <= length - r.wideEnd).sort((a, b) => a.at - b.at);
  const groups: FilmClick[][] = [];
  for (const click of usable) {
    const last = groups[groups.length - 1];
    if (last && click.at - last[last.length - 1]!.at < r.join) last.push(click); else groups.push([click]);
  }
  const out: Array<{ start: number; end: number; x: number; y: number; depth: number }> = [];
  for (const group of groups) {
    const first = group[0]!.at, last = group[group.length - 1]!.at;
    let start = Math.max(r.wideStart - r.ramp, first - r.lead - r.ramp);
    const end = Math.min(length - r.wideEnd + r.ramp, last + r.hold + r.ramp);
    const prev = out[out.length - 1];
    if (prev && start < prev.end) start = prev.end;
    if (end - start < r.ramp * 2 + 0.2) continue;
    const x = group.reduce((n, c) => n + c.x, 0) / group.length, y = group.reduce((n, c) => n + c.y, 0) / group.length;
    out.push({ start, end, x, y, depth });
  }
  return out;
}

interface ScreenClipView { start: Tick; duration: Tick; in: Tick; media: { screen?: MediaScreen | undefined } }

/** Presses of the left button in recordings on the timeline, moved onto the film's clock (seconds). */
export function filmClicks(clips: readonly ScreenClipView[]): FilmClick[] {
  const out: FilmClick[] = [];
  for (const clip of clips) {
    const screen = clip.media.screen; if (!screen) continue;
    const from = toSeconds(clip.in) * 1000, to = toSeconds(clip.in + clip.duration) * 1000;
    for (const e of screen.pointer) if (e.kind === 'down' && (e.button ?? 0) === 0 && e.at >= from && e.at < to)
      out.push({ at: toSeconds(clip.start) + (e.at - from) / 1000, x: e.x, y: e.y });
  }
  return out.sort((a, b) => a.at - b.at);
}

const smoothstep = (t: number) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c); };

/** How close the picture is at a moment, and where it looks: 1 = the whole page. */
export function zoomAt(zooms: readonly ScreenZoom[], seconds: number): { scale: number; x: number; y: number } {
  for (const zoom of zooms) {
    const start = toSeconds(zoom.start), end = toSeconds(zoom.end);
    if (seconds < start || seconds >= end) continue;
    const ramp = Math.min(ZOOM_RULES.ramp, (end - start) / 2);
    const k = Math.min(smoothstep((seconds - start) / ramp), smoothstep((end - seconds) / ramp));
    return { scale: 1 + (zoom.depth - 1) * k, x: 0.5 + (zoom.x - 0.5) * k, y: 0.5 + (zoom.y - 0.5) * k };
  }
  return { scale: 1, x: 0.5, y: 0.5 };
}

/** Where the pointer is at `ms` of a recording; smooth averages the last 80 ms (about 40 ms behind the hand) so a shaky hand looks calm. */
export function pointerAt(events: readonly PointerEvent[], at: number, smooth: boolean): { x: number; y: number; pressedAgo: number | null; agent?: ScreenAgent } | null {
  if (!events.length || at < events[0]!.at) return null;
  let i = 0, lo = 0, hi = events.length - 1;
  while (lo <= hi) { const mid = (lo + hi) >> 1; if (events[mid]!.at <= at) { i = mid; lo = mid + 1; } else hi = mid - 1; }
  const here = events[i]!, next = events[i + 1];
  const blend = (a: PointerEvent, b: PointerEvent | undefined, t: number) => b && b.at > a.at ? Math.min(1, (t - a.at) / (b.at - a.at)) : 0;
  const position = (t: number) => {
    let j = i; while (j > 0 && events[j]!.at > t) j--;
    const a = events[j]!, b = events[j + 1], k = blend(a, b, t);
    return { x: a.x + ((b?.x ?? a.x) - a.x) * k, y: a.y + ((b?.y ?? a.y) - a.y) * k };
  };
  let point = { x: here.x + ((next?.x ?? here.x) - here.x) * blend(here, next, at), y: here.y + ((next?.y ?? here.y) - here.y) * blend(here, next, at) };
  if (smooth) {
    const samples = [0, 20, 40, 60, 80].map((d) => position(Math.max(events[0]!.at, at - d)));
    point = { x: samples.reduce((n, p) => n + p.x, 0) / samples.length, y: samples.reduce((n, p) => n + p.y, 0) / samples.length };
  }
  let pressedAgo: number | null = null, agent: ScreenAgent | undefined;
  for (let j = i; j >= 0 && at - events[j]!.at <= 2000; j--) {
    const e = events[j]!;
    if (!agent && e.agent) agent = e.agent;
    if (pressedAgo === null && e.kind === 'down') pressedAgo = (at - e.at) / 1000;
  }
  if (!agent) for (let j = i; j >= 0; j--) if (events[j]!.agent) { agent = events[j]!.agent; break; }
  return { ...point, pressedAgo, ...(agent ? { agent } : {}) };
}

/** The frame drawn around a recording: from the film's setting, or from the device the page was recorded on. */
export function frameFor(setting: ScreenFrame, device: ScreenDevice | undefined): Exclude<ScreenFrame, 'auto'> {
  if (setting !== 'auto') return setting;
  if (!device) return 'none';
  return device.kind === 'phone' || device.kind === 'foldable' || (device.kind === 'tablet' && device.orientation === 'portrait') ? 'phone' : 'laptop';
}

export interface StepShot { name: string; action: string; seconds: number; caption: string; from: number; to: number }
export interface StepScene { name: string; from: number; to: number; shots: StepShot[] }

const trim = (text: string, max: number) => text.length > max ? `${text.slice(0, max - 1)}…` : text;
/** A first English caption for one step; agents and people rewrite it, and it is translated like any caption. */
export function stepCaption(step: ScreenStep): string {
  const name = step.target?.name?.trim();
  switch (step.kind) {
    case 'page': return trim(`Open ${step.page?.title?.trim() || 'the page'}`, 120);
    case 'click': return trim(name ? `Click ${name}` : 'Click here', 120);
    case 'type': return trim(name ? `Fill in ${name}` : 'Fill in the field', 120);
    case 'note': return trim(step.note?.text?.trim() || '', 120);
    default: return '';
  }
}

/**
 * Cuts a recording into scenes at each page change, with one planned shot per step (pauses join the step before
 * them). Times are seconds of the recording. A recording without steps gives one scene with one shot.
 */
export function stepsToScenes(screen: MediaScreen, seconds: number): StepScene[] {
  const steps = screen.steps.filter((s) => s.from / 1000 < seconds);
  if (!steps.length) return [{ name: 'Recording', from: 0, to: seconds, shots: [{ name: 'Recording', action: '', seconds, caption: '', from: 0, to: seconds }] }];
  const scenes: StepScene[] = [];
  const startScene = (name: string, from: number) => { scenes.push({ name: trim(name, 60), from, to: from, shots: [] }); return scenes[scenes.length - 1]!; };
  let scene: StepScene | undefined;
  steps.forEach((step, index) => {
    const from = step.from / 1000, to = Math.min(seconds, Math.max(from + 0.5, (steps[index + 1]?.from ?? step.to) / 1000));
    if (step.kind === 'page' || !scene) scene = startScene(step.page?.title || step.target?.name || `Part ${scenes.length + 1}`, from);
    if (step.kind === 'pause' && scene.shots.length) { const last = scene.shots[scene.shots.length - 1]!; last.to = to; last.seconds = last.to - last.from; scene.to = to; return; }
    const caption = stepCaption(step);
    const name = trim(step.kind === 'page' ? (step.page?.title || 'Page') : step.kind === 'note' ? 'Note' : step.target?.name || step.kind, 60);
    const action = trim([caption, step.headings?.length ? `On screen: ${step.headings.slice(0, 3).join(' · ')}` : '', step.kind === 'type' ? '(what was typed is not saved)' : '']
      .filter(Boolean).join('. '), 600);
    scene.shots.push({ name: name || 'Step', action, seconds: Math.max(0.5, to - from), caption, from, to });
    scene.to = to;
  });
  // The last scene runs to the end of the recording.
  const last = scenes[scenes.length - 1]!; last.to = seconds;
  const lastShot = last.shots[last.shots.length - 1]; if (lastShot) { lastShot.to = seconds; lastShot.seconds = Math.max(0.5, seconds - lastShot.from); }
  return scenes.filter((s) => s.shots.length);
}

/** Ticks for zooms made in seconds. */
export const zoomTicks = (z: { start: number; end: number }) => ({ start: fromSeconds(z.start), end: fromSeconds(z.end) });
