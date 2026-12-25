import { BufferGeometry, Color, Float32BufferAttribute, ShapeUtils, Vector2, Vector3 } from 'three/webgpu';
import type { GeneratedMesh } from '../generators.js';
import { cells, light, patch, skin, type StoneForm } from './stone.js';

/**
 * Drawing tools for small Simple things: rocks with few big planes and light edges, wood, grass, leaves and flowers.
 * Every shape is closed geometry with one colour per plane, and a thin dark outline drawn as a slightly bigger shell.
 */
export const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
export const TURN = Math.PI * 2;
const LIGHT = V(-0.5, 0.78, 0.38).normalize();
export const paint = (hex: string) => new Color(hex);
export const mix = (a: Color, b: Color, t: number) => a.clone().lerp(b, Math.min(1, Math.max(0, t)));
export type Ramp = readonly Color[];
export const ramp = (...hex: string[]): Ramp => hex.map(paint);
/** A colour of a ramp; 0 is the darkest, 1 the lightest. */
export const tone = (colors: Ramp, t: number): Color => {
  const f = Math.min(0.9999, Math.max(0, t)) * (colors.length - 1), i = Math.floor(f);
  return mix(colors[i]!, colors[i + 1]!, f - i);
};

/** Picked from the pictures: cool lilac in the shade, warm white where the sun falls. */
export const STONE = ramp('#4a486c', '#615e86', '#827da0', '#aca1b8', '#dacbd0', '#fdeedd');
export const WOOD = ramp('#52302a', '#7d3f28', '#a85a34', '#cc8147', '#eeb070');
const CUT = paint('#f6cf92'), CUT_RING = paint('#c98a4e'), INK = paint('#3a2c46'), WOOD_INK = paint('#3c1a16');
export const GRASS = ramp('#2f6a1a', '#528b1e', '#78a81a', '#a9cc1c', '#d3e636');
export const MOSS = ramp('#4f7012', '#7f9c0e', '#a9c010', '#cfdc22');

class Buffers {
  readonly p: number[] = []; readonly n: number[] = []; readonly c: number[] = [];
  geometry(): BufferGeometry {
    // Outlines and wood may dip a little below the ground; nothing goes deeper.
    for (let i = 1; i < this.p.length; i += 3) this.p[i] = Math.max(-0.005, this.p[i]!);
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new Float32BufferAttribute(this.c, 3));
    return g;
  }
}

export interface RockShape {
  /** Flat cuts: direction around (degrees, 0 is the front, 90 the right), up (degrees), distance from the middle. */
  cuts: readonly (readonly [number, number, number])[];
  /** Share of the shape that is under its middle; more gives a taller foot. */
  foot?: number;
}

export class Drawing {
  readonly #body = new Buffers();
  readonly #ink = new Buffers();
  constructor(readonly random: () => number, readonly level: number) {}

