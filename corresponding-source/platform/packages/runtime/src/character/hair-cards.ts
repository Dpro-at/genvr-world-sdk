import {
  FACE_LANDMARKS as L,
  HAIR_STYLE_SHAPES,
  hairTipColor,
  type BeardCardStyle,
  type BrowCardStyle,
  type HairCardStyle,
  type HairDo,
} from '@genvr/contracts';
import { faceFrame, type FaceFrame, type FaceSculptInput } from './face-sculpt.js';

/**
 * Hair, brows and beard as cards (board A22), grown by our own code on the head of any body with a modelled head.
 * The head's own frame (eyes, head height; the same one face points use) places the hairline, the part, the brows
 * and the beard; a map of how far the skin reaches in each direction from the middle of the head keeps every card
 * on or over the scalp. Each card is a strip from root to tip, wider at the root, coloured root to tip with the
 * hair colour and its lighter tips. Everything is in bind space and follows the head bone.
 */

export interface HairCardsInput extends FaceSculptInput {
  /** Vertex normals (bind space); optional. */
  normals?: ArrayLike<number> | undefined;
  /** Vertices that are the body's own hair (not skin): never used as scalp or face. */
  skip?: Uint8Array | undefined;
}

export interface HairCardsMesh {
  position: Float32Array;
  normal: Float32Array;
  uv: Float32Array;
  color: Float32Array;
  index: Uint32Array;
}

export interface HairCards {
  /** Flat strips drawn with the strand picture. */
  cards: HairCardsMesh | null;
  /** Round cords (braids), drawn without a picture. */
  cords: HairCardsMesh | null;
  /** A closed scalp under the hair where the body's own hair was taken away (no picture). */
  cap: HairCardsMesh | null;
  frame: FaceFrame;
  /** For "from_own": true when the body's own hair was read, false when none was found on the head. */
  fromOwn?: boolean;
}

