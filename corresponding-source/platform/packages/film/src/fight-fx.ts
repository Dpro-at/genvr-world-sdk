/**
 * Drawn action effects (FILM-13): sword slash, sparks, dust and impact wave. Each one plays once over the
 * length of its layer. They are flat hand-drawn shapes computed from the settings and the progress only, so
 * every playback, frame picture and export is identical. Lengths are fractions of the frame height; x grows
 * to the right, y downward, and angles turn clockwise (0 = right, 90 = down).
 */
import { hexToRgb, type EffectValues } from './effects.js';
import { seeded } from './scene-fx.js';

export type FxPoint = [number, number];
/** A filled outline in frame heights, measured from the top left corner. `hole` is cut out of it; `erase` removes what is drawn below. */
export interface FxShape { points: FxPoint[]; hole?: FxPoint[]; color: string; alpha: number; erase?: boolean }

const TAU = Math.PI * 2;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOut = (u: number, power = 3) => 1 - (1 - clamp01(u)) ** power;
const radians = (degrees: number) => (degrees * Math.PI) / 180;
/** `color` moved toward white (amount above 0) or toward a dark blue-violet, as shadows are painted in drawn films. */
export function shade(color: string, amount: number): string {
  const to = amount > 0 ? [1, 1, 1] : [0.12, 0.1, 0.24], k = Math.min(1, Math.abs(amount));
  return '#' + hexToRgb(color).map((v, i) => Math.round((v + (to[i]! - v) * k) * 255).toString(16).padStart(2, '0')).join('');
}
/** A thin shape that starts as a point, is widest at `belly` (0..1 of its length) and ends as a point. */
function needle(from: FxPoint, to: FxPoint, width: number, belly = 0.75): FxPoint[] {
  const dx = to[0] - from[0], dy = to[1] - from[1], l = Math.hypot(dx, dy) || 1e-6, nx = (-dy / l) * width / 2, ny = (dx / l) * width / 2;
  const mx = from[0] + dx * belly, my = from[1] + dy * belly;
  return [from, [mx + nx, my + ny], to, [mx - nx, my - ny]];
}
const circle = (x: number, y: number, r: number, n = 28): FxPoint[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * r, y + Math.sin((i / n) * TAU) * r]);

const num = (p: EffectValues, key: string) => Number(p[key]);

function slash(p: EffectValues, u: number, at: FxPoint): FxShape[] {
  const angle = radians(num(p, 'angle')), length = num(p, 'length'), width = num(p, 'width'), color = String(p.color), r = seeded(num(p, 'seed'), 11);
  const ax = Math.cos(angle), ay = Math.sin(angle), bend = num(p, 'curve') * length * 0.55;
  /** The path of the blade: `s` 0 (start) .. 1 (end), moved sideways by `off`. */
  const path = (s: number, off = 0): FxPoint => {
    const along = (s - 0.5) * length, side = bend * (4 * s * (1 - s) - 0.6) + off;
    return [at[0] + ax * along + ay * side, at[1] + ay * along - ax * side];
  };
  // The blade is through in the first quarter; then its trail is eaten up from behind and thins out.
  const head = easeOut(u / 0.25, 2), tail = u < 0.12 ? 0 : easeOut((u - 0.12) / 0.88, 1.6) * 0.96, thin = 1 - clamp01((u - 0.3) / 0.7) ** 1.4;
  if (head - tail < 0.01) return [];
  /** A crescent between tail and head: sharp at the tail, widest near the head, bulging to the outside of the curve. */
  const crescent = (k: number, a = tail, b = head, off = 0): FxPoint[] => {
    const outer: FxPoint[] = [], inner: FxPoint[] = [], side = bend < 0 ? -1 : 1;
    for (let i = 0; i <= 40; i++) {
      const q = i / 40, s = a + (b - a) * q, w = width * k * thin * 1.75 * q ** 1.1 * (1 - q) ** 0.5;
      outer.push(path(s, off + side * w * 0.72)); inner.push(path(s, off - side * w * 0.28));
    }
    return [...outer, ...inner.reverse()];
  };
  const out: FxShape[] = [
    { points: crescent(1.7), color, alpha: 0.28 },
    { points: crescent(1.15), color, alpha: 0.95 },
    { points: crescent(0.92), color: shade(color, 0.6), alpha: 1 },
    { points: crescent(0.66), color: '#ffffff', alpha: 1 },
  ];
  // Thin lines beside the blade, each a little shorter and later than it.
  for (let i = 0; i < 9; i++) {
    const off = (r(i, 1) - 0.5) * width * 2.6, a = tail + (head - tail) * (0.1 + r(i, 2) * 0.45), b = a + (head - a) * (0.55 + r(i, 3) * 0.42);
    out.push({ points: crescent(0.07 + r(i, 4) * 0.07, a, b, off), color: i % 3 ? '#ffffff' : shade(color, 0.35), alpha: 0.9 });
  }
  // Slivers thrown off along the path once the blade is through.
  const fly = clamp01((u - 0.15) / 0.6);
  if (fly > 0 && fly < 1) for (let i = 0; i < 10; i++) {
    const s = 0.35 + r(i, 5) * 0.65, away = (r(i, 6) < 0.3 ? -1 : 1) * (bend < 0 ? -1 : 1) * (width * 0.5 + easeOut(fly) * length * (0.05 + r(i, 7) * 0.16));
    const c = path(s + easeOut(fly) * 0.08, away), l = length * (0.02 + r(i, 8) * 0.045) * (1 - fly);
    out.push({ points: needle([c[0] - ax * l, c[1] - ay * l], [c[0] + ax * l, c[1] + ay * l], l * 0.28, 0.6), color: i % 2 ? '#ffffff' : shade(color, 0.4), alpha: 1 });
  }
  return out;
}