  /** The picture in the levels of an item: body and outline. */
  meshes(body: string, ink: string): GeneratedMesh[] {
    return [{ geometry: this.#body.geometry(), material: body }, ...(this.#ink.p.length ? [{ geometry: this.#ink.geometry(), material: ink }] : [])];
  }

  tri(a: Vector3, b: Vector3, c: Vector3, ca: Color, cb = ca, cc = ca, normal?: Vector3 | readonly Vector3[], out?: Vector3): void {
    const flat = b.clone().sub(a).cross(c.clone().sub(a));
    if (flat.lengthSq() < 1e-14) return;
    flat.normalize();
    if (out && flat.dot(out) < 0) flat.negate();
    const to = this.#body, each = Array.isArray(normal) ? (normal as Vector3[]) : null;
    // Every triangle is wound the way it faces, so the shadow can be drawn from the far side only.
    const face = each ? each[0]! : ((normal as Vector3 | undefined) ?? flat), order = b.clone().sub(a).cross(c.clone().sub(a)).dot(face) < 0 ? [0, 2, 1] : [0, 1, 2];
    order.forEach((i) => { const q = [a, b, c][i]!, k = [ca, cb, cc][i]!, m = each ? each[i]! : ((normal as Vector3 | undefined) ?? flat); to.p.push(q.x, q.y, q.z); to.n.push(m.x, m.y, m.z); to.c.push(k.r, k.g, k.b); });
  }
  quad(a: Vector3, b: Vector3, c: Vector3, d: Vector3, ca: Color, cc = ca, normal?: Vector3, out?: Vector3): void {
    this.tri(a, b, c, ca, ca, cc, normal, out); this.tri(a, c, d, ca, cc, cc, normal, out);
  }
  /** One outline triangle, seen from outside only from behind the shape. */
  #shell(a: Vector3, b: Vector3, c: Vector3, out: Vector3, color: Color): void {
    const flat = b.clone().sub(a).cross(c.clone().sub(a));
    if (flat.lengthSq() < 1e-14) return;
    const [x, y] = flat.dot(out) > 0 ? [c, b] : [b, c];
    for (const q of [a, x, y]) { this.#ink.p.push(q.x, q.y, q.z); this.#ink.n.push(0, 1, 0); this.#ink.c.push(color.r, color.g, color.b); }
  }

  /** A rock cut from a block by flat planes. Returns the height of its top above a place, for moss. */
  rock(at: Vector3, size: Vector3, turn: number, shape: RockShape, colors: Ramp = STONE, edge = 0.055): (x: number, z: number) => number {
    const foot = shape.foot ?? 0.55, cos = Math.cos(turn), sin = Math.sin(turn);
    const planes = shape.cuts.map(([around, up, far]) => { const a = (around * Math.PI) / 180, e = (up * Math.PI) / 180; return { n: V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), d: far }; });
    planes.push({ n: V(0, -1, 0), d: foot });
    const top = Math.max(...planes.filter((q) => q.n.y > 0.3).map((q) => q.d / q.n.y), 0.4), tall = Math.min(top, 1.05) + foot;
    const place = (q: Vector3) => { const x = q.x * size.x, z = q.z * size.z; return V(at.x + x * cos + z * sin, at.y + ((q.y + foot) / tall) * size.y, at.z - x * sin + z * cos); };
    const middle = place(V(0, (tall / 2) - foot, 0)), faces: { points: Vector3[]; n: Vector3 }[] = [];
    planes.forEach((plane, i) => {
      const u = (Math.abs(plane.n.y) > 0.9 ? V(0, 0, 1) : V(0, 1, 0)).cross(plane.n).normalize(), v = plane.n.clone().cross(u), o = plane.n.clone().multiplyScalar(plane.d);
      let poly = [[-4, -4], [4, -4], [4, 4], [-4, 4]].map(([a, b]) => o.clone().addScaledVector(u, a!).addScaledVector(v, b!));
      planes.forEach((cut, k) => {
        if (k === i || poly.length < 3) return;
        const next: Vector3[] = [];
        poly.forEach((q, j) => { const r = poly[(j + 1) % poly.length]!, a = cut.n.dot(q) - cut.d, b = cut.n.dot(r) - cut.d; if (a <= 0) next.push(q); if (a * b < 0) next.push(q.clone().lerp(r, a / (a - b))); });
        poly = next;
      });
      poly = poly.filter((q, j) => q.distanceTo(poly[(j + 1) % poly.length]!) > 0.012);
      if (poly.length < 3 || plane.n.y < -0.9) return;
      const points = poly.map(place), m = V(plane.n.x / size.x, (plane.n.y * tall) / size.y, plane.n.z / size.z), n = V(m.x * cos + m.z * sin, m.y, m.z * cos - m.x * sin).normalize();
      faces.push({ points, n });
    });
    const high = Math.max(...faces.flatMap((f) => f.points.map((q) => q.y))) - at.y || 1, reach = Math.min(size.x, size.y, size.z);
    for (const { points, n } of faces) {
      const heart = points.reduce((s, q) => s.add(q), V()).multiplyScalar(1 / points.length), lit = n.dot(LIGHT), shade = 0.2 + lit * 0.74 + (this.random() - 0.5) * 0.08;
      const color = (q: Vector3, more = 0) => tone(colors, shade + more + ((q.y - at.y) / high - 0.5) * 0.22);
      if (this.level > 0) { points.forEach((q, j) => { const r = points[(j + 1) % points.length]!; this.tri(heart, q, r, color(heart), color(q), color(r), n); }); continue; }
      const wide = Math.min(...points.map((q) => q.distanceTo(heart))), cut = Math.min(0.4, (edge * reach) / Math.max(wide, 0.001)), inner = points.map((q) => q.clone().lerp(heart, cut));
      // A chipped middle: two or three flat tones in one plane, like brush strokes.
      const off = heart.clone().lerp(inner[Math.floor(this.random() * inner.length)]!, 0.35);
      inner.forEach((q, j) => {
        const k = (j + 1) % inner.length, r = inner[k]!, stroke = [0, 0.09, -0.07, 0.03][Math.floor(this.random() * 4)]!;
        this.tri(off, q, r, color(off, stroke), color(q, stroke), color(r, stroke), n);
        const up = (points[j]!.y + points[k]!.y) / 2 - at.y, bright = up / high > 0.3 ? 0.2 + 0.14 * Math.max(0, lit) : 0.06;
        this.quad(points[j]!, points[k]!, r, q, color(points[j]!, bright), color(q, bright), n);
      });
    }
    if (this.level === 0) {
      const thick = 0.012 + reach * 0.016, push = (q: Vector3) => q.clone().add(q.clone().sub(middle).normalize().multiplyScalar(thick));
      for (const { points, n } of faces) for (let j = 1; j < points.length - 1; j += 1) this.#shell(push(points[0]!), push(points[j]!), push(points[j + 1]!), n, INK);
    }
    return (x, z) => {
      const dx = x - at.x, dz = z - at.z, a = (dx * cos - dz * sin) / size.x, b = (dx * sin + dz * cos) / size.z;
      const y = Math.min(...planes.filter((q) => q.n.y > 0.05).map((q) => (q.d - q.n.x * a - q.n.z * b) / q.n.y));
      return at.y + ((y + foot) / tall) * size.y;
    };
  }

  /** Any rock: a few random cuts around, a tilted top and shoulders between them. */
  anyRock(at: Vector3, size: Vector3, turn: number, boxy = 0): (x: number, z: number) => number {
    const r = this.random, sides = this.level > 0 ? 5 : 6, first = r() * 60, cuts: [number, number, number][] = [[r() * 360, 80 - r() * 12, 0.86 + r() * 0.1]];
    if (boxy) { for (const a of [0, 90, 180, 270]) cuts.push([a + (r() - 0.5) * 14, 2 + r() * 5, 0.92 + r() * 0.06]); for (const a of [0, 90, 180, 270]) cuts.push([a, -38, 1.0 + r() * 0.05]); for (const a of [0, 90, 180, 270]) cuts.push([a + (r() - 0.5) * 24, 45 + r() * 10, 1.06 + r() * 0.1]); for (const a of [45, 135, 225, 315]) cuts.push([a, 14, 1.12 + r() * 0.1]); }
    else for (let i = 0; i < sides; i += 1) { const a = first + ((i + (r() - 0.5) * 0.4) / sides) * 360; cuts.push([a, 2 + r() * 12, 0.86 + r() * 0.12], [a, -40, 0.86], [a + 30 + r() * 12, 42 + r() * 14, 0.88 + r() * 0.1]); }
    return this.rock(at, size, turn, { cuts, foot: boxy ? 0.75 : 0.4 });
  }

  /** A smooth river pebble. */
  pebble(at: Vector3, size: Vector3, turn: number): void {
    const around = [20, 12, 7][this.level]!, rows = [8, 5, 3][this.level]!, cos = Math.cos(turn), sin = Math.sin(turn);
    const point = (i: number, j: number) => { const a = (i / around) * TURN, e = -0.75 + (j / rows) * (Math.PI / 2 + 0.75), x = Math.cos(a) * Math.cos(e), z = Math.sin(a) * Math.cos(e), y = Math.sin(e); return { p: V(at.x + size.x * (x * cos + z * sin), at.y + size.y * (y + 0.68) / 1.68, at.z + size.z * (z * cos - x * sin)), n: V(x * cos + z * sin, y * 1.1, z * cos - x * sin).normalize() }; };
    const color = (n: Vector3) => { const lit = n.dot(LIGHT); return lit > 0.93 ? tone(STONE, 1) : tone(STONE, 0.16 + 0.6 * lit + (n.y > 0.45 ? 0.12 : 0)); };
    for (let j = 0; j < rows; j += 1) for (let i = 0; i < around; i += 1) {
      const a = point(i, j), b = point(i + 1, j), c = point(i + 1, j + 1), d = point(i, j + 1);
      this.tri(a.p, b.p, c.p, color(a.n), color(b.n), color(c.n), [a.n, b.n, c.n]); this.tri(a.p, c.p, d.p, color(a.n), color(c.n), color(d.n), [a.n, c.n, d.n]);
      if (this.level === 0) { const o = (q: { p: Vector3; n: Vector3 }) => q.p.clone().addScaledVector(q.n, 0.007); this.#shell(o(a), o(b), o(c), a.n, INK); this.#shell(o(a), o(c), o(d), c.n, INK); }
    }
  }

  /**
   * A painted stone: a rounded block with colour patches on its skin. A patch next to a darker one gets a light edge.
   * Returns where a place of its skin is, for moss.
   */
  stone(at: Vector3, size: Vector3, turn: number, form: StoneForm, seeds?: readonly (readonly [number, number, string])[], wave = 0.012, line = 1): (u: number, w: number, lift?: number) => Vector3 {
    const cos = Math.cos(turn), sin = Math.sin(turn), up = V(0, 1, 0);
    const place = (u: number, w: number, lift = 0) => { const q = skin(form, u, w); q.set(q.x * (size.x + lift), q.y * (size.y + lift), q.z * (size.z + lift)); return V(at.x + q.x * cos + q.z * sin, at.y + q.y, at.z - q.x * sin + q.z * cos); };
    const slope = (u: number, w: number) => { const e = 0.03, r = Math.hypot(u, w) > 0.95 ? 0.95 / Math.hypot(u, w) : 1, x = u * r, z = w * r, n = place(x + e, z).sub(place(x - e, z)).cross(place(x, z + e).sub(place(x, z - e))).negate(); if (n.dot(place(x, z).sub(at).setY(size.y * 0.3)) < 0) n.negate(); return n.normalize(); };
    const list = seeds?.map(([u, w, hex]) => ({ u, w, color: paint(hex) })) ?? this.#seeds(slope), all = cells(list.map(({ u, w }) => [u, w] as const), this.level > 0 ? 1 : seeds && seeds.length > 5 ? 4 : 2, this.level === 0 ? wave : 0, seeds && seeds.length > 5 ? 28 : 16), reach = Math.min(size.x, size.y, size.z);
    all.forEach(({ points, next }, i) => {
      if (points.length < 3) return;
      const { u, w, color } = list[i]!, middle = points.reduce((sum, q) => sum.add(q), new Vector2()).multiplyScalar(1 / points.length), ring = points.map((q) => place(q.x, q.y)), heart = place(middle.x, middle.y).lerp(ring.reduce((sum, q) => sum.add(q), V()).multiplyScalar(1 / ring.length), 0.6);
      // The picture already holds the light, so the planes answer to the sun only a little.
      const n = slope(u, w).lerp(up, 0.45).normalize();
      points.forEach((_, j) => {
        const k = (j + 1) % points.length, a = ring[j]!, b = ring[k]!, side = next[j]!, other = side < 0 ? null : list[side]!.color, step = other ? light(color) - light(other) : 0;
        if (this.level > 0) { this.tri(heart, a, b, color, color, color, n); return; }
        // The light edge sits on the lighter patch; it is strongest where light meets dark.
        const glow = step > 0.07 ? Math.min(1, 0.3 + step * 2.2) : 0, broad = (0.035 + 0.02 * Math.sin(points[j]!.x * 23 + points[j]!.y * 31)) * (glow ? 1 : 0.5), far = Math.max(0.05, a.distanceTo(heart)), c = a.clone().lerp(heart, Math.min(0.4, (broad * (0.6 + reach * 0.5)) / far)), d = b.clone().lerp(heart, Math.min(0.4, (broad * (0.6 + reach * 0.5)) / Math.max(0.05, b.distanceTo(heart))));
        const rim = glow ? mix(color, paint('#fbe3d2'), glow * 0.8) : side < 0 ? mix(color, paint('#4c4f70'), 0.45) : mix(color, paint('#5a5878'), 0.12), soft = mix(color, rim, 0.16);
        this.quad(a, b, d, c, rim, rim, n); this.tri(heart, c, d, color, soft, soft, n);
        // The drawn line where the stone meets the ground.
        if (side < 0) { const o = 0.012 + reach * 0.02, x = (q: Vector2) => place(q.x, q.y, o * line).setY(at.y + 0.004); this.quad(b, a, x(points[j]!), x(points[k]!), INK, INK, up); }
        const thick = (0.006 + reach * 0.012) * line, push = (q: Vector2) => place(q.x, q.y, thick); this.#shell(push(middle), push(points[j]!), push(points[k]!), slope(middle.x, middle.y), INK);
      });
    });
    return place;
  }

  /** A hewn edging stone: a block with round corners, a light flat top and cool sides. */
  block(at: Vector3, size: Vector3, turn: number): void {
    const r = this.random, side = (x: number, z: number): readonly [number, number, string] => { const lit = V(x * Math.cos(turn) + z * Math.sin(turn), 0.1, z * Math.cos(turn) - x * Math.sin(turn)).normalize().dot(LIGHT); return [x * 1.12, z * 1.12, `#${tone(STONE, 0.24 + 0.4 * Math.max(0, lit) + r() * 0.06).getHexString()}`]; };
    const top = `#${mix(paint('#d3c3cb'), paint('#e4d0cd'), r()).getHexString()}`;
    this.stone(at, size, turn, { plan: 4.2, side: 0.46, top: 0.34, lean: [(r() - 0.5) * 0.12, (r() - 0.5) * 0.12] }, [[(r() - 0.5) * 0.1, (r() - 0.5) * 0.1, top], side(1, 0), side(-1, 0), side(0, 1), side(0, -1)], 0.02, 1.7);
  }

  /** Patches of a small stone: a light top, darker sides, a cool foot. */
  #seeds(slope: (u: number, w: number) => Vector3): { u: number; w: number; color: Color }[] {
    const r = this.random, out: { u: number; w: number; color: Color }[] = [], first = r() * TURN, sides = this.level === 0 ? 6 : 5;
    const add = (u: number, w: number, k = 0) => { const lit = slope(u, w).dot(LIGHT); out.push({ u, w, color: tone(STONE, 0.22 + 0.62 * Math.max(0, lit) + k + (r() - 0.5) * 0.08) }); };
    add((r() - 0.5) * 0.12, (r() - 0.5) * 0.12, 0.16);
    for (let i = 0; i < sides; i += 1) { const a = first + ((i + (r() - 0.5) * 0.35) / sides) * TURN, t = 0.8 + r() * 0.08; add(Math.sin(a) * t, Math.cos(a) * t); if (this.level === 0 && i % 2) add(Math.sin(a + 0.4) * 0.97, Math.cos(a + 0.4) * 0.97, -0.12); }
    return out;
  }

  /** Moss on a stone: an outline on its skin with small leaves at the edge, thick enough to throw a dark rim. */
  moss(place: (u: number, w: number, lift?: number) => Vector3, outline: readonly (readonly [number, number])[], leaf = 0.03): void {
    const way = ShapeUtils.area(outline.map(([u, w]) => new Vector2(u, w))) < 0 ? 1 : -1, edge: Vector2[] = [], up = V(-0.1, 0.96, 0.2).normalize();
    outline.forEach(([u, w], i) => {
      const [a, b] = outline[(i + 1) % outline.length]!, long = Math.hypot(a - u, b - w), lobes = this.level === 0 ? Math.max(1, Math.round(long / 0.05)) : 1, parts = this.level === 0 ? 4 : 1, nx = (-(b - w) / long) * way, nz = ((a - u) / long) * way;
      for (let l = 0; l < lobes; l += 1) {
        const size = leaf * (0.6 + 0.7 * this.random());
        for (let k = 0; k < parts; k += 1) { const f = (l + k / parts) / lobes, out = this.level === 0 ? size * (Math.sin((k / parts) * Math.PI) ** 0.7 - 0.25) : 0; edge.push(new Vector2(u + (a - u) * f + nx * out, w + (b - w) * f + nz * out)); }
      }
    });
    const clump = (q: Vector2) => Math.sin(q.x * 21 + 2 * Math.sin(q.y * 13)) * Math.cos(q.y * 19 - 1.5 * Math.sin(q.x * 11)), shade = (q: Vector2) => { const v = clump(q); return tone(MOSS, 0.74 + (v > 0.35 ? 0.2 : v < -0.3 ? -0.3 : 0.08 * v) + 0.05 * Math.sin(q.x * 61 - q.y * 47)); }, high = (q: Vector2) => place(q.x, q.y, 0.03 + 0.016 * clump(q));
    for (const [a, b, c] of patch(edge, this.level === 0 ? 2 : 0)) this.tri(high(a), high(b), high(c), shade(a), shade(b), shade(c), up);
    if (this.level > 0) return;
    const dark = tone(MOSS, 0), low = tone(MOSS, 0.22);
    edge.forEach((q, i) => { const r = edge[(i + 1) % edge.length]!; this.quad(high(q), high(r), place(r.x, r.y, 0.002), place(q.x, q.y, 0.002), low, dark, up); });
  }

  /** One broad arched blade with a round-pointed tip: a light and a dark half, dark at the foot. */
  blade(foot: Vector3, out: Vector3, long: number, wide: number, bend: number, light: number, near = 5): void {
    const steps = [near, 2, 1][this.level]!, side = V(-out.z, 0, out.x), up = V(0, 1, 0).addScaledVector(out, 0.35).normalize();
    let last: [Vector3, Vector3, Vector3, number] | null = null;
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps, w = wide * (i === steps ? 0 : 0.5 + 1.9 * t * (1 - t) - 0.18 * t), m = foot.clone().addScaledVector(out, long * bend * (0.25 * t + 0.75 * t * t)); m.y += long * (t * (1.08 - 0.12 * bend) - bend * 0.62 * t ** 3);
      const l = m.clone().addScaledVector(side, w), r = m.clone().addScaledVector(side, -w); m.addScaledVector(out, -w * 0.3);
      if (last) {
        const [a, b, c, s] = last, k = (v: number, half: number) => tone(GRASS, (0.02 + 1.12 * v ** 0.8) * light + half);
        this.quad(a, b, m, l, k(s, 0.12), k(t, 0.12), up); this.quad(b, c, r, m, k(s, -0.16), k(t, -0.14), up);
      }
      last = [l, m, r, t];
    }
  }

