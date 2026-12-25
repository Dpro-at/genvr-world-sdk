import { CatmullRomCurve3, type Vector3 } from 'three/webgpu';
import type { GeneratedBuild, SolidShape } from '../generators.js';
import { Drawing, GRASS, mix, paint, tone, TURN, V, type RockShape } from './drawing.js';
import { dice } from './trees.js';

/**
 * Small ground things of the Simple style: stones, edging, a dry stone wall, a timber fence, a fallen branch, daisies,
 * and dirt lanes with stone edges, grass and fences. Own procedural code after our own pictures.
 */
export const GROUND_KINDS = ['gravel', 'pebbles', 'flat-stone', 'split-rock', 'moss-boulder', 'stone-edging', 'stone-wall', 'timber-fence', 'branch', 'daisies', 'lane', 'winding-lane', 'left-bend', 'right-bend', 't-junction', 'crossroads'] as const;
export type GroundKind = (typeof GROUND_KINDS)[number];
export const FENCES = ['none', 'left', 'right', 'both'] as const;
export type Fence = (typeof FENCES)[number];
export interface GroundChoices { kind: GroundKind; fence: Fence; width: number; scale: number; seed: number }

const FLAT: RockShape = { foot: 0.6, cuts: [[-15, 84, 0.66], [130, 78, 0.7], [-70, 52, 0.92], [15, 56, 0.86], [70, 48, 0.96], [-20, 46, 0.9], [-30, 6, 0.82], [8, -4, 0.8], [38, 10, 0.9], [66, 2, 0.94], [98, 10, 0.96], [140, 6, 0.92], [185, 8, 0.9], [235, 8, 0.93], [-90, 12, 0.96], [-60, 4, 0.92], [0, -42, 1], [70, -42, 1.05], [180, -42, 1.02], [270, -42, 1.05]] };
const SPLIT: RockShape = { foot: 0.7, cuts: [[-40, 62, 0.95], [70, 80, 0.88], [-62, 34, 0.84], [-28, 12, 0.76], [12, 24, 0.8], [40, 6, 0.86], [74, 18, 0.84], [110, 14, 0.86], [160, 22, 0.85], [215, 20, 0.86], [262, 16, 0.86], [28, 56, 0.95], [82, 50, 0.95], [0, -40, 0.96], [70, -40, 0.98], [150, -40, 1], [220, -40, 1], [290, -40, 0.98]] };
const BOULDER: RockShape = { foot: 0.62, cuts: [[-25, 74, 0.92], [70, 66, 0.95], [-62, 48, 0.9], [-8, 40, 0.84], [38, 52, 0.94], [84, 40, 0.93], [140, 46, 0.94], [200, 46, 0.92], [262, 44, 0.93], [-46, 6, 0.88], [2, 14, 0.8], [30, 22, 0.86], [58, 4, 0.92], [100, 14, 0.96], [150, 14, 0.92], [205, 16, 0.9], [250, 12, 0.93], [-82, 16, 0.95], [-20, -34, 0.94], [30, -36, 0.98], [90, -38, 1.02], [160, -38, 1.02], [230, -38, 1.02], [-70, -36, 1]] };

type Line = Vector3[];
/** Points on a line at even steps. */
function along(line: Line, step: number): { at: Vector3; dir: Vector3; t: number }[] {
  const lengths = [0]; for (let i = 1; i < line.length; i += 1) lengths.push(lengths[i - 1]! + line[i]!.distanceTo(line[i - 1]!));
  const whole = lengths[lengths.length - 1]!, count = Math.max(1, Math.round(whole / step));
  return Array.from({ length: count + 1 }, (_, k) => {
    const far = (whole * k) / count; let i = 1; while (i < line.length - 1 && lengths[i]! < far) i += 1;
    const a = line[i - 1]!, b = line[i]!, f = (far - lengths[i - 1]!) / Math.max(1e-6, lengths[i]! - lengths[i - 1]!);
    return { at: a.clone().lerp(b, f), dir: b.clone().sub(a).normalize(), t: k / count };
  });
}
/** The line moved sideways; places where the inside of a bend folds over are left out. */
function beside(line: Line, far: number): Line {
  const moved = along(line, 0.2).map(({ at, dir }) => at.clone().add(V(-dir.z * far, 0, dir.x * far)));
  return moved.filter((p) => line.every((q) => q.distanceTo(p) > Math.abs(far) - 0.06));
}
const smooth = (points: readonly (readonly [number, number])[]): Line => new CatmullRomCurve3(points.map(([x, z]) => V(x, 0, z))).getSpacedPoints(60);

