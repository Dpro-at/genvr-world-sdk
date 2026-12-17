import { wornGarments, type Garment, type Outfit, type OutfitSlot } from '@genvr/contracts';
import { hatEdge, headShape, type HairCardsInput, type V3 } from './hair-cards.js';
import { jointKey } from './measure.js';

/**
 * Clothes made from the body they are worn on (board A23), by our own code. A shell garment is the body's own skin
 * over the parts it covers, pushed out by the cloth's thickness: it keeps the body's skin weights, so it fits any
 * body and follows every move, and the skin under it is hidden. A long garment below the hips (skirt, coat, thobe)
 * is a tube round both legs. A hat is a dome over the skull, glasses are frames before the eyes; both follow the head.
 */

export interface ClothesInput extends HairCardsInput {
  /** Triangle corners (vertex indices); null: the vertices in order. */
  index: ArrayLike<number> | null;
}

export interface GarmentMesh {
  slot: OutfitSlot;
  /** cloth, or lens (see-through glass of sunglasses). */
  kind: 'cloth' | 'lens';
  color: string;
  position: Float32Array;
  normal: Float32Array;
  index: Uint32Array;
  skinIndex: Uint16Array;
  skinWeight: Float32Array;
}

/**
 * Where a long garment's tube (skirt, coat, thobe) sits in its garment mesh, for the fit check: `rings` rings of
 * `seg` vertices each from vertex `start`, top ring first.
 */
export interface ClothTube {
  slot: OutfitSlot;
  /** Index of the garment in `Clothes.garments`. */
  garment: number;
  start: number;
  seg: number;
  rings: number;
}

export interface Clothes {
  garments: GarmentMesh[];
  tubes: ClothTube[];
  /** Triangles of the body covered by a garment (drawn no more). */
  hidden: Uint8Array;
  /** Slots that could not be made on this body, with the reason. */
  missing: Array<{ slot: OutfitSlot; reason: string }>;
}

type Region = 'torso' | 'neck' | 'head' | 'arm' | 'hand' | 'leg' | 'foot' | 'other';

const regionOf = (part: string): Region => {
  if (/^(Hips|Spine\d*|Shoulder|Chest|Pelvis)$/.test(part)) return 'torso';
  if (/^Neck/.test(part)) return 'neck';
  if (/^(Head|HeadTop|.*Eye|Jaw)/.test(part)) return 'head';
  if (/^(Arm|ForeArm)$/.test(part)) return 'arm';
  if (/^Hand/.test(part)) return 'hand';
  if (/^(UpLeg|Leg)$/.test(part)) return 'leg';
  if (/^(Foot|Toe)/.test(part)) return 'foot';
  return 'other';
};

const sideOf = (key: string): { side: 'Left' | 'Right' | null; part: string } => {
  const m = /^(Left|Right)(.*)$/.exec(key);
  return m ? { side: m[1] as 'Left' | 'Right', part: m[2]! } : { side: null, part: key };
};

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const norm = (a: V3): V3 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a: V3, b: V3, s = 1): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];

/** Where a point lies along a chain of joints: 0 at the first, 1 at the last, evenly per link. */
function along(p: V3, chain: V3[]): number {
  let best = Infinity, at = 0;
  for (let k = 0; k < chain.length - 1; k++) {
    const a = chain[k]!, b = chain[k + 1]!;
    const ab = sub(b, a);
    const t = Math.max(-0.3, Math.min(1.3, dot(sub(p, a), ab) / (dot(ab, ab) || 1)));
    const q = add(a, ab, t);
    const d = len(sub(p, q));
    if (d < best) {
      best = d;
      at = (k + t) / (chain.length - 1);
    }
  }
  return at;
}

const THICK: Record<OutfitSlot, number> = { bottom: 0.0045, top: 0.0075, shoes: 0.007, outer: 0.013, hat: 0.012, glasses: 0.003 };
const FIT = { tight: 0.55, regular: 1, loose: 1.9 } as const;

interface Cover {
  /** How far inside the garment's edge a body vertex is (metres; >= 0 covered, OFF: a part it never covers). */
  shell: (i: number) => number;
  /** Tube below the hips: from the hips (0) to the ankles (1) along the leg. */
  tube: { from: number; to: number } | null;
}