function sparks(p: EffectValues, u: number, at: FxPoint): FxShape[] {
  const color = String(p.color), size = num(p, 'size'), reach = num(p, 'reach'), spread = radians(num(p, 'spread')), angle = radians(num(p, 'angle')), fall = num(p, 'gravity') * 0.5;
  const r = seeded(num(p, 'seed'), 23), out: FxShape[] = [];
  // The flash where the two things meet: a star with long and short points.
  const flash = 1 - clamp01(u / 0.22);
  if (flash > 0) {
    const star = (k: number): FxPoint[] => Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * TAU + r(1, 90) * TAU, l = reach * k * flash ** 0.6 * (i % 2 ? 0.07 : 0.16 + r(i, 91) * (i % 6 ? 0.14 : 0.36));
      return [at[0] + Math.cos(a) * l, at[1] + Math.sin(a) * l];
    });
    out.push({ points: star(1.35), color, alpha: 0.9 }, { points: star(1), color: '#ffffff', alpha: 1 });
  }
  const count = Math.round(num(p, 'count'));
  for (let i = 0; i < count; i++) {
    const life = 0.45 + r(i, 1) * 0.55, a = u / life;
    if (a >= 1) continue;
    const dir = angle + (r(i, 2) - 0.5) * spread, far = reach * (0.3 + r(i, 3) ** 1.5 * 0.9);
    const place = (t: number): FxPoint => { const d = easeOut(t, 2.6) * far; return [at[0] + Math.cos(dir) * d, at[1] + Math.sin(dir) * d + fall * reach * t * t]; };
    const w = 0.012 * size * (0.5 + r(i, 4)) * (1 - a) ** 0.45, tail = place(Math.max(0, a - 0.07 - 0.24 * (1 - a))), head = place(a + 0.015);
    const hot = a < 0.4 ? '#ffffff' : a < 0.7 ? shade(color, 0.55) : color;
    out.push({ points: needle(tail, head, w * 2.3, 0.72), color: a < 0.7 ? color : shade(color, -0.25), alpha: 0.85 }, { points: needle(tail, head, w, 0.75), color: hot, alpha: 1 });
  }
  return out;
}