const DIRT = paint('#f8bf96'), DIRT_LIGHT = paint('#fdd2ab'), DIRT_DARK = paint('#ea9f78'), PLACE_ROOT = paint('#4d8f22');

interface Lane { centre: Line[]; edges: Line[]; fences: Line[]; wide: number; out: (p: Vector3) => Vector3 }

function lane(choices: GroundChoices): Lane {
  const half = choices.width / 2, curb = half + 0.22, rail = half + 0.86, { kind, fence } = choices;
  const left = fence === 'left' || fence === 'both', right = fence === 'right' || fence === 'both';
  if (kind === 't-junction' || kind === 'crossroads') {
    const long = 4, corner = (x: number, z: number): Line => { const r = 0.55, out: Line = [V(x * long, 0, z * curb)]; for (let i = 0; i <= 6; i += 1) { const a = (i / 6) * (Math.PI / 2); out.push(V(x * (curb + r - Math.sin(a) * r), 0, z * (curb + r - Math.cos(a) * r))); } out.push(V(x * curb, 0, z * long)); return out; };
    const cross = kind === 'crossroads', edges = [corner(-1, 1), corner(1, 1), ...(cross ? [corner(-1, -1), corner(1, -1)] : [[V(-long, 0, -curb), V(long, 0, -curb)]])];
    const pieces = fence === 'none' ? [] : [[-1, 1], [1, 1], ...(cross ? [[-1, -1], [1, -1]] : [])].filter(([x]) => (x! < 0 ? left : right)).map(([x, z]) => [V(x! * (rail + 0.35), 0, z! * (rail + 1.55)), V(x! * (rail + 1.75), 0, z! * (rail + 0.35))]);
    const centre = [[V(-long, 0, 0), V(long, 0, 0)], [V(0, 0, cross ? -long : 0), V(0, 0, long)]];
    return { centre, edges, fences: pieces, wide: choices.width, out: (p) => V(Math.abs(p.x) > curb + 0.1 && Math.abs(p.z) < curb + 0.3 ? 0 : Math.sign(p.x), 0, Math.sign(p.z)).normalize() };
  }
  const line = kind === 'winding-lane' ? smooth([[1.5, 5], [0.7, 3.4], [-1.2, 1.5], [-1.3, -0.4], [0.7, -2.4], [0.8, -4], [0.2, -5]]) : kind === 'left-bend' || kind === 'right-bend' ? smooth(([[0.9, 4], [-0.7, 2.2], [-1, 0.1], [0.4, -1.9], [3, -2.9]] as [number, number][]).map(([x, z]) => [kind === 'left-bend' ? x : -x, z])) : [V(0, 0, 3.4), V(0, 0, -3.4)];
  // The lane runs away from the viewer, so its left side is at negative x.
  const fences = [...(left ? [beside(line, -rail)] : []), ...(right ? [beside(line, rail)] : [])];
  return { centre: [line], edges: [beside(line, -curb), beside(line, curb)], fences, wide: choices.width, out: (p) => { const near = line.reduce((a, b) => (a.distanceTo(p) < b.distanceTo(p) ? a : b)); return p.clone().sub(near).setY(0).normalize(); } };
}