export type V3 = [number, number, number];
const add = (a: V3, b: V3, s = 1): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const norm = (a: V3): V3 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A small fixed random sequence, so the same hair grows the same way every time. */
function random(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

const hex = (color: string): V3 => {
  const n = parseInt(color.slice(1), 16);
  // Vertex colours are linear.
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as V3;
};

/** How far the skin reaches from `centre` in each direction (a latitude/longitude map, holes filled). */
class Reach {
  static LAT = 40;
  static LON = 80;
  private radius = new Float32Array(Reach.LAT * Reach.LON);
  constructor(readonly centre: V3, points: V3[]) {
    for (const p of points) {
      const d = sub(p, centre);
      const r = len(d);
      if (r < 1e-6) continue;
      const k = this.bin(norm(d));
      if (r > this.radius[k]!) this.radius[k] = r;
    }
    // Fill empty cells from their neighbours (the neck below the head, holes in thin meshes).
    for (let pass = 0; pass < 40; pass++) {
      let empty = 0;
      const next = this.radius.slice();
      for (let la = 0; la < Reach.LAT; la++)
        for (let lo = 0; lo < Reach.LON; lo++) {
          const k = la * Reach.LON + lo;
          if (this.radius[k]) continue;
          empty++;
          let sum = 0, n = 0;
          for (const [a, b] of [[la - 1, lo], [la + 1, lo], [la, lo - 1], [la, lo + 1]] as const) {
            if (a < 0 || a >= Reach.LAT) continue;
            const v = this.radius[a * Reach.LON + ((b + Reach.LON) % Reach.LON)]!;
            if (v) { sum += v; n++; }
          }
          if (n) next[k] = sum / n;
        }
      this.radius = next;
      if (!empty) break;
    }
  }
  private bin(d: V3) {
    const lat = Math.min(Reach.LAT - 1, Math.floor((Math.acos(Math.max(-1, Math.min(1, d[1]))) / Math.PI) * Reach.LAT));
    const lon = Math.min(Reach.LON - 1, Math.floor(((Math.atan2(d[0], d[2]) + Math.PI) / (2 * Math.PI)) * Reach.LON));
    return lat * Reach.LON + lon;
  }
  at(d: V3) {
    return this.radius[this.bin(d)]!;
  }
}

/** One strand's points from root to tip, and the outward direction at each point. */
interface Strand {
  points: V3[];
  out: V3[];
  /** Card width at the root (metres). */
  width: number;
}

interface Builder {
  position: number[];
  normal: number[];
  uv: number[];
  color: number[];
  index: number[];
}
const builder = (): Builder => ({ position: [], normal: [], uv: [], color: [], index: [] });
const done = (b: Builder): HairCardsMesh | null =>
  b.index.length
    ? { position: Float32Array.from(b.position), normal: Float32Array.from(b.normal), uv: Float32Array.from(b.uv), color: Float32Array.from(b.color), index: Uint32Array.from(b.index) }
    : null;

/** A flat card along a strand: two vertices per point, facing out of the head, narrowing to the tip. `shine` adds a
 * soft lighter band a little below the root where the card faces up (light catching the hair). */
function addCard(b: Builder, strand: Strand, root: V3, tip: V3, u0: number, shine = 0) {
  const first = b.position.length / 3;
  const n = strand.points.length;
  for (let k = 0; k < n; k++) {
    const p = strand.points[k]!;
    const along = norm(sub(strand.points[Math.min(n - 1, k + 1)]!, strand.points[Math.max(0, k - 1)]!));
    const side = norm(cross(along, strand.out[k]!));
    const t = k / (n - 1);
    const w = strand.width * (1 - 0.6 * t) * 0.5;
    let c = mix(root, tip, t ** 1.5);
    if (shine > 0) {
      const band = Math.exp(-(((t - 0.28) / 0.12) ** 2)) * Math.max(0, strand.out[k]![1]) * shine;
      c = [c[0] * (1 + band), c[1] * (1 + band), c[2] * (1 + band * 0.85)];
    }
    for (const s of [-1, 1]) {
      b.position.push(...add(p, side, s * w));
      b.normal.push(...strand.out[k]!);
      b.uv.push(u0 + (s < 0 ? 0 : 0.25), t);
      b.color.push(...c);
    }
  }
  for (let k = 0; k < n - 1; k++) {
    const a = first + k * 2;
    b.index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
}

/** A round cord along a strand (a braid): six sides, twisted, with darker grooves. */
function addCord(b: Builder, strand: Strand, root: V3, tip: V3, radius: number) {
  const sides = 6;
  const first = b.position.length / 3;
  const n = strand.points.length;
  for (let k = 0; k < n; k++) {
    const p = strand.points[k]!;
    const along = norm(sub(strand.points[Math.min(n - 1, k + 1)]!, strand.points[Math.max(0, k - 1)]!));
    const a1 = norm(cross(along, strand.out[k]!)), a2 = cross(along, a1);
    const t = k / (n - 1);
    const r = radius * (k === n - 1 ? 0.5 : 1);
    for (let s = 0; s < sides; s++) {
      const angle = (s / sides) * Math.PI * 2 + k * 0.9;
      const dir = add(add([0, 0, 0], a1, Math.cos(angle)), a2, Math.sin(angle));
      // Each twist reads as a bump: the grooves between them darker.
      const groove = 0.7 + 0.3 * Math.abs(Math.cos(k * 0.9 * 2 + (s / sides) * Math.PI * 2));
      b.position.push(...add(p, dir, r));
      b.normal.push(...dir);
      b.uv.push(s / sides, t);
      b.color.push(...(mix(root, tip, t ** 1.5).map((c) => c * groove) as V3));
    }
  }
  for (let k = 0; k < n - 1; k++)
    for (let s = 0; s < sides; s++) {
      const a = first + k * sides + s, c = first + k * sides + ((s + 1) % sides);
      b.index.push(a, c, a + sides, c, c + sides, a + sides);
    }
}

/** A hat's lower edge in head heights from the eye line, by direction from the skull's middle (front, back). */
export function hatEdge(style: string, length: number, d: V3): number {
  return (style === 'beanie' ? 0.18 - 0.2 * Math.max(0, -d[2]) : 0.2 - 0.12 * Math.max(0, -d[2])) - (length - 1) * 0.15;
}

/** The hairline in head heights from the eye line for a direction from the head's middle. */
export function hairlineV(d: V3): number {
  if (d[2] >= 0) return 0.07 + 0.2 * Math.min(1, d[2] * 1.4) ** 0.8;
  return 0.07 - 0.37 * Math.min(1, -d[2] * 1.2) ** 0.8;
}

/** The head as hair and hats see it: its frame, the skull's middle, how far the skin reaches, and its skin. */
export interface HeadShape {
  frame: FaceFrame;
  centre: V3;
  reach: { at(d: V3): number };
  skin: number[];
  /** Up from the eye line in head heights. */
  V(p: V3): number;
  /** Across in half eye widths. */
  U(p: V3): number;
}

export function headShape(input: HairCardsInput): HeadShape | null {
  const found = faceFrame(input);
  if (!found) return null;
  const { frame, mask, head } = found;
  const { positions, skip } = input;
  const H = frame.height;
  const at = (i: number): V3 => [positions[i * 3]!, positions[i * 3 + 1]!, positions[i * 3 + 2]!];
  const skin: number[] = [];
  for (const i of head) if (mask[i]! >= 0.5 && !skip?.[i]) skin.push(i);
  if (skin.length < 20) return null;
  // The middle of the skull: across at the face's middle, a little above the eyes, halfway back.
  let minZ = Infinity;
  for (const i of skin) if (positions[i * 3 + 1]! > frame.eyeY) minZ = Math.min(minZ, positions[i * 3 + 2]!);
  const centre: V3 = [frame.centre, frame.eyeY + H * 0.08, Number.isFinite(minZ) ? (minZ + frame.front) / 2 + H * 0.02 : frame.front - H * 0.5];
  return {
    frame, centre, reach: new Reach(centre, skin.map(at)), skin,
    V: (p) => (p[1] - frame.eyeY) / H,
    U: (p) => (p[0] - frame.centre) / frame.half,
  };
}

/**
 * Where the body's own hair reaches round the head (board A52): for each slice round the head (longitude), the
 * lowest point the hair comes down to (in head heights from the eye line), how thick it sits over the skull, and
 * which way it falls there; plus how far a fringe comes down over the forehead. Null when the head has no own hair.
 */
export interface OwnHairShape {
  bins: number;
  /** Lowest point per slice (V); Infinity where the slice has no hair (a shaved side). */
  low: Float32Array;
  /** Thickness over the skull per slice (metres). */
  thick: Float32Array;
  /** The fringe: lowest point of the hair in front of the forehead (V), or Infinity. */
  fringe: number;
}

const OWN_BINS = 24;
const lonBin = (d: V3) => Math.min(OWN_BINS - 1, Math.floor(((Math.atan2(d[0], d[2]) + Math.PI) / (2 * Math.PI)) * OWN_BINS));

export function ownHairShape(shape: HeadShape, positions: ArrayLike<number>, own: Uint8Array | undefined): OwnHairShape | null {
  if (!own) return null;
  const { centre, reach, frame, V, U } = shape;
  const H = frame.height;
  const low = new Float32Array(OWN_BINS).fill(Infinity);
  const thick = new Float32Array(OWN_BINS);
  const count = new Uint32Array(OWN_BINS);
  let fringe = Infinity, total = 0;
  for (let i = 0; i < own.length; i++) {
    if (!own[i]) continue;
    const p: V3 = [positions[i * 3]!, positions[i * 3 + 1]!, positions[i * 3 + 2]!];
    const q = sub(p, centre);
    const r = len(q);
    // Only hair that belongs to this head (not a far away accessory).
    if (r < 1e-6 || r > H * 1.6) continue;
    const d = norm(q);
    const v = V(p);
    if (v < -1.6) continue;
    const b = lonBin(d);
    total++;
    count[b]!++;
    if (v < low[b]!) low[b] = v;
    const t = r - reach.at(d);
    if (t > thick[b]!) thick[b] = t;
    if (d[2] > 0.35 && Math.abs(U(p)) < 1.2 && v < fringe) fringe = v;
  }
  if (total < 40) return null;
  // A slice with only a few stray points has no hair of its own.
  for (let b = 0; b < OWN_BINS; b++) if (count[b]! < Math.max(3, total * 0.004)) { low[b] = Infinity; thick[b] = 0; }
  for (let b = 0; b < OWN_BINS; b++) thick[b] = Math.min(thick[b]!, H * 0.12);
  return { bins: OWN_BINS, low, thick, fringe };
}

/** A closed scalp shell just over the skull above the hairline (where the own hair was taken away). */
function scalpCap(shape: HeadShape, color: V3, hat: { style: string; length: number } | null | undefined): HairCardsMesh | null {
  const { centre, reach, frame, V } = shape;
  const H = frame.height;
  const LAT = 48, LON = 96;
  const b = builder();
  const ok: boolean[] = [];
  for (let la = 0; la <= LAT; la++)
    for (let lo = 0; lo <= LON; lo++) {
      const theta = (la / LAT) * Math.PI * 0.75, phi = (lo / LON) * Math.PI * 2;
      const d: V3 = [Math.sin(theta) * Math.sin(phi), Math.cos(theta), Math.sin(theta) * Math.cos(phi)];
      const p = add(centre, d, reach.at(d) + H * 0.002);
      const v = V(p);
      // Starts a little above the hairline, so the cards hide its edge.
      let keep = v >= hairlineV(d) + 0.04;
      if (Math.abs(d[0]) > 0.75 && d[2] > -0.1 && v < 0.16) keep = false;
      if (hat && v > hatEdge(hat.style, hat.length, d) + 0.02) keep = false;
      ok.push(keep);
      b.position.push(...p);
      b.normal.push(...d);
      b.uv.push(lo / LON, la / LAT);
      b.color.push(...color);
    }
  const at = (la: number, lo: number) => la * (LON + 1) + lo;
  for (let la = 0; la < LAT; la++)
    for (let lo = 0; lo < LON; lo++) {
      const a = at(la, lo), c = at(la, lo + 1), e = at(la + 1, lo), f = at(la + 1, lo + 1);
      if (!ok[a] || !ok[c] || !ok[e] || !ok[f]) continue;
      b.index.push(a, e, c, c, e, f);
    }
  return done(b);
}

/** Grows the cards of `hair` on the head; null for a body without a head. */
export function hairCards(input: HairCardsInput, hair: HairDo, color: string, hat?: { style: string; length: number } | null): HairCards | null {
  const shape = headShape(input);
  if (!shape) return null;
  const { frame, centre, reach, skin, V, U } = shape;
  const { positions } = input;
  const H = frame.height;
  const at = (i: number): V3 => [positions[i * 3]!, positions[i * 3 + 1]!, positions[i * 3 + 2]!];
  const root = hex(color), tip = hex(hairTipColor(color, hair.tips));
  const cards = builder(), cords = builder();
  const rand = random(7);
  const hadOwn = Boolean(input.skip?.some((x) => x));
  const own = hair.style === 'from_own' ? ownHairShape(shape, positions, input.skip) : null;
  let cap: HairCardsMesh | null = null;
  const down: V3 = [0, -1, 0];
  const darker = (c: V3, k: number): V3 => [c[0] * k, c[1] * k, c[2] * k];

  /** Grows one strand from a point on the skin along its flow, falling with gravity, kept outside the head. */
  const grow = (start: V3, flow: V3, segments: number, length: number, lift: number, fall: number, curl: number, rise: number, seed: number): Strand => {
    const step = length / segments;
    const points: V3[] = [];
    const out: V3[] = [];
    let p = start;
    let dir = norm(flow);
    const phase = seed * 6.283;
    for (let k = 0; k <= segments; k++) {
      const q = sub(p, centre);
      const n = norm(q);
      // Kept off the skin: outside the head's reach plus the lift (more lift near the root).
      const keep = reach.at(n) + lift * (1 - 0.3 * (k / segments));
      if (len(q) < keep) p = add(centre, n, keep);
      // Long hair in front of the face goes round it, not over it.
      if (p[2] > frame.front - H * 0.25 && Math.abs(U(p)) < 1.75 && V(p) < 0.22 && V(p) > -0.75) {
        const side = U(p) >= 0 ? 1 : -1;
        p = [frame.centre + side * 1.75 * frame.half, p[1], p[2]];
      }
      points.push(p);
      out.push(norm(sub(p, centre)));
      if (k === segments) break;
      const t = (k + 1) / segments;
      // The flow bends towards gravity along the strand; a quiff lifts first.
      let want = mix(flow, down, Math.min(1, fall * t * 1.4));
      if (rise > 0 && k < 2) want = add(want, [0, 1, 0], rise * 0.9);
      dir = norm(mix(dir, norm(want), 0.55));
      let move: V3 = [dir[0] * step, dir[1] * step, dir[2] * step];
      if (curl > 0) {
        const side = norm(cross(dir, norm(sub(p, centre))));
        const up = norm(cross(side, dir));
        const a = phase + k * (1.4 + curl * 2.2);
        const r = curl * H * 0.035;
        move = add(add(move, side, Math.cos(a) * r * 0.6), up, Math.sin(a) * r * 0.6);
      }
      p = add(p, move);
    }
    return { points, out, width: 0 };
  };

  // Its own hair made ours: one even style whose length, fall and thickness come from the own hair, slice by slice.
  const OWN_STYLE = { length: 0.3, lift: 0.014, curl: 0, fall: 0.6, sides: 1, part: null, rise: 0, cords: false, cards: 1000 };
  if (hair.style !== 'own' && hair.style !== 'none' && (hair.style !== 'from_own' || own)) {
    const style = own ? OWN_STYLE : HAIR_STYLE_SHAPES[hair.style as HairCardStyle];
    const count = Math.round(style.cards);
    const length = style.length * hair.length * H;
    const lift = (style.lift + hair.volume * 0.05) * H;
    const curl = Math.min(1, style.curl + hair.curl);
    // Roots spread evenly over the upper sphere (a golden spiral), kept above the hairline.
    const total = count * 3;
    for (let i = 0; i < total; i++) {
      const y = 1 - (i + 0.5) / total * 1.6;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const a = i * 2.39996323 + rand() * 0.2;
      const d: V3 = [Math.sin(a) * r, y, Math.cos(a) * r];
      const surface = add(centre, d, reach.at(d));
      const v = V(surface);
      const line = hairlineV(d);
      if (v < line) continue;
      // Under a hat only the hair below its edge shows.
      if (hat && v > hatEdge(hat.style, hat.length, d) - 0.02) continue;
      // Above the ears the hairline steps up (the ear stays free).
      if (Math.abs(d[0]) > 0.75 && d[2] > -0.35 && v < 0.16 && d[2] > -0.1) continue;
      // Sides and back cut short (fade, crew): length grows towards the crown.
      const crown = smoothstep(line, line + 0.25, v);
      const sideCut = Math.abs(d[0]) > 0.55 || d[2] < -0.3 ? style.sides + (1 - style.sides) * crown : 1;
      const u = U(surface);
      // Combed back, or away from the part; the front hair of a quiff rises.
      let flow: V3 = [0, -0.35, -1];
      if (style.part !== null) flow = [u >= style.part ? 1 : -1, -0.45, -0.25];
      if (d[2] < -0.2) flow = [d[0] * 0.5, -1, d[2] * 0.4];
      const tangent = norm(sub(flow, [d[0] * dot(flow, d), d[1] * dot(flow, d), d[2] * dot(flow, d)]));
      const front = d[2] > 0.35 ? 1 : 0;
      let rootLength = length * sideCut;
      let rootLift = lift, rootFall = style.fall, rootCurl = curl;
      if (own) {
        // Down to where the own hair ends in this slice; a fringe to where it ends over the forehead.
        const b = lonBin(d);
        const end = front && Number.isFinite(own.fringe) ? Math.max(own.fringe, own.low[b]!) : own.low[b]!;
        if (!Number.isFinite(end)) continue;
        // Thick own hair stands off the head (curls, an afro, twists): lift as high and curl to match.
        const stands = Math.min(1, own.thick[b]! / (H * 0.1));
        rootLength = Math.max(0.04, (v - end) * 1.1 + stands * 0.12) * H * hair.length;
        rootLift = Math.max(H * 0.006, own.thick[b]! * 0.75) + hair.volume * 0.05 * H;
        rootFall = stands > 0.5 && end > -0.1 ? 0.05 : end < -0.3 ? 1 : end < 0 ? 0.6 : 0.2;
        rootCurl = Math.min(1, curl + stands * 0.6);
      }
      const segs = style.cords ? 14 : rootLength > 0.4 * H ? 8 : 4;
      const strand = grow(surface, tangent, segs, rootLength * (0.85 + rand() * 0.3), rootLift, rootFall, rootCurl, style.rise * front, rand());
      if (style.cords) {
        addCord(cords, strand, root, tip, H * 0.018);
      } else {
        strand.width = H * (rootLength > 0.4 * H ? 0.05 : 0.04) * (1 + hair.volume * 0.4);
        addCard(cards, strand, root, tip, rand() < 0.5 ? 0 : 0.5, 0.35);
      }
    }
    // A short layer close on the scalp under every style, combed the same way, so no scalp shows between the cards.
    const under = 900;
    for (let i = 0; i < under; i++) {
      const y = 1 - ((i + 0.5) / under) * 1.6;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const a = i * 2.39996323 + 1.1;
      const d: V3 = [Math.sin(a) * r, y, Math.cos(a) * r];
      const surface = add(centre, d, reach.at(d));
      if (V(surface) < hairlineV(d)) continue;
      if (hat && V(surface) > hatEdge(hat.style, hat.length, d) - 0.02) continue;
      if (Math.abs(d[0]) > 0.75 && d[2] > -0.1 && V(surface) < 0.16) continue;
      const u = U(surface);
      let flow: V3 = [0, -0.35, -1];
      if (style.part !== null && !style.cords) flow = [u >= style.part ? 1 : -1, -0.45, -0.25];
      if (d[2] < -0.2) flow = [d[0] * 0.5, -1, d[2] * 0.4];
      const along = norm(sub(flow, d.map((c) => c * dot(flow, d)) as V3));
      const strand = grow(surface, along, 3, H * Math.min(0.1, style.length * 0.6), H * 0.004, 0.2, 0, 0, rand());
      strand.width = H * 0.05;
      addCard(cards, strand, darker(root, 0.8), root, rand() < 0.5 ? 0 : 0.5);
    }
    // Where the body's own hair was taken away its head may have no skin under it: close the scalp.
    if (hadOwn) cap = scalpCap(shape, darker(root, 0.55), hat);
  }

  // Front skin points near a place on the face (u, v): index of the front-most one within a radius.
  const facePoint = (u: number, v: number, radius = 0.03): number => {
    const x = frame.centre + u * frame.half, y = frame.eyeY + v * H;
    let best = -1, bestZ = -Infinity;
    for (let r = radius * H, tries = 0; tries < 4 && best < 0; r *= 2, tries++)
      for (const i of skin) {
        const dx = positions[i * 3]! - x, dy = positions[i * 3 + 1]! - y;
        if (dx * dx + dy * dy > r * r) continue;
        if (positions[i * 3 + 2]! > bestZ) { bestZ = positions[i * 3 + 2]!; best = i; }
      }
    return best;
  };
  const outAt = (i: number): V3 => {
    const n = input.normals;
    if (n) {
      const v: V3 = [n[i * 3]!, n[i * 3 + 1]!, n[i * 3 + 2]!];
      if (len(v) > 0.5) return norm(v);
    }
    return norm(sub(at(i), centre));
  };

  if (hair.brows !== 'own' && hair.brows !== 'none') {
    const kind = hair.brows as BrowCardStyle;
    const arch = kind === 'arched' ? 0.02 : kind === 'straight' ? -0.012 : 0;
    const width = kind === 'thick' ? 1.6 : kind === 'soft' ? 0.85 : 1;
    const browColor = darker(root, 0.85);
    for (const side of [1, -1])
      for (let k = 0; k < 26; k++) {
        const t = k / 25;
        // Inner end to outer end through the middle (a soft curve).
        const u = L.browInner.u + (L.browOuter.u - L.browInner.u) * t;
        const v = L.browInner.v + (L.browOuter.v - L.browInner.v) * t + (L.browMiddle.v - L.browInner.v + arch) * Math.sin(Math.PI * t) + (rand() - 0.5) * 0.012 * width;
        const i = facePoint(u * side, v, 0.02);
        if (i < 0) continue;
        const n = outAt(i);
        const start = add(at(i), n, H * 0.003);
        // Fanned: the inner hairs stand up from the nose side, the outer ones lie flat towards the temple.
        const flow = norm([side * (0.25 + 0.85 * t), 0.8 - t, 0]);
        const along = norm(sub(flow, n.map((c) => c * dot(flow, n)) as V3));
        const points: V3[] = [start, add(add(start, along, H * 0.022 * width), n, H * 0.002), add(add(start, along, H * 0.04 * width), n, H * 0.001)];
        addCard(cards, { points, out: [n, n, n], width: H * 0.014 * width }, browColor, browColor, 0);
      }
  }

  if (hair.beard !== 'own' && hair.beard !== 'none') {
    const kind = hair.beard as BeardCardStyle;
    const lengths: Record<BeardCardStyle, number> = { stubble: 0.008, short: 0.025, full: 0.06, moustache: 0.03, goatee: 0.045 };
    const mouthV = (L.upperLip.v + L.lowerLip.v) / 2;
    const inLips = (u: number, v: number) => Math.hypot(u / (L.mouthCorner.u * 1.05), (v - mouthV) / (((L.upperLip.v - L.lowerLip.v) / 2) * 1.2)) < 1;
    const where = (u: number, v: number): boolean => {
      const a = Math.abs(u);
      if (inLips(u, v)) return false;
      const moustache = a < 0.85 && v > L.upperLip.v - 0.005 && v < L.upperLip.v + 0.07;
      const chin = a < 0.6 && v < L.lowerLip.v - 0.02;
      if (kind === 'moustache') return moustache;
      if (kind === 'goatee') return moustache || chin;
      // Cheeks and jaw below the cheekbones, round the jaw to the ears.
      return v < L.cheek.v + 0.06 - a * 0.02 && a < 2.05 && (v < L.upperLip.v + 0.07 || a > 0.85);
    };
    const length = lengths[kind] * H;
    const step = kind === 'stubble' ? 1 : 2;
    const beardColor = darker(root, 0.9);
    let k = 0;
    for (const i of skin) {
      if (k++ % step) continue;
      const p = at(i);
      if (p[2] < frame.front - H * 0.5) continue;
      const u = U(p), v = V(p);
      if (v > 0 || !where(u, v)) continue;
      const n = outAt(i);
      if (n[2] < -0.3) continue;
      // Each zone grows its own way: the moustache in rows from short (under the nose) to long (at the lip),
      // falling down and out; the chin straight down; cheeks and jaw down along the jaw line; stubble short dots.
      const a = Math.abs(u), sideOf = u >= 0 ? 1 : -1;
      let zoneFlow: V3 = [sideOf * 0.15, -1, -0.15];
      let zoneLength = 0.8 + 0.4 * smoothstep(L.cheek.v, L.lowerLip.v - 0.1, v);
      if (a < 0.85 && v > L.upperLip.v - 0.005 && v < L.upperLip.v + 0.07) {
        zoneFlow = [sideOf * 0.5 * Math.min(1, a / 0.85), -1, 0.15];
        zoneLength = 0.6 + 0.6 * (1 - (v - L.upperLip.v) / 0.07);
      } else if (a < 0.6 && v < L.lowerLip.v - 0.02) {
        zoneFlow = [0, -1, 0.3];
        zoneLength = 1.1;
      }
      if (kind === 'stubble') zoneLength = 1;
      const fall = kind === 'stubble' ? 0.2 : kind === 'full' ? 0.75 : 0.55;
      const flow = norm(mix(n, norm(zoneFlow), fall));
      const s = grow(add(p, n, H * 0.002), flow, kind === 'full' ? 3 : 2, length * zoneLength * (0.85 + rand() * 0.3), H * 0.002, 0.6, kind === 'full' ? 0.25 : 0, 0, rand());
      s.width = H * (kind === 'stubble' ? 0.006 : 0.014);
      addCard(cards, s, beardColor, beardColor, rand() < 0.5 ? 0 : 0.5);
    }
  }
  return { cards: done(cards), cords: done(cords), cap, frame, ...(hair.style === 'from_own' ? { fromOwn: own !== null } : {}) };
}

/**
 * The materials that are the body's own hair (or a hat): named hair, or, when names are lost, every material whose
 * vertices all belong to the head, sit mostly above the eyes and carry no eye. Never the body's main material.
 */
export function ownHairMaterials(
  input: HairCardsInput,
  groups: ReadonlyArray<{ start: number; count: number; materialIndex?: number | undefined }>,
  index: ArrayLike<number> | null,
  names: readonly string[],
): Set<number> {
  const found = new Set<number>();
  names.forEach((name, i) => {
    if (/hair/i.test(name)) found.add(i);
  });
  if (found.size || names.length < 2) return found;
  const frame = faceFrame(input)?.frame;
  if (!frame) return found;
  const { positions, skinIndex, skinWeight, bones } = input;
  const ofHead = bones.map((bone) => bone.role === 'head');
  const eye = bones.map((bone) => /(Left|Right)Eye$/.test(bone.name ?? ''));
  const stats = new Map<number, { head: number; eye: number; above: number; count: number }>();
  for (const g of groups) {
    const m = g.materialIndex ?? 0;
    const s = stats.get(m) ?? { head: 0, eye: 0, above: 0, count: 0 };
    for (let k = g.start; k < g.start + g.count; k++) {
      const i = index ? index[k]! : k;
      let head = 0, onEye = 0;
      for (let j = 0; j < 4; j++) {
        const b = skinIndex[i * 4 + j]!, w = skinWeight[i * 4 + j]!;
        if (ofHead[b]) head += w;
        if (eye[b]) onEye += w;
      }
      s.count++;
      if (head >= 0.9) s.head++;
      if (onEye > 0.1) s.eye++;
      if (positions[i * 3 + 1]! > frame.eyeY) s.above++;
    }
    stats.set(m, s);
  }
  let largest = -1, most = -1;
  for (const [m, s] of stats) if (s.count > most) { most = s.count; largest = m; }
  for (const [m, s] of stats)
    if (m !== largest && s.count && s.head / s.count > 0.98 && s.eye === 0 && s.above / s.count > 0.6) found.add(m);
  return found;
}