function dust(p: EffectValues, u: number, at: FxPoint): FxShape[] {
  const color = String(p.color), size = num(p, 'size'), reach = num(p, 'reach'), spread = radians(num(p, 'spread')), angle = radians(num(p, 'angle'));
  const count = Math.round(num(p, 'count')), r = seeded(num(p, 'seed'), 37), puffs: { x: number; y: number; r: number; i: number; age: number }[] = [];
  for (let i = 0; i < count; i++) {
    const wait = r(i, 1) * 0.12, age = clamp01((u - wait) / (1 - wait));
    if (age <= 0 || age >= 1) continue;
    // Evenly spread over the opening angle, so the cloud has no gaps; those at the sides travel farthest.
    const k = count > 1 ? (i + 0.5 + (r(i, 2) - 0.5) * 0.8) / count - 0.5 : 0, dir = angle + k * spread, d = reach * easeOut(age, 3.4) * (0.35 + r(i, 3) * 0.65);
    const radius = 0.085 * size * (0.55 + r(i, 4) * 0.75) * (0.35 + 0.65 * easeOut(age / 0.4)) * (1 - clamp01((age - 0.5) / 0.5) ** 1.6);
    puffs.push({ x: at[0] + Math.cos(dir) * d, y: at[1] + Math.sin(dir) * d - 0.05 * size * age * age, r: radius, i, age });
  }
  /** A cloud outline: round bumps around a circle, each of its own size. */
  const cloud = (x: number, y: number, radius: number, i: number): FxPoint[] => {
    const bumps = 6 + Math.floor(r(i, 5) * 3), turn = r(i, 6) * TAU, out: FxPoint[] = [];
    for (let b = 0; b < bumps; b++) for (let k = 0; k < 8; k++) {
      const q = k / 8, h = 1 + (0.16 + r(i * 16 + b, 7) * 0.16) * Math.sin(q * Math.PI) - 0.1, a = turn + ((b + q) / bumps) * TAU;
      out.push([x + Math.cos(a) * radius * h, y + Math.sin(a) * radius * h]);
    }
    return out;
  };
  // Two flat tones and a light edge, all puffs of one tone together, so the puffs read as one cloud.
  const dark = shade(color, -0.32), light = shade(color, 0.45), out: FxShape[] = [];
  for (const q of puffs) out.push({ points: cloud(q.x, q.y, q.r, q.i), color: dark, alpha: 1 });
  for (const q of puffs) out.push({ points: cloud(q.x - q.r * 0.08, q.y - q.r * 0.16, q.r * 0.86, q.i), color, alpha: 1 });
  for (const q of puffs) out.push({ points: cloud(q.x - q.r * 0.22, q.y - q.r * 0.4, q.r * 0.46, q.i + 97), color: light, alpha: 1 });
  // It breaks up from below: one bite per puff grows until only thin bows are left, then nothing.
  for (const q of puffs) if (q.age > 0.4) {
    const g = (q.age - 0.4) / 0.6, a = Math.PI * (0.2 + r(q.i, 8) * 0.6), o = q.r * (0.95 - 0.75 * g);
    out.push({ points: cloud(q.x + Math.cos(a) * o, q.y + Math.sin(a) * o, q.r * 1.08 * g ** 0.75, q.i + 53), color: '#000000', alpha: 1, erase: true });
  }
  // Grit thrown ahead of the cloud.
  for (let i = 0; i < count; i++) {
    const a = u / (0.35 + r(i, 12) * 0.35); if (a >= 1) continue;
    const dir = angle + (r(i, 13) - 0.5) * spread, d = reach * easeOut(a, 2.4) * (0.7 + r(i, 14) * 0.8), g = 0.007 * size * (0.5 + r(i, 15)) * (1 - a * a);
    out.push({ points: circle(at[0] + Math.cos(dir) * d, at[1] + Math.sin(dir) * d + a * a * reach * 0.25, g, 6), color: i % 2 ? dark : light, alpha: 1 });
  }
  return out;
}

