import type { SolidShape } from '../generators.js';
import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three/webgpu';

/**
 * A cartoon mountain that is one real solid: every rock face, snow field, meadow, tree and stone is geometry,
 * so it looks right from every side and from above. A path climbs from the meadow to a flat top.
 *
 * How it is made: pyramids with a few flat sides are joined by taking the highest one, which gives sharp ridges
 * and valleys. Round hills lie around them and fall to the ground at the rim. A way up is searched on that
 * shape and cut into it. Only then the surface gets its triangles and every triangle one colour.
 */
export interface MountainChoices { height: number; snow: number; trees: number; path: boolean; seed: number }

/** The mountain is worked out at this height in metres and then scaled as a whole. */
const TALL = 60, WIDE = 60, DEEP = 56, PATH = 1.9;

const dice = (seed: number) => { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Soft random field, 0 to 1. */
function field(seed: number) {
  const at = (x: number, y: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  return (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; };
}

interface Peak { x: number; z: number; top: number; sides: { x: number; z: number; steep: number }[] }
interface Step { x: number; z: number; y: number }

/** Where the smaller peaks stand (share of the size) and how high they are; all around, not only in front. */
const PEAKS: readonly [number, number, number][] = [
  [0, 0, 1], [0.46, -0.06, 0.68], [0.7, 0.04, 0.4], [-0.47, -0.08, 0.63], [-0.7, 0.1, 0.35], [-0.22, 0.44, 0.52], [0.2, 0.46, 0.6], [0.0, 0.7, 0.26],
  [0.17, -0.5, 0.64], [-0.2, -0.46, 0.5], [0.0, -0.72, 0.36], [0.5, 0.42, 0.4], [0.52, -0.46, 0.42], [-0.52, -0.46, 0.4], [-0.52, 0.42, 0.36],
];

class Shape {
  readonly #peaks: Peak[];
  readonly #soft: (x: number, y: number) => number;
  readonly #turn: number;
  path: Step[] = [];
  constructor(readonly seed: number, withPath: boolean) {
    const random = dice(seed + 11);
    this.#soft = field(seed);
    this.#turn = random() * 6.28;
    this.#peaks = PEAKS.map(([x, z, top], i) => {
      const count = i === 0 ? 6 : 5, first = i === 0 ? 0.35 : random() * 6.28;
      return {
        x: (x + (i ? (random() - 0.5) * 0.07 : 0)) * WIDE * 0.9, z: (z + (i ? (random() - 0.5) * 0.07 : 0)) * DEEP * 0.9, top: top * (i ? 0.93 + random() * 0.14 : 1) * TALL,
        sides: Array.from({ length: count }, (_, k) => { const a = first + ((k + (random() - 0.5) * 0.45) / count) * 6.28; return { x: Math.cos(a), z: Math.sin(a), steep: (i === 0 ? 1.36 : 1.3) + random() * 0.4 }; }),
      };
    });
    if (withPath) this.path = this.#wayUp();
  }
  /** Distance from the middle to the edge of the ground, 1 is the edge. */
  rim(x: number, z: number): number {
    const a = Math.atan2(z / DEEP, x / WIDE), r = Math.hypot(x / WIDE, z / DEEP);
    return r / (1 + 0.045 * Math.sin(a * 3 + this.#turn) + 0.03 * Math.sin(a * 7 + this.#turn * 2) + 0.015 * Math.sin(a * 13));
  }
  noise(x: number, z: number) { return this.#soft(x, z); }
  /** Height without the path; `plain` leaves out the small ribs. */
  raw(x: number, z: number, plain = false): number { return this.#form(x, z, plain).y; }
  /** Above 0 the ground is rock, below 0 it is meadow. */
  rocky(x: number, z: number): number { return this.#form(x, z, false).gap; }
  /** The peak this place belongs to. */
  owner(x: number, z: number): Peak { return this.#form(x, z, true).owner; }
  #form(x: number, z: number, plain: boolean): { y: number; gap: number; owner: Peak } {
    let rock = -99, owner = this.#peaks[0]!;
    for (const p of this.#peaks) {
      let down = 0;
      for (const s of p.sides) down = Math.max(down, ((x - p.x) * s.x + (z - p.z) * s.z) * s.steep);
      if (p.top - down > rock) { rock = p.top - down; owner = p; }
    }
    // Small ribs break up the big flat sides; the very top stays clean.
    const rib = plain ? 1.6 : Math.abs(this.#soft(x * 0.11 + 9, z * 0.11) * 2 - 1) * 4.4;
    rock -= rib * ease(TALL, TALL * 0.8, rock) * ease(2, 12, rock);
    const edge = this.rim(x, z), hills = 1 + 9.5 * this.#soft(x * 0.05 + 3, z * 0.05 + 7) * ease(1, 0.62, edge) + 1.2 * this.#soft(x * 0.14, z * 0.14);
    const gap = rock - hills, soft = 3, h = clamp(0.5 + gap / (2 * soft)), joined = hills * (1 - h) + rock * h + soft * h * (1 - h);
    return { y: Math.max(0, joined * ease(1.01, 0.7, edge)), gap, owner };
  }
  /** Nearest place on the path: how far away and how high it is there. */
  near(x: number, z: number): { far: number; y: number; x: number; z: number } {
    let far = 1e9, y = 0, px = 0, pz = 0;
    for (let i = 1; i < this.path.length; i += 1) {
      const a = this.path[i - 1]!, b = this.path[i]!, dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)), cx = a.x + dx * t, cz = a.z + dz * t, d = Math.hypot(x - cx, z - cz);
      if (d < far) { far = d; y = a.y + (b.y - a.y) * t; px = cx; pz = cz; }
    }
    return { far, y, x: px, z: pz };
  }
  height(x: number, z: number): number {
    const raw = this.raw(x, z);
    if (!this.path.length) return raw;
    const top = this.path[this.path.length - 1]!, round = Math.hypot(x - top.x, z - top.z), n = this.near(x, z), flat = round < 2.8 ? 0 : ease(PATH + 0.3, PATH + 2.6, n.far);
    // The path itself is a band of its own; the ground lies a little lower under it.
    return (round < 2.8 ? top.y : n.y - (n.far < PATH * 0.8 ? 0.35 : 0)) * (1 - flat) + raw * flat;
  }
  /**
   * The way is found from the top down: every step turns off the steepest line just enough to lose the same height,
   * so it winds around the mountain like a real path. Of many tries the one that ends in the front meadow is kept.
   */
  #wayUp(): Step[] {
    const grade = 0.31, long = 0.8, slope = (x: number, z: number) => { const e = 1.5; return { x: (this.raw(x + e, z, true) - this.raw(x - e, z, true)) / (2 * e), z: (this.raw(x, z + e, true) - this.raw(x, z - e, true)) / (2 * e) }; };
    let best: Step[] = [], least = 1e9;
    for (let k = 0; k < 48; k += 1) {
      const hand = k % 2 ? 1 : -1, a0 = (k / 48) * 6.283, way: Step[] = [];
      let x = Math.cos(a0) * 4.2, z = Math.sin(a0) * 4.2, dx = -Math.sin(a0) * hand, dz = Math.cos(a0) * hand, wild = 0;
      for (let n = 0; n < 620 && this.rim(x, z) < 0.985; n += 1) {
        way.push({ x, z, y: this.raw(x, z, true) });
        const g = slope(x, z), steep = Math.hypot(g.x, g.z);
        let tx: number, tz: number;
        if (this.#form(x, z, true).gap < -0.5 || steep < 0.05) { const far = Math.hypot(x, z) || 1; tx = x / far; tz = z / far; } // in the meadow: straight out
        else { const down = Math.min(1, grade / steep), along = Math.sqrt(1 - down * down); tx = (-g.x * down - g.z * along * hand) / steep; tz = (-g.z * down + g.x * along * hand) / steep; }
        const keep = 0.55, mx = dx * keep + tx * (1 - keep), mz = dz * keep + tz * (1 - keep), m = Math.hypot(mx, mz) || 1; wild += Math.hypot(mx / m - dx, mz / m - dz) ** 2; dx = mx / m; dz = mz / m;
        x += dx * long; z += dz * long;
      }
      if (way.length > 600) continue;
      const end = way[way.length - 1]!, score = Math.hypot(end.x - 10, end.z - DEEP * 0.9) + wild * 12 + (way.filter((p) => p.z < 0).length / way.length) * 60; // mostly on the front, where people see it
      if (score < least) { least = score; best = way; }
    }
    const way = best.reverse();
    for (let k = 0; k < 30; k += 1) for (let n = 1; n < way.length - 1; n += 1) { const a = way[n - 1]!, p = way[n]!, b = way[n + 1]!; p.y = (a.y + p.y * 2 + b.y) / 4; if (k < 6) { p.x = (a.x + p.x * 2 + b.x) / 4; p.z = (a.z + p.z * 2 + b.z) / 4; } }
    const top = way[way.length - 1]!; for (const p of way) if (Math.hypot(p.x - top.x, p.z - top.z) < 3.4) p.y = top.y; // flat where it meets the ledge
    for (let n = way.length - 2; n >= 0; n -= 1) { const a = way[n]!, b = way[n + 1]!, d = Math.hypot(a.x - b.x, a.z - b.z); a.y = clamp(a.y, b.y - d * 0.5, b.y + d * 0.3); }
    way[0]!.y = this.raw(way[0]!.x, way[0]!.z);
    for (let n = 1; n < way.length; n += 1) { const a = way[n - 1]!, b = way[n]!; b.y = Math.min(b.y, a.y + Math.hypot(a.x - b.x, a.z - b.z) * 0.5); }
    return way.filter((_, n) => n % 2 === 0 || n === way.length - 1);
  }
}

const C = (...hex: string[]) => hex.map((h) => new Color(h));
const SNOW = C('#ffffff', '#f3f7ff'), WARM = C('#ffd9bd', '#ffc39c'), SNOW_COLD = C('#d3e4fd', '#bcd6fa'), ROCK_SUN = C('#6f9fe0', '#5c8fd8'), ROCK = C('#3f78cc', '#3468bd'), ROCK_DARK = C('#3f74c4', '#376ab8');
const LOW = C('#3c8f9f', '#2f7f93'), MEADOW = C('#a9d251', '#92c54a', '#7bb548'), WOOD = C('#4f9f45', '#5cab45'), EARTH = C('#e6c892', '#e1c088'), TRAIL_SNOW = C('#e9eff8', '#e1e9f5'), BANK = C('#b98f58');
const PINE = C('#14614f', '#1f7a50', '#3d9a4b', '#6fbb47'), TRUNK = C('#7a4a2c'), STONE = C('#b9b4c4', '#a39eb3', '#8782a0'), MOSS = C('#86bf3d');

class Skin {
  readonly #p: number[] = []; readonly #n: number[] = []; readonly #c: number[] = [];
  constructor(readonly scale: number) {}
  face(a: Vector3, b: Vector3, c: Vector3, color: Color, normals?: readonly Vector3[], colors?: readonly Color[]): void {
    const flat = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    [a, b, c].forEach((v, i) => { const n = normals?.[i] ?? flat, k = colors?.[i] ?? color; this.#p.push(v.x * this.scale, Math.max(0, v.y * this.scale), v.z * this.scale); this.#n.push(n.x, n.y, n.z); this.#c.push(k.r, k.g, k.b); });
  }
  geometry(): BufferGeometry { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(this.#p, 3)); g.setAttribute('normal', new Float32BufferAttribute(this.#n, 3)); g.setAttribute('color', new Float32BufferAttribute(this.#c, 3)); return g; }
}

/** The ground itself. Points move onto ridges and path edges, so both stay sharp with few triangles. */
function land(skin: Skin, shape: Shape, step: number, snow: number): void {
  const nx = Math.ceil((WIDE * 1.12) / step), nz = Math.ceil((DEEP * 1.12) / step), points: (Vector3 | null)[][] = [], homes: ([number, number] | null)[][] = [], random = dice(shape.seed + 5);
  for (let i = -nx; i <= nx; i += 1) {
    const row: (Vector3 | null)[] = [], home: ([number, number] | null)[] = []; points.push(row); homes.push(home);
    for (let j = -nz; j <= nz; j += 1) {
      let x = (i + (random() - 0.5) * 0.3 + (j % 2 ? 0.25 : -0.25)) * step, z = (j + (random() - 0.5) * 0.3) * step;
      const edge = shape.rim(x, z), out = (edge - 1) * WIDE;
      home.push([x, z]);
      if (out > step * 0.55) { row.push(null); continue; }
      if (out > -step * 0.45) { x /= edge; z /= edge; row.push(new Vector3(x, 0, z)); continue; }
      const n = shape.path.length ? shape.near(x, z) : null, off = n ? n.far - PATH : 99;
      if (n && step < 3 && Math.abs(off) < step * 0.42 && n.far > 0.05) { x -= ((x - n.x) / n.far) * off; z -= ((z - n.z) / n.far) * off; }
      else {
        // The sharpest place close by: a ridge or a valley line.
        const e = step * 0.5; let best = -1, bx = x, bz = z;
        for (let a = -2; a <= 2; a += 1) for (let b = -2; b <= 2; b += 1) {
          const px = x + a * step * 0.17, pz = z + b * step * 0.17, h = shape.raw(px, pz) * 2;
          const bend = Math.max(Math.abs(shape.raw(px + e, pz) + shape.raw(px - e, pz) - h), Math.abs(shape.raw(px, pz + e) + shape.raw(px, pz - e) - h)) - (Math.abs(a) + Math.abs(b)) * 0.02 * step;
          if (bend > best) { best = bend; bx = px; bz = pz; }
        }
        x = bx; z = bz;
      }
      row.push(new Vector3(x, shape.height(x, z), z));
    }
  }
  // A square that folded over itself would leave a hole: its corners go back towards where they came from.
  const turn = (a: Vector3, b: Vector3, c: Vector3) => (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z), least = step * step * 0.12;
  for (let round = 0; round < 8; round += 1) {
    let bad = 0;
    for (let i = 0; i < points.length - 1; i += 1) for (let j = 0; j < points[i]!.length - 1; j += 1) {
      const at: [number, number][] = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]], q = at.map(([m, n]) => points[m]![n]);
      if (q.some((p) => !p) || q.every((_, k) => turn(q[k]!, q[(k + 1) % 4]!, q[(k + 2) % 4]!) > least)) continue;
      bad += 1;
      for (const [m, n] of at) { const p = points[m]![n]!, h = homes[m]![n]!; if (shape.rim(p.x, p.z) > 0.985) continue; p.x += (h[0] - p.x) * 0.5; p.z += (h[1] - p.z) * 0.5; p.y = shape.height(p.x, p.z); }
    }
    if (!bad) break;
  }
  const normalAt = (p: Vector3) => { const e = 1.2; return new Vector3(shape.height(p.x - e, p.z) - shape.height(p.x + e, p.z), 2 * e, shape.height(p.x, p.z - e) - shape.height(p.x, p.z + e)).normalize(); };
  const paint = (a: Vector3, b: Vector3, c: Vector3) => {
    const m = a.clone().add(b).add(c).divideScalar(3), n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    if (n.y <= 0) { return paint(a, c, b); }
    const pick = (list: Color[], t = shape.noise(m.x * 0.3 + 40, m.z * 0.3 + m.y * 0.2)) => list[Math.min(list.length - 1, Math.floor(t * list.length))]!;
    const lit = n.x * 0.72 + n.z * 0.3 + n.y * 0.35, wave = shape.noise(m.x * 0.11, m.z * 0.11);
    // Snow lies in tongues that run downhill, so its lower edge is never a straight line.
    const own = shape.owner(m.x, m.z), round = Math.atan2(m.z - own.z, m.x - own.x), under = (own.top - m.y) / TALL, tongue = shape.noise(round * 4.4 + own.top, m.y * 0.03) * 0.86 + shape.noise(m.x * 0.25, m.z * 0.25 + 60) * 0.14;
    const line = TALL * (0.98 - snow * 0.75), cold = snow > 0 && m.y > line + (tongue - 0.5) * TALL * 0.9 + under * 14 + (lit > 0.3 ? -8 : -3) && m.y > 13;
    const end = shape.path[shape.path.length - 1];
    if (end && step < 3 && Math.hypot(m.x - end.x, m.z - end.z) < 2.7) return void skin.face(a, b, c, SNOW[0]!);
    const green = 7.5 + wave * 8;
    if (shape.rocky(m.x, m.z) < 1.2 || m.y < green && n.y > 0.74) {
      const col = (p: Vector3) => { const t = clamp(shape.noise(p.x * 0.09 + 8, p.z * 0.09) * 1.5 - 0.25) * 1.99, k = Math.floor(t); return MEADOW[k]!.clone().lerp(MEADOW[k + 1]!, t - k); };
      return void skin.face(a, b, c, MEADOW[0]!, [normalAt(a), normalAt(b), normalAt(c)], [col(a), col(b), col(c)]);
    }
    if (cold) return void skin.face(a, b, c, lit > 0.3 ? (shape.noise(round * 6 + 7, m.y * 0.06) > 0.72 ? pick(WARM) : pick(SNOW)) : pick(SNOW_COLD));
    const low = ease(green + 9, green - 1, m.y), rock = pick(lit > 0.42 ? ROCK_SUN : lit > 0.05 ? ROCK : ROCK_DARK).clone();
    skin.face(a, b, c, rock.lerp(n.y > 0.72 ? pick(WOOD) : pick(LOW), low * 0.85));
  };
  for (let i = 0; i < points.length - 1; i += 1) for (let j = 0; j < points[i]!.length - 1; j += 1) {
    const a = points[i]![j], b = points[i + 1]![j], c = points[i + 1]![j + 1], d = points[i]![j + 1], all = [a, b, c, d].filter((p): p is Vector3 => !!p);
    if (all.length === 3) paint(all[0]!, all[1]!, all[2]!);
    if (!a || !b || !c || !d) continue;
    // Of the two ways to split the square, take the one that lies closer to the real shape.
    const miss = (p: Vector3, q: Vector3) => Math.abs((p.y + q.y) / 2 - shape.height((p.x + q.x) / 2, (p.z + q.z) / 2));
    if (miss(a, c) <= miss(b, d)) { paint(a, b, c); paint(a, c, d); } else { paint(a, b, d); paint(b, c, d); }
  }
}

/** The path: an even band with a low bank on both sides, so its edges are clean lines. */
function band(skin: Skin, shape: Shape, snow: number, every: number): void {
  const way = shape.path.filter((_, i) => i % every === 0 || i === shape.path.length - 1), line = TALL * (0.98 - snow * 0.75) + 9;
  const rows = way.map((p, i) => {
    const a = way[Math.max(0, i - 1)]!, b = way[Math.min(way.length - 1, i + 1)]!, l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
    const at = (d: number, y: number) => new Vector3(p.x + nx * d, p.y + y, p.z + nz * d), wide = PATH * (0.94 + 0.12 * shape.noise(i * 0.7, 3)), other = PATH * (0.94 + 0.12 * shape.noise(i * 0.7, 9));
    return [at(-wide - 0.45, -0.75), at(-wide, 0.03), at(0, 0.1), at(other, 0.03), at(other + 0.45, -0.75)];
  });
  for (let i = 0; i < rows.length - 1; i += 1) for (let k = 0; k < 4; k += 1) {
    const a = rows[i]![k]!, b = rows[i]![k + 1]!, c = rows[i + 1]![k + 1]!, d = rows[i + 1]![k]!, white = snow > 0 && a.y > line, color = k === 0 || k === 3 ? (white ? SNOW_COLD[1]! : BANK[0]!) : white ? TRAIL_SNOW[i % 2]! : EARTH[Math.floor(i / 2) % 2]!;
    skin.face(a, b, c, color); skin.face(a, c, d, color);
  }
}

function pine(skin: Skin, at: Vector3, tall: number, random: () => number, level: number): void {
  const n = level === 0 ? 9 : level === 1 ? 6 : 5, tiers = level === 0 ? 4 : level === 1 ? 3 : 1, turn = random() * 6.28, base = at.clone(); base.y -= 0.4;
  const ring = (y: number, r: number, count: number, jag = 0, off = 0) => Array.from({ length: count }, (_, k) => { const a = turn + off + (k / count) * 6.283, s = r * (1 + (k % 2 ? -jag : jag)); return new Vector3(base.x + Math.cos(a) * s, base.y + y + (k % 2 ? jag * r * 0.35 : 0), base.z + Math.sin(a) * s); });
  if (level < 2) { const low = ring(0, tall * 0.045, 5), high = ring(tall * 0.24, tall * 0.035, 5); low.forEach((p, k) => { const q = low[(k + 1) % 5]!, r = high[k]!, s = high[(k + 1) % 5]!; skin.face(p, r, s, TRUNK[0]!); skin.face(p, s, q, TRUNK[0]!); }); }
  for (let t = 0; t < tiers; t += 1) {
    const from = tiers === 1 ? 0.08 : 0.17 + (t / tiers) * 0.62, r = tall * 0.25 * (1 - (t / tiers) * 0.72), tip = base.clone(); tip.y += tall * (t === tiers - 1 ? 1 : from + 0.36); tip.x += (random() - 0.5) * 0.1;
    const count = n * (level === 0 ? 1 : 1), low = ring(tall * from, r, count + (count % 2), level < 2 ? 0.13 : 0, t * 0.6), inner = base.clone(); inner.y += tall * (from + 0.07);
    low.forEach((p, k) => {
      const q = low[(k + 1) % low.length]!, side = Math.cos(turn + t * 0.6 + ((k + 0.5) / low.length) * 6.283), dark = PINE[Math.min(3, Math.max(0, Math.round(0.9 + side * 0.9 + t * 0.28)))]!, light = PINE[Math.min(3, Math.max(0, Math.round(1.6 + side * 0.9 + t * 0.35)))]!;
      skin.face(p, tip, q, light, undefined, [dark, light, dark]);
      if (level === 0) skin.face(p, q, inner, PINE[0]!);
    });
  }
}

function stone(skin: Skin, at: Vector3, size: number, random: () => number, level: number): void {
  const n = level ? 5 : 8, rows = level ? [[0, 1], [0.6, 0.8]] : [[0, 1], [0.42, 1.02], [0.85, 0.72]], sx = 1.1 + random() * 0.5, turn = random() * 6.28;
  const rings = rows.map(([y, r]) => Array.from({ length: n }, (_, k) => { const a = (k / n) * 6.283, s = size * r! * (0.86 + random() * 0.26), x = Math.cos(a) * s * sx, z = Math.sin(a) * s; return new Vector3(at.x + x * Math.cos(turn) - z * Math.sin(turn), at.y - size * 0.25 + y! * size, at.z + x * Math.sin(turn) + z * Math.cos(turn)); }));
  const top = new Vector3(at.x, at.y + size * 0.82, at.z), last = rings[rings.length - 1]!;
  const tone = (a: Vector3, b: Vector3, c: Vector3) => { const m = b.clone().sub(a).cross(c.clone().sub(a)).normalize(); return m.y > 0.8 && random() < 0.45 ? MOSS[0]! : STONE[m.y > 0.55 ? 0 : m.x + m.z > 0 ? 1 : 2]!; };
  for (let r = 0; r < rings.length - 1; r += 1) for (let k = 0; k < n; k += 1) { const a = rings[r]![k]!, b = rings[r]![(k + 1) % n]!, c = rings[r + 1]![(k + 1) % n]!, d = rings[r + 1]![k]!; skin.face(a, d, c, tone(a, d, c)); skin.face(a, c, b, tone(a, c, b)); }
  for (let k = 0; k < n; k += 1) { const a = last[k]!, b = last[(k + 1) % n]!; skin.face(a, top, b, tone(a, top, b)); }
}

export interface Mountain {
  levels: { geometry: BufferGeometry; material: string }[][];
  /** The middle of the path, from the meadow to the top. */
  path: Step[];
  /** What people walk on and bump into: ground and stones as triangles, tree trunks as boxes. */
  solid: SolidShape;
}

/** Corners at the same place become one, so walking does not catch on the lines between triangles. */
function weld(geometry: BufferGeometry): { positions: Float32Array; indices: Uint32Array } {
  const from = geometry.getAttribute('position'), known = new Map<string, number>(), positions: number[] = [], indices: number[] = [];
  for (let i = 0; i < from.count; i += 1) {
    const x = from.getX(i), y = from.getY(i), z = from.getZ(i), key = `${Math.round(x * 500)},${Math.round(y * 500)},${Math.round(z * 500)}`;
    let at = known.get(key); if (at === undefined) { at = positions.length / 3; known.set(key, at); positions.push(x, y, z); }
    indices.push(at);
  }
  const whole: number[] = []; for (let i = 0; i < indices.length; i += 3) { const a = indices[i]!, b = indices[i + 1]!, c = indices[i + 2]!; if (a !== b && b !== c && a !== c) whole.push(a, b, c); }
  return { positions: Float32Array.from(positions), indices: Uint32Array.from(whole) };
}

export function buildMountain(choices: MountainChoices, material: string): Mountain {
  const shape = new Shape(choices.seed, choices.path), scale = choices.height / TALL;
  // Trees stand in groups on the lower slopes, all around; stones near the foot.
  const random = dice(choices.seed + 77), trees: { at: Vector3; tall: number }[] = [], stones: { at: Vector3; size: number }[] = [];
  const free = (x: number, z: number, room: number) => shape.rim(x, z) < 0.95 && (!shape.path.length || shape.near(x, z).far > PATH + room);
  const tilt = (x: number, z: number) => Math.hypot(shape.height(x + 1, z) - shape.height(x - 1, z), shape.height(x, z + 1) - shape.height(x, z - 1)) / 2;
  for (let tries = 0; tries < 2600 && trees.length < 62 * choices.trees; tries += 1) {
    const a = random() * 6.283, r = Math.sqrt(0.3 + random() * 0.62), x = Math.cos(a) * r * WIDE, z = Math.sin(a) * r * DEEP, y = shape.height(x, z);
    if (shape.noise(x * 0.085 + 70, z * 0.085) < 0.5 || y > 17 || y < 0.5 || tilt(x, z) > 0.8 || !free(x, z, 1.6)) continue;
    const tall = (7 + random() * 7) * (1 - y / 48);
    if (trees.some((t) => Math.hypot(t.at.x - x, t.at.z - z) < (t.tall + tall) * 0.17)) continue;
    trees.push({ at: new Vector3(x, y, z), tall });
  }
  for (let tries = 0; tries < 900 && stones.length < 26; tries += 1) {
    const a = random() * 6.283, r = Math.sqrt(0.35 + random() * 0.55), x = Math.cos(a) * r * WIDE, z = Math.sin(a) * r * DEEP, y = shape.height(x, z), size = 0.7 + random() ** 3 * 2.6;
    if (y > 14 || tilt(x, z) > 0.75 || !free(x, z, size * 1.3) || stones.some((s) => Math.hypot(s.at.x - x, s.at.z - z) < s.size + size + 1) || trees.some((t) => Math.hypot(t.at.x - x, t.at.z - z) < size + 1)) continue;
    stones.push({ at: new Vector3(x, y, z), size });
  }
  const levels = [1.55, 2.9, 6].map((step, level) => {
    const skin = new Skin(scale), woods = new Skin(scale), again = dice(choices.seed + 300);
    land(skin, shape, step, choices.snow);
    if (shape.path.length) band(skin, shape, choices.snow, [1, 2, 4][level]!);
    trees.forEach((t, i) => { if (level < 2 || i % 2 === 0) pine(woods, t.at, t.tall, again, level); });
    stones.forEach((s) => { if (level < 2 && (level === 0 || s.size > 1.2)) stone(skin, s.at, s.size, again, level); });
    return [{ geometry: skin.geometry(), material }, { geometry: woods.geometry(), material }];
  });
  const boxes = trees.map(({ at, tall }) => ({ center: [at.x * scale, (at.y + tall * 0.25) * scale, at.z * scale], half: [tall * 0.04 * scale, tall * 0.25 * scale, tall * 0.04 * scale], }));
  return { levels, solid: { ...weld(levels[0]![0]!.geometry), boxes }, path: shape.path.map((p) => ({ x: p.x * scale, y: p.y * scale, z: p.z * scale })) };
}