  /** A bushy tuft: long bent blades around, upright ones in the middle. `away` pushes the blades to one side. */
  tuft(at: Vector3, tall: number, blades = 11, away?: Vector3, near = 5): void {
    const r = this.random, count = Math.max(3, Math.round(blades * 1.15 * [1, 0.65, 0.4][this.level]!)), first = r() * TURN;
    for (let i = 0; i < count; i += 1) {
      const a = first + i * 2.4 + (r() - 0.5) * 0.4, out = V(Math.cos(a), 0, Math.sin(a)); if (away) out.addScaledVector(away, 0.6).normalize();
      const middle = i % 3 === 0, long = tall * (middle ? 0.98 + r() * 0.14 : 0.68 + r() * 0.28);
      this.blade(at.clone().addScaledVector(out, tall * 0.05 * (1 + r())), out, long, tall * (0.074 + r() * 0.02) * [1, 1.4, 2.2][this.level]! * (near < 4 ? 1.55 : 1), middle ? 0.16 + r() * 0.2 : 0.5 + r() * 0.34, 0.84 + r() * 0.2, near);
    }
  }

  /** A daisy that looks at the viewer and a little up. */
  daisy(at: Vector3, tall: number, wide: number, face = V(0.1, 0.62, 0.78)): void {
    const n = face.clone().normalize(), u = V(0, 1, 0).cross(n).normalize(), v = n.clone().cross(u), o = at.clone().add(V(0.02, tall, 0.02)), petals = this.level === 0 ? 6 : 5, green = tone(GRASS, 0.45);
    if (this.level < 2) this.quad(at.clone().add(V(-0.008)), at.clone().add(V(0.008)), o.clone().addScaledVector(u, 0.007), o.clone().addScaledVector(u, -0.007), green, green, V(0, 1, 0));
    const spot = (a: number, d: number, lift: number) => o.clone().addScaledVector(u, Math.cos(a) * d).addScaledVector(v, Math.sin(a) * d).addScaledVector(n, lift), white = paint('#ffffff'), shade = paint('#e4e0ea');
    for (let i = 0; i < petals; i += 1) {
      const a = (i / petals) * TURN, h = (TURN / petals) * 0.56, tip = spot(a, wide, 0.004), l1 = spot(a - h * 0.8, wide * 0.55, 0.012), l2 = spot(a - h * 0.62, wide * 0.92, 0.01), r1 = spot(a + h * 0.8, wide * 0.55, 0.012), r2 = spot(a + h * 0.62, wide * 0.92, 0.01), root = spot(a, wide * 0.12, 0);
      this.tri(root, l1, r1, shade, white, white, n); this.quad(l1, l2, r2, r1, white, white, n); this.tri(l2, tip, r2, white, white, white, n);
    }
    for (let i = 0; i < 8; i += 1) this.tri(spot(0, 0, 0.035), spot((i / 8) * TURN, wide * 0.3, 0.016), spot(((i + 1) / 8) * TURN, wide * 0.3, 0.016), paint('#ffd84a'), paint('#f0a020'), paint('#f0a020'), n);
  }