function fence(d: Drawing, line: Line, step = 2.1): void {
  const posts = along(line, step), tall = 1.42, thick = 0.18;
  posts.forEach(({ at }, i) => {
    const lean = V((d.random() - 0.5) * 0.05, 0, (d.random() - 0.5) * 0.05), high = tall * (0.96 + d.random() * 0.1);
    d.log([at.clone(), at.clone().addScaledVector(lean, 0.5).add(V(0, high * 0.5)), at.clone().add(lean).add(V(0, high))], [thick * 1.1, thick, thick * 0.98], [false, true], 7);
    const next = posts[i + 1]; if (!next) return;
    for (const y of [0.46, 0.98]) {
      const a = at.clone().add(V(0, y + (d.random() - 0.5) * 0.05)), b = next.at.clone().add(V(0, y + (d.random() - 0.5) * 0.05)), m = a.clone().lerp(b, 0.5).add(V(0, -0.06));
      d.log([a, a.clone().lerp(m, 0.5).add(V(0, -0.02)), m, m.clone().lerp(b, 0.5).add(V(0, -0.02)), b], [0.115, 0.1, 0.094, 0.102, 0.116], [false, false], 4);
    }
  });
}

function drawLane(d: Drawing, choices: GroundChoices): void {
  const plan = lane(choices), half = plan.wide / 2, up = V(0, 1, 0), crossing = plan.centre.length > 1;
  plan.centre.forEach((line, which) => {
    const rows = along(line, [0.3, 0.6, 1.2][d.level]!), y = 0.03 + which * 0.002;
    const point = (i: number, s: number) => { const { at, dir } = rows[i]!; return V(at.x - dir.z * s * half * 1.06, y, at.z + dir.x * s * half * 1.06); };
    for (let i = 1; i < rows.length; i += 1) { d.quad(point(i - 1, -1), point(i - 1, 1), point(i, 1), point(i, -1), DIRT, DIRT, up); if (i === 1 || i === rows.length - 1) { const j = i === 1 ? 0 : i, o = rows[j]!.dir.clone().multiplyScalar(i === 1 ? -1 : 1), rim = (k: number) => point(j, k / 6).addScaledVector(o, (0.1 + 0.05 * Math.sin(k * 2.1 + i)) * Math.sqrt(Math.max(0, 1 - (k / 6) ** 6))); for (let k = -6; k < 6; k += 1) d.quad(point(j, k / 6), point(j, (k + 1) / 6), rim(k + 1), rim(k), DIRT, DIRT, up); } }
    if (d.level === 2) return;
    // Trodden plates: irregular flat patches, darker at one side, and small stones between them.
    const whole = along(line, 0.62);
    whole.forEach(({ at, dir }, i) => {
      for (let k = -1; k <= 1; k += 1) {
        const s = (k * 0.62 + (d.random() - 0.5) * 0.35) * half, f = (d.random() - 0.5) * 0.5, o = V(at.x - dir.z * s + dir.x * f, y + 0.004 + (i % 3) * 0.0015 + (k + 1) * 0.0005, at.z + dir.x * s + dir.z * f), a0 = d.random() * TURN, n = 7, rx = (0.24 + d.random() * 0.2) * half * 0.9, rz = 0.14 + d.random() * 0.14, light = (i + k) % 2 === 0;
        if (i === 0 || i === whole.length - 1) continue;
        const ring = Array.from({ length: n }, (_, j) => { const a = a0 + (j / n) * TURN, r = 0.8 + d.random() * 0.35; const u = Math.cos(a) * rx * r, v = Math.sin(a) * rz * r; return V(o.x - dir.z * u + dir.x * v, o.y, o.z + dir.x * u + dir.z * v); });
        ring.forEach((q, j) => { const c = light ? DIRT_LIGHT : mix(DIRT, DIRT_DARK, 0.55); d.tri(o, q, ring[(j + 1) % n]!, c, c, mix(c, DIRT, 0.3), up); });
        if (d.level === 0 && d.random() < 0.3) d.anyRock(o.clone().add(V(0.1, 0, 0.12)), V(0.05, 0.035, 0.04), d.random() * 6);
      }
    });
  });
  if (crossing) for (const x of [-1, 1]) for (const z of choices.kind === 'crossroads' ? [-1, 1] : [1]) { const q = half + 0.62, o = V(x * half * 0.9, 0.028, z * half * 0.9); d.tri(o, V(x * q, 0.028, o.z), V(o.x, 0.028, z * q), DIRT, DIRT, DIRT, up); }
  for (const edge of plan.edges) {
    const spots = along(edge, 0.84);
    for (let i = 0; i < spots.length - 1; i += 1) {
      const a = spots[i]!.at, b = spots[i + 1]!.at, m = a.clone().lerp(b, 0.5), dir = b.clone().sub(a), long = dir.length(); if (long < 0.3) continue;
      d.anyRock(m, V(long * 0.52, 0.33 + d.random() * 0.1, 0.24 + d.random() * 0.04), Math.atan2(-dir.z, dir.x) + (d.random() - 0.5) * 0.16, 1);
    }
    // Grass outside the stones: a dark strip on the ground and thick tufts in two rows.
    const ground = along(edge, [0.35, 0.7, 1.4][d.level]!), dark = PLACE_ROOT, rim = tone(GRASS, 0.55);
    for (let i = 1; i < ground.length; i += 1) {
      const p = ground[i - 1]!.at, q = ground[i]!.at, a = plan.out(p), b = plan.out(q), w = (n: number) => 0.8 + 0.14 * Math.sin(n * 2.3);
      if (a.lengthSq() < 0.5 || b.lengthSq() < 0.5) continue;
      d.quad(p.clone().setY(0.012), q.clone().setY(0.012), q.clone().addScaledVector(b, w(i)).setY(0.012), p.clone().addScaledVector(a, w(i - 1)).setY(0.012), dark, rim, up);
    }
    along(edge, [0.36, 0.6, 1][d.level]!).forEach(({ at }, i) => {
      const out = plan.out(at), far = i % 2 ? 0.34 : 0.62, p = at.clone().addScaledVector(out, far + d.random() * 0.08);
      d.tuft(p, (i % 2 ? 0.44 : 0.58) + d.random() * 0.14, i % 2 ? 6 : 8, out, 2);
      if (d.level < 2 && i % 5 === 2) d.daisy(at.clone().addScaledVector(out, 0.5), 0.46, 0.12, V(0.1, 0.8, 0.6));
    });
  }
  plan.fences.forEach((line) => fence(d, line, crossing ? 1.75 : 2.1));
}

