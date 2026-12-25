import { Color, ShapeUtils, Vector2, Vector3 } from 'three/webgpu';

/**
 * The shape of a painted stone: a rounded block whose skin is a disc. (u, w) are places on that disc: (0, 0) is the
 * top, the edge is the ground, w > 0 is the front and u > 0 the right. Colour patches live on the disc, so they stay
 * right from every side.
 */
export interface StoneForm {
  /** Plan: 2 is an oval, more is a block with round corners. */
  plan: number;
  /** How boxy the sides are: small numbers give upright sides and a flat top. */
  side: number;
  top: number;
  /** Higher on the right (+) or left (-), and on the front (+) or back (-). */
  lean?: readonly [number, number];
}

const signed = (v: number, p: number) => Math.sign(v) * Math.abs(v) ** p;

/** A place on the skin of a stone of size 1 (half width, height, half depth). */
export function skin(form: StoneForm, u: number, w: number): Vector3 {
  const t = Math.min(1, Math.hypot(u, w)), a = Math.atan2(u, w), turn = (t * Math.PI) / 2;
  const out = Math.sin(turn) ** form.side * (1 - 0.07 * Math.max(0, (t - 0.86) / 0.14) ** 2), p = 2 / form.plan;
  const x = signed(Math.sin(a), p) * out, z = signed(Math.cos(a), p) * out, [lx, lz] = form.lean ?? [0, 0];
  return new Vector3(x, Math.max(0, Math.cos(turn)) ** form.top * (1 + lx * x + lz * z), z);
}

export interface Cell { points: Vector2[]; next: number[] }

/** Soft wobble that depends on the place only, so neighbours keep the same border. */
const wobble = (p: Vector2, k: number) => new Vector2(p.x + k * (Math.sin(p.y * 17 + p.x * 5) + 0.6 * Math.sin(p.y * 37 + 1)), p.y + k * (Math.sin(p.x * 19 - p.y * 4 + 2) + 0.6 * Math.cos(p.x * 31)));

/** Cuts the disc into patches around the seeds; `next[i]` is the patch on the other side of edge i (-1 is the ground). */
export function cells(seeds: readonly (readonly [number, number])[], parts: number, wave: number, rim = 28): Cell[] {
  return seeds.map(([u, w], i) => {
    let poly = Array.from({ length: rim }, (_, k) => ({ p: new Vector2(Math.cos((k / rim) * Math.PI * 2), Math.sin((k / rim) * Math.PI * 2)), e: -1 }));
    seeds.forEach(([a, b], k) => {
      if (k === i) return;
      const n = new Vector2(a - u, b - w), d = (n.x * (a + u) + n.y * (b + w)) / 2, cut: typeof poly = [];
      poly.forEach((q, j) => {
        const r = poly[(j + 1) % poly.length]!, s = n.dot(q.p) - d, t = n.dot(r.p) - d;
        if (s <= 0) cut.push(q);
        if (s * t < 0) cut.push({ p: q.p.clone().lerp(r.p, s / (s - t)), e: s <= 0 ? k : q.e });
      });
      poly = cut;
    });
    const points: Vector2[] = [], next: number[] = [];
    poly.forEach((q, j) => {
      const r = poly[(j + 1) % poly.length]!, long = q.p.distanceTo(r.p); if (long < 1e-4) return;
      const steps = q.e < 0 ? 1 : Math.max(1, Math.min(parts, Math.round(long / 0.09)));
      for (let s = 0; s < steps; s += 1) {
        const at = q.p.clone().lerp(r.p, s / steps), edge = Math.min(1, (1 - at.length()) * 6), moved = wobble(at, wave * Math.max(0, edge));
        // The foot stays exactly on the ground: a hair inside the edge already stands well above it.
        points.push(at.length() > 0.985 ? at.normalize() : moved); next.push(q.e);
      }
    });
    return { points, next };
  });
}

/** Triangles of any outline on the disc, cut small enough to follow the stone. */
export function patch(outline: readonly Vector2[], fine: number): [Vector2, Vector2, Vector2][] {
  let list = ShapeUtils.triangulateShape([...outline], []).map((f) => f.map((i) => outline[i!]!) as [Vector2, Vector2, Vector2]);
  for (let i = 0; i < fine; i += 1) list = list.flatMap(([a, b, c]) => { const x = a.clone().lerp(b, 0.5), y = b.clone().lerp(c, 0.5), z = c.clone().lerp(a, 0.5); return [[a, x, z], [x, b, y], [z, y, c], [x, y, z]] as [Vector2, Vector2, Vector2][]; });
  return list;
}
export const light = (c: Color) => 0.3 * c.r + 0.6 * c.g + 0.1 * c.b;