/** Where the ring of an impact wave is at progress `u`; the picture bends along the same ring. */
export function waveAt(p: EffectValues, u: number): { radius: number; thickness: number; strength: number } {
  return { radius: num(p, 'size') * (0.06 + 0.94 * easeOut(u, 2.4)), thickness: 0.05 + 0.1 * num(p, 'size') * clamp01(u * 2), strength: num(p, 'bend') * (1 - clamp01(u)) ** 1.2 };
}
function impactWave(p: EffectValues, u: number, at: FxPoint): FxShape[] {
  const color = String(p.color), size = num(p, 'size'), flat = num(p, 'flat'), { radius } = waveAt(p, u), fade = (1 - clamp01(u)) ** 1.15, r = seeded(num(p, 'seed'), 53);
  const N = 96, wave = [r(0, 1), r(0, 2), r(0, 3)].map((v) => v * TAU);
  /** 0..1 around the ring: thick and thin places, so it looks drawn with a brush. */
  const brush = (a: number, k: number) => 0.55 + 0.45 * Math.sin(a * 2 + wave[0]! + k) * Math.sin(a * 3 + wave[1]! + k * 2) + 0.12 * Math.sin(a * 7 + wave[2]!);
  const ring = (rad: number, thick: number, k: number): Pick<FxShape, 'points' | 'hole'> => {
    const line = (inside: boolean) => Array.from({ length: N }, (_, i): FxPoint => {
      const a = (i / N) * TAU, l = Math.max(0, inside ? rad - thick * Math.max(0.12, brush(a, k)) : rad);
      return [at[0] + Math.cos(a) * l, at[1] + Math.sin(a) * l * flat];
    });
    return { points: line(false), hole: line(true) };
  };
  const out: FxShape[] = [], thick = 0.085 * size * fade;
  if (u < 0.16) out.push({ points: ring(radius * 0.96, 1, 0).points, color: '#ffffff', alpha: 0.85 * (1 - u / 0.16) });
  out.push({ ...ring(radius * 1.03, thick * 1.7, 0), color, alpha: 0.4 * Math.sqrt(fade) }, { ...ring(radius, thick, 0), color: '#ffffff', alpha: Math.min(1, fade * 2.2) });
  if (u > 0.12) out.push({ ...ring(radius * (0.62 + 0.16 * u), thick * 0.45, 2.1), color: shade(color, 0.5), alpha: Math.min(1, fade * 1.6) });
  // Short strokes leaving the ring.
  for (let i = 0; i < 22; i++) {
    const a = ((i + r(i, 4) * 0.9) / 22) * TAU, from = radius * (1.05 + r(i, 5) * 0.1), l = size * (0.05 + r(i, 6) * 0.2) * fade;
    const pt = (d: number): FxPoint => [at[0] + Math.cos(a) * d, at[1] + Math.sin(a) * d * flat];
    out.push({ points: needle(pt(from), pt(from + l), 0.012 * size * fade * (0.6 + r(i, 7)), 0.25), color: i % 3 ? '#ffffff' : color, alpha: 0.95 });
  }
  return out;
}

export const DRAWN_EFFECTS = ['slash', 'sparks', 'dust', 'impact_wave'] as const;
export type DrawnEffect = (typeof DRAWN_EFFECTS)[number];
export const isDrawnEffect = (effect: string): effect is DrawnEffect => (DRAWN_EFFECTS as readonly string[]).includes(effect);

/** Drawings a second: smoke is drawn on twos, quick things on every film frame. */
const DRAWINGS: Record<DrawnEffect, number> = { slash: 24, sparks: 24, dust: 12, impact_wave: 24 };
/** Progress 0..1 of an effect `local` seconds after its start, held on the drawing that is showing. */
export function drawnProgress(effect: DrawnEffect, local: number, duration: number): number {
  const fps = DRAWINGS[effect];
  return clamp01((Math.floor(Math.max(0, local) * fps + 1e-6) + 0.5) / fps / Math.max(1 / fps, duration));
}
/** The shapes of one drawn effect at progress `u`, bottom first, for a frame `aspect` times as wide as it is high. */
export function drawnShapes(effect: DrawnEffect, params: EffectValues, u: number, aspect: number): FxShape[] {
  const at: FxPoint = [num(params, 'x') * aspect, num(params, 'y')], q = clamp01(u);
  if (q >= 1) return [];
  return effect === 'slash' ? slash(params, q, at) : effect === 'sparks' ? sparks(params, q, at) : effect === 'dust' ? dust(params, q, at) : impactWave(params, q, at);
}

/** The part of a 2D canvas context that is needed; this package has no browser types. */
export interface FxPen { beginPath(): void; moveTo(x: number, y: number): void; lineTo(x: number, y: number): void; closePath(): void; fill(rule: 'nonzero' | 'evenodd'): void; fillStyle: unknown; globalAlpha: number; globalCompositeOperation: string }
/** Fills the shapes with any 2D canvas; `height` is the frame height in pixels. */
export function paintShapes(ctx: FxPen, shapes: FxShape[], height: number): void {
  const line = (points: FxPoint[]) => { points.forEach(([x, y], i) => i ? ctx.lineTo(x * height, y * height) : ctx.moveTo(x * height, y * height)); ctx.closePath(); };
  for (const s of shapes) {
    ctx.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over';
    ctx.globalAlpha = clamp01(s.alpha); ctx.fillStyle = s.color;
    ctx.beginPath(); line(s.points); if (s.hole) line(s.hole);
    ctx.fill(s.hole ? 'evenodd' : 'nonzero');
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