  /** Round wood along a line of points, with bark lines and light cut ends. */
  log(points: readonly Vector3[], thick: readonly number[], caps: readonly [boolean, boolean] = [true, true], lines = 5): void {
    const n = [10, 7, 5][this.level]!, rows = points.map((p, i) => {
      const dir = points[Math.min(points.length - 1, i + 1)]!.clone().sub(points[Math.max(0, i - 1)]!).normalize(), u = (Math.abs(dir.y) > 0.8 ? V(1, 0, 0) : V(0, 1, 0)).cross(dir).normalize(), v = dir.clone().cross(u), r = thick[i]!;
      return { p, r, dir, at: (a: number, f = 1) => { const wave = 1 + 0.05 * Math.sin(a * 2 + i) + 0.035 * Math.cos(a * 3 - i * 1.7); return p.clone().addScaledVector(u, Math.cos(a) * r * f * wave).addScaledVector(v, Math.sin(a) * r * f * wave); } };
    });
    const color = (out: Vector3, k: number) => { const lit = out.dot(LIGHT); return tone(WOOD, 0.42 + 0.44 * lit + (out.y > 0.6 ? 0.22 : 0) + k); };
    for (let i = 1; i < rows.length; i += 1) for (let j = 0; j < n; j += 1) {
      const a = (j / n) * TURN, b = ((j + 1) / n) * TURN, p = rows[i - 1]!, q = rows[i]!, out = p.at((a + b) / 2).sub(p.p).normalize(), k = color(out, Math.sin(j * 5.1) * 0.11);
      this.quad(p.at(a), p.at(b), q.at(b), q.at(a), k, k, undefined, out);
      if (this.level === 0) { const f = (r: number) => 1 + 0.011 / r + 0.01; this.#shell(p.at(a, f(p.r)), p.at(b, f(p.r)), q.at(b, f(q.r)), out, WOOD_INK); this.#shell(p.at(a, f(p.r)), q.at(b, f(q.r)), q.at(a, f(q.r)), out, WOOD_INK); }
    }
    ([[0, -1], [rows.length - 1, 1]] as const).forEach(([i, way], end) => {
      if (!caps[end]) return;
      const row = rows[i]!, out = row.dir.clone().multiplyScalar(way), o = row.p.clone().addScaledVector(out, row.r * 0.05);
      for (let j = 0; j < n; j += 1) {
        const a = (j / n) * TURN, b = ((j + 1) / n) * TURN, lift = (q: Vector3, f: number) => q.addScaledVector(out, row.r * 0.05 * f);
        if (this.level > 0) { this.tri(o, row.at(a), row.at(b), CUT, CUT, CUT, out); continue; }
        this.quad(row.at(a), row.at(b), lift(row.at(b, 0.84), 1), lift(row.at(a, 0.84), 1), tone(WOOD, 0.95), CUT, out);
        this.quad(lift(row.at(a, 0.84), 1), lift(row.at(b, 0.84), 1), lift(row.at(b, 0.5), 1), lift(row.at(a, 0.5), 1), CUT, CUT, out);
        this.quad(lift(row.at(a, 0.5), 1), lift(row.at(b, 0.5), 1), lift(row.at(b, 0.4), 1), lift(row.at(a, 0.4), 1), CUT_RING, CUT_RING, out);
        this.tri(o, lift(row.at(a, 0.4), 1), lift(row.at(b, 0.4), 1), CUT, CUT, CUT, out);
      }
    });
    if (this.level > 0) return;
    const spot = (t: number, a: number) => { const f = Math.min(rows.length - 1.001, t * (rows.length - 1)), i = Math.floor(f); return rows[i]!.at(a, 1.02).lerp(rows[i + 1]!.at(a, 1.02), f - i); };
    for (let i = 0; i < lines; i += 1) {
      const a = ((i + 0.3 + this.random() * 0.4) / lines) * TURN, from = 0.05 + this.random() * 0.4, to = Math.min(0.96, from + 0.25 + this.random() * 0.4), dark = i % 3 !== 2;
      for (let k = 0; k < 3; k += 1) {
        const s = from + ((to - from) * k) / 3, e = from + ((to - from) * (k + 1)) / 3, w = (t: number) => 0.13 * Math.sin((Math.PI * (t - from)) / (to - from) || 0) + 0.012, bend = (t: number) => a + 0.1 * Math.sin(t * 9 + i), col = dark ? tone(WOOD, 0.08) : tone(WOOD, 1), out = spot((s + e) / 2, a).sub(rows[0]!.p);
        this.quad(spot(s, bend(s) - w(s)), spot(s, bend(s) + w(s)), spot(e, bend(e) + w(e)), spot(e, bend(e) - w(e)), col, col, undefined, out);
      }
    }
  }

  /** A broad leaf with a middle line, folded a little along it. */
  leaf(root: Vector3, dir: Vector3, up: Vector3, long: number, wide: number): void {
    const d = dir.clone().normalize(), side = up.clone().cross(d).normalize(), n = d.clone().cross(side).normalize(); if (n.dot(up) < 0) n.negate();
    const steps = this.level === 0 ? 5 : 3, at = (t: number, s: number) => root.clone().addScaledVector(d, long * t).addScaledVector(side, s * wide * Math.sin(Math.PI * t ** 0.8) ** 0.85).addScaledVector(n, Math.abs(s) * wide * 0.28 - long * 0.12 * t * t);
    for (let i = 0; i < steps; i += 1) {
      const s = i / steps, e = (i + 1) / steps, light = tone(GRASS, 0.62), dark = tone(GRASS, 0.36);
      this.quad(at(s, 0), at(s, 1), at(e, 1), at(e, 0), light, light, n.clone().addScaledVector(side, -0.25).normalize()); this.quad(at(s, 0), at(s, -1), at(e, -1), at(e, 0), dark, dark, n.clone().addScaledVector(side, 0.25).normalize());
      if (this.level === 0) { const m = (t: number, k: number) => at(t, k * 0.07 * (1 - t)).addScaledVector(n, 0.003); this.quad(m(s, -1), m(s, 1), m(e, 1), m(e, -1), tone(GRASS, 0.95), tone(GRASS, 0.95), n); }
    }
  }
}