type Maker = (d: Drawing) => void;
const THINGS: Partial<Record<GroundKind, Maker>> = {
  gravel: (d) => { for (const [x, z, s, r] of [[-0.02, -0.42, 0.13, 0.4], [0.42, -0.28, 0.05, 1], [-0.52, -0.02, 0.1, 2], [0.2, 0, 0.13, 0.1], [0.6, 0, 0.12, 2.6], [-0.32, 0.18, 0.05, 1], [-0.03, 0.36, 0.09, 0.5], [0.4, 0.3, 0.07, 0.2], [-0.2, 0.5, 0.055, 1.4]] as const) d.anyRock(V(x, 0, z), V(s, s * 0.95, s * 0.72), r); },
  pebbles: (d) => { d.pebble(V(-0.5, 0, 0.02), V(0.36, 0.3, 0.3), 0.1); d.pebble(V(0.14, 0, -0.38), V(0.29, 0.31, 0.25), 0.3); d.pebble(V(0.42, 0, 0.26), V(0.32, 0.28, 0.25), -0.1); d.pebble(V(-0.24, 0, 0.62), V(0.22, 0.2, 0.18), 0); },
  'flat-stone': (d) => {
    d.rock(V(), V(1, 0.46, 0.7), 0.05, FLAT);
    d.tuft(V(-0.88, 0, 0.18), 0.52, 10, V(-0.8, 0, 0.2)); d.tuft(V(-0.8, 0, -0.2), 0.46, 7, V(-0.7, 0, -0.2)); d.tuft(V(0.98, 0, 0.12), 0.42, 9, V(0.8, 0, 0.1)); d.tuft(V(0.62, 0, 0.56), 0.24, 7, V(0.2, 0, 0.8));
    d.anyRock(V(-0.66, 0, 0.7), V(0.13, 0.09, 0.09), 0.3); d.anyRock(V(1.06, 0, 0.38), V(0.08, 0.06, 0.06), 1);
  },
  'split-rock': (d) => {
    d.rock(V(0.04, 0, -0.05), V(0.68, 1.02, 0.56), 0, SPLIT); d.rock(V(-0.38, 0, 0.36), V(0.32, 0.38, 0.26), 0.4, SPLIT); d.rock(V(0.36, 0, 0.36), V(0.34, 0.5, 0.2), -0.5, SPLIT);
    d.tuft(V(-0.72, 0, 0.12), 0.46, 11, V(-0.8, 0, 0.2)); d.tuft(V(0.78, 0, 0.1), 0.42, 10, V(0.8, 0, 0.1)); d.tuft(V(-0.04, 0, 0.6), 0.15, 5); d.anyRock(V(0.62, 0, 0.5), V(0.1, 0.08, 0.07), 0.4);
  },
  'moss-boulder': (d) => {
    const top = d.rock(V(-0.06, 0, -0.05), V(1.02, 1.12, 0.8), 0, BOULDER, undefined, 0.035); d.moss(top, V(0.02, 0, -0.04), 0.6, 0.52, 0.5);
    d.anyRock(V(0.86, 0, 0.52), V(0.28, 0.27, 0.2), 0.3); d.anyRock(V(-0.84, 0, 0.56), V(0.12, 0.09, 0.09), 1); d.anyRock(V(0.5, 0, 0.84), V(0.12, 0.08, 0.08), 2);
    for (const [x, z, h, n] of [[-1.04, 0.2, 0.62, 13], [-1.08, -0.15, 0.5, 9], [-0.74, -0.5, 0.86, 9], [-0.56, 0.7, 0.2, 6], [0.38, 0.68, 0.52, 13], [0.18, 0.76, 0.3, 8], [1.0, 0.12, 0.66, 13], [0.96, -0.24, 0.6, 9]] as const) d.tuft(V(x, 0, z), h, n, V(Math.sign(x) * 0.5, 0, 0.3));
  },
  'stone-edging': (d) => {
    for (const [x, z, w, h, k, r] of [[-1.02, 0.42, 0.42, 0.48, 0.32, 0.3], [-0.26, 0.08, 0.42, 0.5, 0.31, 0.35], [0.36, -0.16, 0.29, 0.4, 0.27, 0.1], [0.92, -0.42, 0.38, 0.52, 0.3, 0.4]] as const) d.anyRock(V(x, 0, z), V(w, h, k), r, 0.6);
    d.tuft(V(-1.3, 0, 0.34), 0.46, 11, V(-0.8, 0, 0)); d.tuft(V(-0.6, 0, 0.4), 0.32, 9, V(0.2, 0, 0.5)); d.tuft(V(0.58, 0, 0.08), 0.28, 8, V(0.2, 0, 0.6)); d.tuft(V(1.2, 0, -0.5), 0.6, 12, V(0.5, 0, -0.4)); d.tuft(V(0.02, 0, -0.3), 0.4, 7, V(0, 0, -0.6));
    for (const [x, z, s] of [[-0.42, 0.62, 0.09], [-0.2, 0.5, 0.05], [0.28, 0.26, 0.06], [0.9, 0.02, 0.07]] as const) d.anyRock(V(x, 0, z), V(s, s * 0.8, s * 0.8), x * 3);
  },
  'stone-wall': (d) => {
    // Every stone by hand, as in a real dry wall: x, foot, width, height, depth.
    const stones: [number, number, number, number, number][] = [[-1.1, 0, 0.36, 0.62, 0.34], [-0.48, 0, 0.28, 0.32, 0.32], [0.02, 0, 0.24, 0.46, 0.33], [0.46, 0, 0.22, 0.34, 0.32], [1.0, 0, 0.36, 0.42, 0.34], [-0.46, 0.3, 0.3, 0.32, 0.31], [0.44, 0.32, 0.2, 0.26, 0.31], [0.8, 0.4, 0.2, 0.26, 0.31], [1.2, 0.4, 0.22, 0.27, 0.31], [-1.02, 0.58, 0.46, 0.44, 0.35], [-0.02, 0.44, 0.24, 0.26, 0.3], [0.12, 0.6, 0.5, 0.36, 0.33], [1.02, 0.64, 0.42, 0.38, 0.33]];
    let top = (_x: number, _z: number) => 0;
    stones.forEach(([x, y, w, h, k], i) => { const t = d.anyRock(V(x, y, (d.random() - 0.5) * 0.05), V(w, h, k), (d.random() - 0.5) * 0.12, 0.6); if (i === 11) top = t; });
    d.moss(top, V(-0.1, 0, 0.04), 0.3, 0.3, 0.72);
    for (const [x, z, h, n] of [[-1.42, 0.22, 0.46, 12], [-1.2, 0.42, 0.26, 8], [-0.1, 0.42, 0.22, 8], [0.6, 0.4, 0.2, 7], [1.38, 0.2, 0.5, 13], [1.2, -0.3, 0.42, 8], [-0.9, -0.38, 0.4, 9], [0.3, -0.4, 0.34, 9]] as const) d.tuft(V(x, 0, z), h, n, V(Math.sign(x) * 0.4, 0, Math.sign(z) * 0.5));
    d.anyRock(V(-0.74, 0, 0.5), V(0.12, 0.09, 0.08), 0.6);
  },
  'timber-fence': (d) => {
    fence(d, [V(-1.35, 0, 0), V(1.35, 0, 0)], 1.35);
    for (const x of [-1.35, 0, 1.35]) { d.tuft(V(x - 0.14, 0, 0.14), 0.3, 9, V(-0.4, 0, 0.5)); d.tuft(V(x + 0.16, 0, 0.1), 0.24, 8, V(0.5, 0, 0.4)); d.tuft(V(x, 0, -0.18), 0.26, 6, V(0, 0, -0.6)); }
  },
  branch: (d) => {
    const main = [V(-1, 0.13, 0.5), V(-0.62, 0.15, 0.3), V(-0.24, 0.15, 0.12), V(0.12, 0.16, -0.04), V(0.38, 0.19, -0.3), V(0.5, 0.24, -0.62)];
    d.log(main, [0.13, 0.115, 0.1, 0.08, 0.052, 0.022], [true, true], 7); d.log([V(0.1, 0.16, -0.03), V(0.46, 0.17, -0.1), V(0.86, 0.2, -0.16), V(1.14, 0.22, -0.12)], [0.06, 0.044, 0.032, 0.014], [false, true], 3); d.log([V(-0.3, 0.17, 0.14), V(-0.26, 0.24, -0.02), V(-0.16, 0.28, -0.12)], [0.05, 0.04, 0.035], [false, true], 2);
    // The broken end: splinters around the light wood.
    for (let i = 0; i < 9; i += 1) { const a = (i / 9) * TURN, u = V(0.47, 0, 0.88), r = V(0, 1, 0).multiplyScalar(Math.sin(a) * 0.1).addScaledVector(u, Math.cos(a) * 0.1), o = main[0]!.clone().add(r), out = V(-0.88, 0, 0.47), wide = V(0, 1, 0).multiplyScalar(Math.cos(a) * 0.04).addScaledVector(u, -Math.sin(a) * 0.04); d.tri(o.clone().add(wide), o.clone().sub(wide), o.clone().addScaledVector(out, 0.07 + d.random() * 0.14).addScaledVector(r, -0.2), paint('#a55c38'), paint('#a55c38'), paint('#ffdca0'), r.clone().normalize()); }
    const up = V(0, 1, 0.12);
    for (const [x, y, z, a, s] of [[0.5, 0.24, -0.6, 1.25, 0.42], [0.47, 0.22, -0.5, 2.3, 0.34], [0.48, 0.22, -0.48, 0.4, 0.36], [1.12, 0.22, -0.12, -0.1, 0.4], [0.9, 0.2, -0.15, 0.95, 0.36], [0.92, 0.2, -0.15, -0.95, 0.38], [0.62, 0.18, -0.12, -1.1, 0.36], [0.4, 0.2, -0.32, 2.9, 0.26]] as const) d.leaf(V(x, y, z), V(Math.cos(a), 0.16, -Math.sin(a)), up, s, s * 0.3);
    d.leaf(V(0.14, 0.02, 0.46), V(1, 0.04, -0.3), up, 0.3, 0.09); d.leaf(V(0.52, 0.02, 0.6), V(1, 0.02, 0.1), up, 0.32, 0.1);
  },
  daisies: (d) => {
    for (const [x, z, h, n] of [[0, 0, 0.95, 16], [-0.3, 0.1, 0.8, 14], [0.32, 0.06, 0.82, 14], [-0.1, -0.28, 0.9, 11], [0.2, -0.24, 0.85, 11], [-0.5, 0.2, 0.52, 12], [0.54, 0.18, 0.54, 12], [0.04, 0.36, 0.5, 13], [-0.26, 0.42, 0.34, 9], [0.32, 0.42, 0.34, 9]] as const) d.tuft(V(x, 0, z), h, n, V(x, 0, z * 0.8));
    for (const [x, z, h, w] of [[-0.24, 0.4, 0.5, 0.115], [0.02, 0.42, 0.62, 0.095], [0.2, 0.52, 0.36, 0.125], [0.46, 0.26, 0.64, 0.115], [-0.42, 0.24, 0.66, 0.085], [0.06, -0.38, 0.6, 0.1], [-0.3, -0.34, 0.5, 0.1]] as const) d.daisy(V(x, 0, z), h, w, z < 0 ? V(-0.1, 0.6, -0.8) : undefined);
    d.anyRock(V(-0.44, 0, 0.56), V(0.2, 0.2, 0.14), 0.2, 0.5); d.anyRock(V(0.5, 0, 0.54), V(0.21, 0.2, 0.14), -0.1, 0.5); d.anyRock(V(0.24, 0, 0.7), V(0.14, 0.12, 0.09), 0.5, 0.5);
  },
};