export function makeClothes(input: ClothesInput, outfit: Outfit): Clothes {
  const { positions, skinIndex, skinWeight, bones, index, skip } = input;
  const count = positions.length / 3;
  const triangles = (index ? index.length : count) / 3;
  const corner = (t: number, k: number) => (index ? index[t * 3 + k]! : t * 3 + k);
  const hidden = new Uint8Array(triangles);
  const garments: GarmentMesh[] = [];
  const tubes: ClothTube[] = [];
  const missing: Clothes['missing'] = [];
  const worn = wornGarments(outfit);
  if (!worn.length) return { garments, tubes, hidden, missing };

  const at = (i: number): V3 => [positions[i * 3]!, positions[i * 3 + 1]!, positions[i * 3 + 2]!];
  const keys = bones.map((bone) => sideOf(jointKey(bone.name ?? '')));
  const joint = (part: string, side: 'Left' | 'Right' | null = null): V3 | null => {
    const k = keys.findIndex((key) => key.part === part && key.side === side);
    return k >= 0 ? ([...bones[k]!.at] as V3) : null;
  };
  const boneIndex = (part: string, side: 'Left' | 'Right' | null = null) => keys.findIndex((key) => key.part === part && key.side === side);

  // Each vertex's region and side: the bone group that moves it most.
  const region: Region[] = new Array(count);
  const side: Array<'Left' | 'Right' | null> = new Array(count);
  let minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < count; i++) {
    const sums = new Map<string, number>();
    for (let k = 0; k < 4; k++) {
      const w = skinWeight[i * 4 + k]!;
      if (w <= 0) continue;
      const key = keys[skinIndex[i * 4 + k]!];
      if (!key) continue;
      const r = `${regionOf(key.part)}|${key.side ?? ''}`;
      sums.set(r, (sums.get(r) ?? 0) + w);
    }
    let best = 'other|', most = -1;
    for (const [r, w] of sums) if (w > most) { most = w; best = r; }
    const [r, s] = best.split('|');
    region[i] = r as Region;
    side[i] = (s || null) as 'Left' | 'Right' | null;
    const y = positions[i * 3 + 1]!;
    if (!skip?.[i]) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  const H = maxY - minY || 1.7;
  const scale = H / 1.75;
  const hips = joint('Hips');
  const neck = joint('Neck');
  const chains = {
    arm: (s: 'Left' | 'Right') => [joint('Arm', s), joint('ForeArm', s), joint('Hand', s)].filter(Boolean) as V3[],
    leg: (s: 'Left' | 'Right') => [joint('UpLeg', s), joint('Leg', s), joint('Foot', s)].filter(Boolean) as V3[],
  };
  if (!hips || !neck || chains.arm('Left').length < 3 || chains.leg('Left').length < 3) {
    for (const [slot] of worn) if (slot !== 'hat' && slot !== 'glasses') missing.push({ slot, reason: 'This body has no arms and legs we can follow.' });
  }
  const hipY = hips?.[1] ?? minY + H * 0.5;
  const neckY = neck?.[1] ?? minY + H * 0.85;
  const OFF = -Infinity;
  const armLength = chains.arm('Left').length === 3 ? len(sub(chains.arm('Left')[1]!, chains.arm('Left')[0]!)) + len(sub(chains.arm('Left')[2]!, chains.arm('Left')[1]!)) : H * 0.3;
  const legLength = chains.leg('Left').length === 3 ? len(sub(chains.leg('Left')[1]!, chains.leg('Left')[0]!)) + len(sub(chains.leg('Left')[2]!, chains.leg('Left')[1]!)) : H * 0.45;
  const armAt = (i: number) => (side[i] ? along(at(i), chains.arm(side[i]!)) : 0);
  const legAt = (i: number) => (side[i] ? along(at(i), chains.leg(side[i]!)) : 0);

  const sleeves: Record<string, number> = { tee: 0.42, 'long-sleeve': 0.97, hoodie: 0.97, shirt: 0.97, tank: -1, jacket: 0.97, coat: 0.97, thobe: 0.98 };
  const coverFor = (slot: OutfitSlot, g: Garment): Cover | null => {
    const L = g.length;
    if (slot === 'top' || slot === 'outer') {
      const sleeve = sleeves[g.style]! < 0 ? -1 : Math.min(0.98, sleeves[g.style]! * (g.style === 'tee' ? L : 1) + (L - 1) * (g.style === 'tee' ? 0 : 0.2));
      const hemDrop = slot === 'outer' ? 0.06 : 0.02;
      const hem = hipY + H * 0.02 - H * hemDrop * L;
      const collar = g.style === 'hoodie' || g.style === 'shirt' || slot === 'outer' ? neckY + H * 0.012 : neckY - H * 0.012;
      const tube = g.style === 'coat' ? { from: 0, to: 0.62 * L } : g.style === 'thobe' ? { from: 0, to: Math.min(1.02, 0.97 * L) } : null;
      return {
        shell: (i) => {
          const r = region[i];
          const y = positions[i * 3 + 1]!;
          // Hip skin weighted to the thighs counts too, so the hem runs level all round.
          if (r === 'torso' || (r === 'leg' && !tube)) return y - hem;
          if (r === 'neck') return collar - y;
          if (r === 'arm') return sleeve > 0 ? (sleeve - armAt(i)) * armLength : OFF;
          // A long garment covers the top of the legs too (the tube carries on below).
          if (r === 'leg' && tube) return (0.08 - legAt(i)) * legLength;
          return OFF;
        },
        tube,
      };
    }
    if (slot === 'bottom') {
      const leg = g.style === 'shorts' ? 0.42 * L : g.style === 'skirt' ? 0.12 : Math.min(1.0, 0.99 * L);
      const waist = hipY + H * 0.05;
      return {
        shell: (i) => {
          const r = region[i];
          if (r === 'torso') return waist - positions[i * 3 + 1]!;
          if (r === 'leg') return (leg - legAt(i)) * legLength;
          return OFF;
        },
        tube: g.style === 'skirt' ? { from: 0.05, to: Math.min(0.9, 0.5 * L) } : null,
      };
    }
    if (slot === 'shoes') {
      const from = g.style === 'boots' ? 1 - 0.3 * L : 0.97;
      return { shell: (i) => (region[i] === 'foot' ? 1 : region[i] === 'leg' ? (legAt(i) - from) * legLength : OFF), tube: null };
    }
    return null;
  };

  // Smooth outward directions: vertex normals of the shaped skin, the same at every copy of a point (seams).
  const normals = new Float32Array(count * 3);
  for (let t = 0; t < triangles; t++) {
    const a = corner(t, 0), b = corner(t, 1), c = corner(t, 2);
    const n = cross(sub(at(b), at(a)), sub(at(c), at(a)));
    for (const v of [a, b, c]) {
      normals[v * 3]! += n[0];
      normals[v * 3 + 1]! += n[1];
      normals[v * 3 + 2]! += n[2];
    }
  }
  const weld = new Map<string, number[]>();
  for (let i = 0; i < count; i++) {
    const key = `${Math.round(positions[i * 3]! * 2000)},${Math.round(positions[i * 3 + 1]! * 2000)},${Math.round(positions[i * 3 + 2]! * 2000)}`;
    const list = weld.get(key);
    if (list) list.push(i);
    else weld.set(key, [i]);
  }
  for (const list of weld.values()) {
    let n: V3 = [0, 0, 0];
    for (const i of list) n = add(n, [normals[i * 3]!, normals[i * 3 + 1]!, normals[i * 3 + 2]!]);
    n = norm(n);
    for (const i of list) normals.set(n, i * 3);
  }
  // A model wound the other way round has its normals inside: turn them out (torso points against the body's axis).
  let facing = 0;
  for (let i = 0; i < count && hips; i++) {
    if (region[i] !== 'torso') continue;
    facing += normals[i * 3]! * (positions[i * 3]! - hips![0]) + normals[i * 3 + 2]! * (positions[i * 3 + 2]! - hips![2]);
  }
  if (facing < 0) for (let i = 0; i < normals.length; i++) normals[i] = -normals[i]!;

  // Shell garments, inner layers first.
  const order: OutfitSlot[] = ['bottom', 'shoes', 'top', 'outer'];
  for (const slot of order) {
    const g = worn.find(([s]) => s === slot)?.[1];
    if (!g || !hips) continue;
    const cover = coverFor(slot, g);
    if (!cover) continue;
    const inside = new Float32Array(count);
    for (let i = 0; i < count; i++) inside[i] = skip?.[i] ? OFF : cover.shell(i);
    const thick = THICK[slot] * FIT[g.fit] * scale;
    const remap = new Map<number, number>();
    const pos: number[] = [], nor: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = [];
    const vertex = (v: number) => {
      let j = remap.get(v);
      if (j === undefined) {
        j = pos.length / 3;
        remap.set(v, j);
        pos.push(positions[v * 3]! + normals[v * 3]! * thick, positions[v * 3 + 1]! + normals[v * 3 + 1]! * thick, positions[v * 3 + 2]! + normals[v * 3 + 2]! * thick);
        nor.push(normals[v * 3]!, normals[v * 3 + 1]!, normals[v * 3 + 2]!);
        for (let k = 0; k < 4; k++) {
          si.push(skinIndex[v * 4 + k]!);
          sw.push(skinWeight[v * 4 + k]!);
        }
      }
      return j;
    };
    // A point on an edge where the garment ends: between two vertices, skinned like the nearer one.
    const cut = (a: number, b: number) => {
      const t = inside[a]! / (inside[a]! - inside[b]!);
      const j = pos.length / 3;
      const n = norm(add([normals[a * 3]!, normals[a * 3 + 1]!, normals[a * 3 + 2]!], sub([normals[b * 3]!, normals[b * 3 + 1]!, normals[b * 3 + 2]!], [normals[a * 3]!, normals[a * 3 + 1]!, normals[a * 3 + 2]!]), t));
      const p = add(at(a), sub(at(b), at(a)), t);
      pos.push(...add(p, n, thick));
      nor.push(...n);
      const near = t < 0.5 ? a : b;
      for (let k = 0; k < 4; k++) {
        si.push(skinIndex[near * 4 + k]!);
        sw.push(skinWeight[near * 4 + k]!);
      }
      return j;
    };
    for (let t = 0; t < triangles; t++) {
      const c = [corner(t, 0), corner(t, 1), corner(t, 2)];
      const f = c.map((v) => inside[v]!);
      if (f.every((x) => x >= 0)) {
        hidden[t] = 1;
        idx.push(vertex(c[0]!), vertex(c[1]!), vertex(c[2]!));
        continue;
      }
      // Across the garment's edge: keep the covered part of the triangle (the body under it stays drawn).
      if (f.some((x) => x === OFF) || f.every((x) => x < 0)) continue;
      const poly: number[] = [];
      for (let k = 0; k < 3; k++) {
        const a = c[k]!, b = c[(k + 1) % 3]!;
        const fa = inside[a]!, fb = inside[b]!;
        if (fa >= 0) poly.push(vertex(a));
        if ((fa >= 0) !== (fb >= 0)) poly.push(cut(a, b));
      }
      for (let k = 1; k + 1 < poly.length; k++) idx.push(poly[0]!, poly[k]!, poly[k + 1]!);
    }
    if (cover.tube) {
      const tube = tubeRound(cover.tube, thick + 0.006 * scale, slot);
      if (tube) {
        const base = pos.length / 3;
        pos.push(...tube.position);
        nor.push(...tube.normal);
        si.push(...tube.skinIndex);
        sw.push(...tube.skinWeight);
        idx.push(...tube.index.map((k) => k + base));
        tubes.push({ slot, garment: garments.length, start: base, seg: tube.seg, rings: tube.rings });
      }
    }
    if (!idx.length) {
      missing.push({ slot, reason: 'Nothing of this body is where this garment goes.' });
      continue;
    }
    garments.push({
      slot, kind: 'cloth', color: g.color,
      position: Float32Array.from(pos), normal: Float32Array.from(nor), index: Uint32Array.from(idx),
      skinIndex: Uint16Array.from(si), skinWeight: Float32Array.from(sw),
    });
  }

  /** A tube round both legs from `from` to `to` along the leg (0 hips, 1 ankles), widening as it falls (A-line). */
  function tubeRound(span: { from: number; to: number }, margin: number, slot: OutfitSlot) {
    const left = chains.leg('Left'), right = chains.leg('Right');
    if (left.length < 3 || right.length < 3) return null;
    const hipsBone = boneIndex('Hips');
    const legBones = [boneIndex('UpLeg', 'Left'), boneIndex('UpLeg', 'Right')];
    const top = (left[0]![1] + right[0]![1]) / 2 + H * 0.03;
    const ankle = (left[2]![1] + right[2]![1]) / 2;
    const yAt = (t: number) => top + (ankle - top) * t;
    const cx = hips![0], cz = (left[0]![2] + right[0]![2]) / 2;
    const SEG = 40, RINGS = 16;
    const y0 = yAt(span.from), y1 = yAt(span.to);
    const band = Math.abs(y1 - y0) / RINGS;
    // How far the legs and hips reach at each height and angle.
    const radius = Array.from({ length: RINGS + 1 }, () => new Float32Array(SEG));
    for (let i = 0; i < count; i++) {
      if (skip?.[i] || (region[i] !== 'leg' && region[i] !== 'torso' && region[i] !== 'foot')) continue;
      const y = positions[i * 3 + 1]!;
      const k = Math.round(((y0 - y) / (y0 - y1 || 1)) * RINGS);
      if (k < 0 || k > RINGS) continue;
      const dx = positions[i * 3]! - cx, dz = positions[i * 3 + 2]! - cz;
      const a = Math.floor(((Math.atan2(dx, dz) + Math.PI) / (2 * Math.PI)) * SEG) % SEG;
      const d = Math.hypot(dx, dz);
      if (d > radius[k]![a]!) radius[k]![a] = d;
    }
    void band;
    const pos: number[] = [], nor: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = [];
    let prev: Float32Array | null = null;
    for (let k = 0; k <= RINGS; k++) {
      const ring = radius[k]!;
      // Fill gaps and smooth round the ring; never narrower than the ring above (an A-line), a little flare.
      const filled = new Float32Array(SEG);
      for (let a = 0; a < SEG; a++) {
        let m = 0;
        for (let o = -3; o <= 3; o++) m = Math.max(m, ring[(a + o + SEG) % SEG]!);
        filled[a] = m;
      }
      let widest = 0;
      for (let a = 0; a < SEG; a++) widest = Math.max(widest, filled[a]!);
      for (let a = 0; a < SEG; a++) {
        let r = Math.max(filled[a]!, widest * 0.82) + margin;
        if (prev) r = Math.max(r, prev[a]! * 1.0 + H * 0.004);
        filled[a] = r;
      }
      prev = filled;
      const t = k / RINGS;
      const y = y0 + (y1 - y0) * t;
      // Hips at the top; lower down each side of the cloth goes more and more with its own thigh.
      const swing = 0.85 * Math.pow(t, 0.8);
      for (let a = 0; a < SEG; a++) {
        const angle = (a + 0.5) / SEG * 2 * Math.PI - Math.PI;
        const dx = Math.sin(angle), dz = Math.cos(angle);
        pos.push(cx + dx * filled[a]!, y, cz + dz * filled[a]!);
        nor.push(dx, 0, dz);
        const thigh = dx >= 0 ? legBones[0]! : legBones[1]!;
        const other = dx >= 0 ? legBones[1]! : legBones[0]!;
        const sideShare = Math.min(1, Math.abs(dx) * 1.4);
        si.push(Math.max(0, hipsBone), Math.max(0, thigh), Math.max(0, other), 0);
        sw.push(1 - swing, swing * (0.5 + 0.5 * sideShare), swing * (0.5 - 0.5 * sideShare), 0);
      }
      if (k > 0)
        for (let a = 0; a < SEG; a++) {
          const p = (k - 1) * SEG, q = k * SEG, b = (a + 1) % SEG;
          idx.push(p + a, q + a, p + b, p + b, q + a, q + b);
        }
    }
    return { position: pos, normal: nor, skinIndex: si, skinWeight: sw, index: idx, seg: SEG, rings: RINGS + 1 };
  }

  // Hat and glasses follow the head.
  const hat = worn.find(([s]) => s === 'hat')?.[1];
  const glasses = worn.find(([s]) => s === 'glasses')?.[1];
  if (hat || glasses) {
    const head = headShape(input);
    const headBone = Math.max(0, keys.findIndex((key) => key.part === 'Head' && key.side === null));
    if (!head) {
      if (hat) missing.push({ slot: 'hat', reason: 'This body has no head we can find.' });
      if (glasses) missing.push({ slot: 'glasses', reason: 'This body has no head we can find.' });
    } else {
      const rigid = (b: { pos: number[]; nor: number[]; idx: number[] }, slot: OutfitSlot, color: string, kind: 'cloth' | 'lens' = 'cloth') => {
        const n = b.pos.length / 3;
        const skinI = new Uint16Array(n * 4), skinW = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) {
          skinI[i * 4] = headBone;
          skinW[i * 4] = 1;
        }
        garments.push({ slot, kind, color, position: Float32Array.from(b.pos), normal: Float32Array.from(b.nor), index: Uint32Array.from(b.idx), skinIndex: skinI, skinWeight: skinW });
      };
      const { frame, centre, reach, V } = head;
      const HH = frame.height;
      if (hat) {
        const b = { pos: [] as number[], nor: [] as number[], idx: [] as number[] };
        const LAT = 24, LON = 48;
        const thick = (hat.style === 'beanie' ? 0.025 : 0.03) * HH * FIT[hat.fit];
        // The hat's lower edge in head heights from the eye line, by direction (front, back).
        const edge = (d: V3) => hatEdge(hat.style, hat.length, d);
        const grid: number[][] = [];
        for (let la = 0; la <= LAT; la++) {
          const row: number[] = [];
          for (let lo = 0; lo < LON; lo++) {
            const th = (la / LAT) * Math.PI * 0.75, ph = (lo / LON) * Math.PI * 2;
            const d: V3 = [Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph)];
            const p = add(centre, d, reach.at(d) + thick);
            if (V(p) < edge(d)) {
              row.push(-1);
              continue;
            }
            row.push(b.pos.length / 3);
            b.pos.push(...p);
            b.nor.push(...d);
          }
          grid.push(row);
        }
        for (let la = 0; la < LAT; la++)
          for (let lo = 0; lo < LON; lo++) {
            const a = grid[la]![lo]!, c = grid[la]![(lo + 1) % LON]!, e = grid[la + 1]![lo]!, f = grid[la + 1]![(lo + 1) % LON]!;
            if (a >= 0 && e >= 0 && c >= 0) b.idx.push(a, e, c);
            if (c >= 0 && e >= 0 && f >= 0) b.idx.push(c, e, f);
          }
        if (hat.style === 'cap') {
          // A brim at the front: from the cap's front edge, out and a little down.
          const first = b.pos.length / 3;
          const STEPS = 18;
          for (let s = 0; s <= STEPS; s++) {
            const ph = (-0.42 + (0.84 * s) / STEPS) * Math.PI;
            let lastP: V3 | null = null;
            for (let la = 0; la <= LAT; la++) {
              const th = (la / LAT) * Math.PI * 0.75;
              const d: V3 = [Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph)];
              const p = add(centre, d, reach.at(d) + thick);
              if (V(p) < edge(d)) break;
              lastP = p;
            }
            if (!lastP) lastP = add(centre, [Math.sin(ph), 0, Math.cos(ph)], reach.at([Math.sin(ph), 0, Math.cos(ph)]));
            const outDir: V3 = norm([Math.sin(ph), -0.12, Math.cos(ph)]);
            const reachOut = HH * 0.28 * Math.cos(ph * 1.05);
            b.pos.push(...lastP, ...add(lastP, outDir, Math.max(HH * 0.04, reachOut)));
            b.nor.push(0, 1, 0, 0, 1, 0);
          }
          for (let s = 0; s < STEPS; s++) {
            const a = first + s * 2;
            b.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
          }
        }
        rigid(b, 'hat', hat.color);
      }
      if (glasses) {
        const eyes = (['Left', 'Right'] as const).map((s) => {
          const k = keys.findIndex((key) => key.part === 'Eye' && key.side === s);
          return k >= 0 ? ([...bones[k]!.at] as V3) : null;
        });
        if (!eyes[0] || !eyes[1]) missing.push({ slot: 'glasses', reason: 'This body has no eyes we can find.' });
        else {
          const r = frame.half * 0.62;
          // The lens plane: before the most forward skin round both eyes.
          let front = -Infinity;
          for (const i of head.skin) {
            const p = at(i);
            for (const eye of eyes) if (Math.hypot(p[0] - eye![0], p[1] - eye![1]) < r * 1.1 && p[2] > front) front = p[2];
          }
          const z = front + 0.006 * scale;
          const b = { pos: [] as number[], nor: [] as number[], idx: [] as number[] };
          const lens = { pos: [] as number[], nor: [] as number[], idx: [] as number[] };
          const shape = (a: number): [number, number] => {
            if (glasses.style === 'square') {
              const c = Math.cos(a), s = Math.sin(a);
              const k = 1 / Math.pow(Math.pow(Math.abs(c), 4) + Math.pow(Math.abs(s), 4), 0.25);
              return [c * k * 1.08, s * k * 0.8];
            }
            return glasses.style === 'sunglasses' ? [Math.cos(a) * 1.08, Math.sin(a) * 0.9 - (Math.sin(a) < 0 ? 0.08 : 0)] : [Math.cos(a), Math.sin(a)];
          };
          const wire = 0.0016 * scale * FIT[glasses.fit] * (glasses.style === 'round' ? 1 : 1.5);
          const rims: V3[][] = [];
          for (const eye of eyes) {
            const ring: V3[] = [];
            for (let s = 0; s <= 32; s++) {
              const [x, y] = shape((s / 32) * Math.PI * 2);
              ring.push([eye![0] + x * r, eye![1] + y * r, z]);
            }
            rims.push(ring);
            tube(b, ring, wire);
            if (glasses.style === 'sunglasses') {
              const c = lens.pos.length / 3;
              lens.pos.push(eye![0], eye![1], z);
              lens.nor.push(0, 0, 1);
              for (let s = 0; s < 32; s++) {
                lens.pos.push(...ring[s]!);
                lens.nor.push(0, 0, 1);
              }
              for (let s = 0; s < 32; s++) lens.idx.push(c, c + 1 + s, c + 1 + ((s + 1) % 32));
            }
          }
          // Bridge between the inner rims, temples back to the ears.
          const inner = (ring: V3[], dir: number) => ring.reduce((m, p) => (p[0] * dir < m[0] * dir ? p : m));
          const leftEyeIsPlusX = eyes[0]![0] > eyes[1]![0];
          const plus = leftEyeIsPlusX ? rims[0]! : rims[1]!, minus = leftEyeIsPlusX ? rims[1]! : rims[0]!;
          const a = inner(plus, 1), c = inner(minus, -1);
          tube(b, [a, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2 + r * 0.15, z + 0.002 * scale], c], wire);
          for (const [ring, dir] of [[plus, 1], [minus, -1]] as const) {
            const outer = ring.reduce((m, p) => (p[0] * dir > m[0] * dir ? p : m));
            const sideD: V3 = [dir, 0, 0];
            const ear: V3 = [centre[0] + dir * (reach.at(sideD) + 0.004 * scale), outer[1], centre[2] - HH * 0.05];
            tube(b, [outer, [ear[0], outer[1], outer[2] - HH * 0.06], ear], wire);
          }
          rigid(b, 'glasses', glasses.color);
          if (lens.idx.length) rigid(lens, 'glasses', '#15181c', 'lens');
        }
      }
    }
  }
  return { garments, tubes, hidden, missing };
}

/** A round wire along a polyline (glasses frames). */
function tube(b: { pos: number[]; nor: number[]; idx: number[] }, line: V3[], radius: number) {
  const SIDES = 6;
  const first = b.pos.length / 3;
  for (let k = 0; k < line.length; k++) {
    const dir = norm(sub(line[Math.min(line.length - 1, k + 1)]!, line[Math.max(0, k - 1)]!));
    const helper: V3 = Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const a1 = norm(cross(dir, helper)), a2 = cross(dir, a1);
    for (let s = 0; s < SIDES; s++) {
      const ang = (s / SIDES) * Math.PI * 2;
      const n = add(add([0, 0, 0], a1, Math.cos(ang)), a2, Math.sin(ang));
      b.pos.push(...add(line[k]!, n, radius));
      b.nor.push(...n);
    }
  }
  for (let k = 0; k < line.length - 1; k++)
    for (let s = 0; s < SIDES; s++) {
      const a = first + k * SIDES + s, c = first + k * SIDES + ((s + 1) % SIDES);
      b.idx.push(a, c, a + SIDES, c, c + SIDES, a + SIDES);
    }
}