type Box = SolidShape['boxes'][number];
const rail = (a: Vector3, b: Vector3): Box => ({ center: [(a.x + b.x) / 2, 0.71, (a.z + b.z) / 2], half: [a.distanceTo(b) / 2 + 0.18, 0.71, 0.18], yaw: Math.atan2(a.z - b.z, b.x - a.x) });
/** What people bump into: big stones and fences. Lanes, gravel, pebbles and flowers are walked over. */
function boxes(choices: GroundChoices): Box[] {
  switch (choices.kind) {
    case 'flat-stone': return [{ center: [0, 0.21, 0], half: [0.86, 0.21, 0.56] }];
    case 'split-rock': return [{ center: [0.02, 0.46, 0], half: [0.55, 0.46, 0.45] }];
    case 'moss-boulder': return [{ center: [-0.06, 0.5, -0.05], half: [0.85, 0.5, 0.66] }];
    case 'stone-edging': return [{ center: [-0.05, 0.22, 0], half: [1.28, 0.22, 0.24], yaw: 0.4 }];
    case 'stone-wall': return [{ center: [0, 0.5, 0], half: [1.45, 0.5, 0.32] }];
    case 'timber-fence': return [rail(V(-1.35), V(1.35))];
    default: return lane(choices).fences.flatMap((line) => { const posts = along(line, line.length > 2 ? 2.1 : 1.75); return posts.slice(1).map((post, i) => rail(posts[i]!.at, post.at)); });
  }
}

export function buildGround(choices: GroundChoices, body: string, ink: string): GeneratedBuild {
  const levels = [0, 1, 2].map((level) => {
    const d = new Drawing(dice(choices.seed + 3), level), thing = THINGS[choices.kind];
    if (thing) thing(d); else drawLane(d, choices);
    const meshes = d.meshes(body, ink);
    if (choices.scale !== 1) for (const { geometry } of meshes) geometry.scale(choices.scale, choices.scale, choices.scale);
    return meshes;
  });
  const flat = ['gravel', 'pebbles', 'branch', 'daisies'].includes(choices.kind), k = choices.scale;
  const solid = flat ? [] : boxes(choices).map((box) => ({ ...box, center: box.center.map((v) => v * k), half: box.half.map((v) => v * k) }));
  // One upright box also tells the server and the camera how big the hard part is.
  const only = solid.length === 1 && !solid[0]!.yaw && THINGS[choices.kind] ? solid[0]! : null;
  const blocks = only ? { min: only.center.map((v, i) => v - only.half[i]!) as [number, number, number], max: only.center.map((v, i) => v + only.half[i]!) as [number, number, number] } : null;
  return { levels, ...(blocks ? { blocks } : {}), solid: { positions: new Float32Array(), indices: new Uint32Array(), boxes: solid } };
}
