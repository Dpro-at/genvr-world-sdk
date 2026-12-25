import {fitLevels} from './fit.js'
import { Color, Vector3 } from 'three/webgpu';
import type { GeneratedBuild } from '../generators.js';
import { ball, dice, Sheet } from './trees.js';

/**
 * Ground plants of the Simple style: grass, crops, flowers and other low plants. One plant, or a whole square patch
 * of them (`spread` metres), so a field needs few items. Own procedural code; the same choices give the same plants.
 */
export const PLANT_KINDS = ['grass', 'tall-grass', 'lawn', 'wheat', 'corn', 'reeds', 'fern', 'clover', 'daisy', 'poppy', 'tulip', 'sunflower', 'lavender', 'bamboo', 'cactus', 'mushroom', 'pumpkin', 'lily-pad'] as const;
export type PlantKind = (typeof PLANT_KINDS)[number];
/** Dark and light tone. The colour goes to the blades, or to the petals or fruit of a plant that has them. */
export const PLANT_COLORS = {
  green: ['#2f8f3a', '#a9dc4a'], teal: ['#1c7a5c', '#7fd6a0'], gold: ['#c98a1e', '#ffdf73'], orange: ['#d9661c', '#ffb14d'], red: ['#b3202c', '#ff6a55'],
  pink: ['#d4559a', '#ffc0dc'], purple: ['#6b3fb5', '#c3a0f5'], blue: ['#2f62c9', '#9cc8ff'], white: ['#c9d6e4', '#ffffff'],
} as const;
export type PlantColor = keyof typeof PLANT_COLORS;
export interface PlantChoices { kind: PlantKind; color: PlantColor; height: number; spread: number; density: number; seed: number }

/** Plants per square metre at density 1. */
const PER_METRE: Record<PlantKind, number> = { grass: 9, 'tall-grass': 7, lawn: 200, wheat: 30, corn: 4.5, reeds: 12, fern: 1.6, clover: 45, daisy: 12, poppy: 12, tulip: 13, sunflower: 3, lavender: 6.5, bamboo: 3, cactus: 0.35, mushroom: 0.9, pumpkin: 0.8, 'lily-pad': 1.2 };
const TURN = Math.PI * 2, UP = new Vector3(0, 1, 0);
const GREEN = [new Color('#2c7f38'), new Color('#93cf45')] as const, BROWN = new Color('#7a4a2b'), YELLOW = new Color('#ffc928'), CREAM = new Color('#fff3da');

class Garden {
  readonly sheet = new Sheet();
  readonly #tone = new Color();
  constructor(public random: () => number, /** 0 near, 1 middle, 2 far. */ readonly level: number) {}
  mix(pair: readonly [Color, Color], t: number): Color { return this.#tone.copy(pair[0]).lerp(pair[1], Math.min(1, Math.max(0, t))).clone(); }
  tri(a: Vector3, b: Vector3, c: Vector3, n: Vector3, ca: Color, cb = ca, cc = cb): void { this.sheet.add(a, n, ca); this.sheet.add(b, n, cb); this.sheet.add(c, n, cc); }
  /** A bent blade, dark at the root and light at the tip. */
  blade(root: Vector3, turn: number, long: number, wide: number, bend: number, pair: readonly [Color, Color], tint = 0): Vector3 {
    const out = new Vector3(Math.cos(turn), 0, Math.sin(turn)), side = new Vector3(-out.z, 0, out.x).multiplyScalar(wide / 2);
    const at = (t: number) => root.clone().addScaledVector(out, bend * long * t * t).add(new Vector3(0, long * t * (1 - bend * bend * 0.35 * t), 0));
    const n = UP.clone().addScaledVector(out, 0.35).normalize(), dark = this.mix(pair, tint), light = this.mix(pair, 0.85 + tint), tip = at(1);
    if (this.level) this.tri(root.clone().sub(side), root.clone().add(side), tip, n, dark, dark, light);
    else {
      const mid = at(0.55), half = this.mix(pair, 0.45 + tint), a = mid.clone().addScaledVector(side, 0.8), b = mid.clone().addScaledVector(side, -0.8);
      this.tri(root.clone().sub(side), root.clone().add(side), a, n, dark, dark, half);
      this.tri(root.clone().sub(side), a, b, n, dark, half, half);
      this.tri(b, a, tip, n, half, half, light);
    }
    return tip;
  }
  /** A leaf shape around a line: two triangles, folded. */
  petal(from: Vector3, out: Vector3, long: number, wide: number, n: Vector3, dark: Color, light: Color, rounded=false): void {
    const side = out.clone().cross(n).normalize().multiplyScalar(wide / 2), tip = from.clone().addScaledVector(out, long), mid = from.clone().addScaledVector(out, long * 0.58);
    if(rounded && !this.level){
      const ridge=mid.clone().addScaledVector(n,wide*.16)
      const rim=tip.clone().addScaledVector(n,wide*.09)
      for(const sign of [-1,1]){
        const a=mid.clone().addScaledVector(side,sign),b=from.clone().lerp(rim,.88).addScaledVector(side,sign*.67)
        const tint=light.clone().multiplyScalar(sign>0?.94:1)
        this.tri(from,a,ridge,n,dark,tint,light)
        this.tri(ridge,a,b,n,light,tint,tint)
        this.tri(ridge,b,rim,n,light,tint,light)
      }
      return
    }
    this.tri(from, mid.clone().add(side), tip, n, dark, light); this.tri(from, tip, mid.clone().sub(side), n, dark, light);
  }
  /** A round body from rings: radius `r(t)` and height `y(t)` for t from 0 to 1. */
  body(at: Vector3, y: (t: number) => number, r: (t: number, turn: number) => number, steps: number, sides: number, color: (t: number, turn: number) => Color, drift=new Vector3()): void {
    const ring = (i: number, j: number) => { const t = i / steps, turn = (j / sides) * TURN, w = r(t, turn); return new Vector3(at.x + Math.cos(turn) * w, at.y + y(t), at.z + Math.sin(turn) * w).addScaledVector(drift,t); };
    for (let i = 0; i < steps; i += 1) for (let j = 0; j < sides; j += 1) {
      const a = ring(i, j), b = ring(i, j + 1), c = ring(i + 1, j + 1), d = ring(i + 1, j), n = d.clone().add(c).sub(a).sub(b).cross(b.clone().add(c).sub(a).sub(d)).normalize();
      const turn = ((j + 0.5) / sides) * TURN, out = new Vector3(Math.cos(turn), 0, Math.sin(turn));
      if (n.dot(out) < -0.01 || !Number.isFinite(n.x) || n.lengthSq() < 0.5) n.copy(out);
      const k = color((i + 0.5) / steps, turn).clone();
      this.tri(a, c, b, n, k); this.tri(a, d, c, n, k);
    }
  }
  flower(at: Vector3, petals: number, long: number, wide: number, tilt: number, pair: readonly [Color, Color], heart: Color, size: number, face: Vector3): void {
    const x = new Vector3(1, 0, 0).cross(face).normalize(); if (x.lengthSq() < 0.5) x.set(0, 0, 1);
    const z = face.clone().cross(x), count = this.level ? Math.max(4, Math.ceil(petals / 2)) : petals, w = this.level ? wide * 1.8 : wide;
    for (let i = 0; i < count; i += 1) {
      const turn = (i / count) * TURN, out = x.clone().multiplyScalar(Math.cos(turn)).addScaledVector(z, Math.sin(turn)).multiplyScalar(Math.cos(tilt)).addScaledVector(face, Math.sin(tilt)).normalize();
      this.petal(at, out, long, w, face.clone().addScaledVector(out, -tilt * 0.4).normalize(), this.mix(pair, 0.35), this.mix(pair, 0.8 + (i % 2) * 0.2),true);
    }
    if (size) ball(this.sheet, at.clone().addScaledVector(face, size * 0.25), size, heart, this.level ? 0 : 1);
  }
}

/** One plant of about its usual height at `p`; `s` is its size, the first plant is 1. */
function grow(g: Garden, kind: PlantKind, p: Vector3, s: number, pair: readonly [Color, Color]): void {
  const { random, level } = g, some = (n: number) => Math.max(1, Math.round(n / [1, 1.8, 3.5][level]!)), turn0 = random() * TURN, wide = [1, 1.5, 2.6][level]!;
  const stem = (tall: number, w = 0.03, bend = 0.12) => g.blade(p, turn0, tall * s, w * wide, bend, GREEN, 0.1);
  switch (kind) {
    case 'grass': case 'tall-grass': {
      const tall = kind === 'grass' ? 0.42 : 1.05, n = some(kind === 'grass' ? 16 : 22);
      for (let i = 0; i < n; i += 1) { const t = turn0 + (i / n) * TURN + random(), r = random() * 0.13 * s; g.blade(p.clone().add(new Vector3(Math.cos(t) * r, 0, Math.sin(t) * r)), t, tall * s * (0.6 + random() * 0.45), 0.065 * wide, 0.2 + random() * 0.5, pair, random() * 0.2); }
      return;
    }
    case 'lawn': g.blade(p, turn0, 0.13 * s * (0.75 + random() * 0.6), 0.055 * wide * (level ? 1.65:1.3), 0.3 + random() * 0.4, pair, random() * 0.25); return;
    case 'wheat': case 'reeds': {
      const reed = kind === 'reeds', tall = reed ? 1.55 : 0.85, top = g.blade(p, turn0, tall * s, 0.022 * wide, reed ? 0.05 : 0.12, reed ? GREEN : pair, 0.1);
      if (level < 2 || reed) g.blade(p, turn0 + 2, tall * 0.6 * s, 0.045 * wide, 0.45, reed ? GREEN : pair, 0);
      if (reed) { g.blade(p, turn0 + 4, tall * 0.85 * s, 0.05 * wide, 0.25, GREEN, 0.1); g.body(top.clone().add(new Vector3(0, -0.3 * s, 0)), (t) => t * 0.28 * s, (t) => Math.sin(Math.min(1, t * 1.02) * Math.PI) ** 0.35 * 0.038 * s, level ? 2 : 4, level ? 4 : 6, () => BROWN); return; }
      const out = new Vector3(Math.cos(turn0), 0, Math.sin(turn0));
      for (let i = 0; i < some(8); i += 1) { const t = i / some(8), a = turn0 + i * 2.5, way = new Vector3(Math.cos(a) * 0.55, 1, Math.sin(a) * 0.55).normalize(); g.petal(top.clone().addScaledVector(UP, (t - 0.25) * 0.2 * s).addScaledVector(out, t * 0.02), way, 0.073 * s * (level ? 1.5 : 1), 0.038 * wide, out.clone().addScaledVector(UP, 0.6).normalize(), g.mix(pair, 0.35), g.mix(pair, 1)); }
      if (!level) for (let i = 0; i < 3; i += 1) g.blade(top, turn0 + i * 2.1, 0.17 * s, 0.008, 0.2, pair, 0.4);
      return;
    }
    case 'corn': {
      const top = stem(2, 0.06, 0);
      for (let i = 0; i < some(8); i += 1) g.blade(p.clone().addScaledVector(UP, (0.25 + (i / some(8)) * 1.25) * s), turn0 + i * 2.6, 0.8 * s, 0.11 * wide, 0.75, GREEN, 0.15);
      for (let i = 0; i < some(5); i += 1) g.blade(top.clone().addScaledVector(UP, -0.05), turn0 + i * 1.3, 0.3 * s, 0.025 * wide, 0.35, pair, 0.3);
      for (const [a, y] of [[1, 0.95], [3.9, 1.15]] as const) g.body(p.clone().add(new Vector3(Math.cos(turn0 + a) * 0.08, y * s, Math.sin(turn0 + a) * 0.08)), (t) => t * 0.3 * s, (t) => Math.sin(Math.min(1, t * 0.94 + 0.05) * Math.PI) ** 0.6 * 0.06 * s, level ? 2 : 4, level ? 4 : 6, (t) => (t < 0.45 ? GREEN[1] : g.mix(pair, 0.8)));
      return;
    }
    case 'fern': {
      const n = some(9);
      for (let i = 0; i < n; i += 1) {
        const t0 = turn0 + (i / n) * TURN + random() * 0.3, out = new Vector3(Math.cos(t0), 0, Math.sin(t0)), side = new Vector3(-out.z, 0, out.x), long = (0.75 + random() * 0.25) * s, steps = level ? 4 : 9;
        const at = (t: number) => p.clone().addScaledVector(out, long * t).add(new Vector3(0, long * (1.75 * t - 1.35 * t * t), 0)), n2 = UP.clone().addScaledVector(out, 0.3).normalize();
        for (let j = 0; j < 4; j += 1) { const a = at(j / 4), b = at((j + 1) / 4), w = side.clone().multiplyScalar(0.016 * s); g.tri(a.clone().sub(w), a.clone().add(w), b, n2, GREEN[0], GREEN[0], g.mix(pair, 0.4)); }
        for (let j = 1; j <= steps; j += 1) for (const q of [-1, 1]) { const t = j / steps; g.petal(at(t * 0.95), side.clone().multiplyScalar(q).addScaledVector(out, 0.55).normalize(), 0.3 * s * Math.sin(0.35 + t * 2.6), (long / steps) * 1.5, n2, g.mix(pair, 0.1 + t * 0.4), g.mix(pair, 0.35 + t * 0.6)); }
      }
      return;
    }
    case 'clover': {
      const top = p.clone().add(new Vector3(0, (0.08 + random() * 0.07) * s, 0));
      for (let i = 0; i < 3; i += 1) { const t = turn0 + (i / 3) * TURN; g.petal(top, new Vector3(Math.cos(t), 0.12, Math.sin(t)).normalize(), (level === 2 ? 0.21 : 0.13) * s, (level === 2 ? 0.24 : 0.15) * s, UP, g.mix(pair, 0.1), g.mix(pair, 0.75)); }
      g.blade(p, turn0, top.y, 0.012 * wide, 0, GREEN);
      return;
    }
    case 'daisy': case 'poppy': case 'tulip': case 'sunflower': {
      const tall = { daisy: 0.34, poppy: 0.48, tulip: 0.42, sunflower: 1.55 }[kind], top = stem(tall * (0.85 + random() * 0.3), kind === 'sunflower' ? 0.05 : 0.022,kind==='sunflower'?0:.12);
      for (let i = 0; i < (level === 2 ? 1 : kind === 'sunflower' ? 5 : 2); i += 1) {
        if (kind === 'sunflower') { const t = turn0 + i * 2.4; g.petal(p.clone().addScaledVector(UP, (0.3 + i * 0.2) * s), new Vector3(Math.cos(t), 0.35, Math.sin(t)).normalize(), 0.34 * s, 0.24 * s, UP, GREEN[0], GREEN[1],true); }
        else g.blade(p, turn0 + 1.5 + i * 3, tall * 0.7 * s, (kind === 'tulip' ? 0.07 : 0.035) * wide, 0.4, GREEN, 0.1);
      }
      const face = kind === 'sunflower' ? new Vector3(Math.cos(turn0) * 0.9, 0.45, Math.sin(turn0) * 0.9).normalize() : new Vector3((random() - 0.5) * 0.7, 1, (random() - 0.5) * 0.7).normalize();
      if (kind === 'daisy') g.flower(top, 11, 0.12 * s, 0.062, 0.12, pair, YELLOW, 0.042 * s, face);
      if (kind === 'poppy') g.flower(top, 6, 0.14 * s, 0.17, 0.6, pair, new Color('#3a2430'), 0.034 * s, face);
      if (kind === 'tulip') g.flower(top, 6, 0.17 * s, 0.115, 1.2, pair, YELLOW, 0, face);
      if (kind === 'sunflower') { g.flower(top, 16, 0.27 * s, 0.11, 0.1, pair, BROWN, 0, face); g.flower(top.clone().addScaledVector(face, 0.02), 16, 0.22 * s, 0.1, 0.3, pair, new Color('#5a3420'), 0.115 * s, face); }
      return;
    }
    case 'lavender': for (let i = 0; i < some(10); i += 1) {
      const t = turn0 + i * 2.4, top = g.blade(p, t, 0.5 * s * (0.75 + random() * 0.35), 0.016 * wide, 0.25 + random() * 0.15, GREEN, 0.1);
      for (let j = 0; j < (level ? 3 : 7); j += 1) { const a = t + j * 2.4; g.petal(top.clone().addScaledVector(UP, (j / (level ? 3 : 7) - 0.6) * 0.2 * s), new Vector3(Math.cos(a) * 0.7, 0.8, Math.sin(a) * 0.7).normalize(), 0.065 * s, 0.045 * wide, new Vector3(Math.cos(a), 0.7, Math.sin(a)).normalize(), g.mix(pair, 0.15), g.mix(pair, 0.4 + j * 0.08)); }
    } return;
    case 'bamboo': {
      const tall = 4.2 * s * (0.8 + random() * 0.3), lean = new Vector3(Math.cos(turn0), 0, Math.sin(turn0)).multiplyScalar(0.05), joints = 8;
      const at = (t: number) => p.clone().addScaledVector(lean, t * t * tall).add(new Vector3(0, tall * t, 0));
      for (let i = 0; i < joints; i += 1) g.body(at(i / joints), (t) => (t * tall) / joints, (t) => 0.055 * s * (1 - (i / joints) * 0.45) * (t > 0.85 || t < 0.1 ? 1.16 : 1), level ? 1 : 3, level ? 4 : 6, (t) => g.mix(pair, (t < 0.34 ? 0.1 : 0.55) + i * 0.03),lean.clone().multiplyScalar(tall*(2*i+1)/(joints*joints)));
      for (let i = 0; i < some(26); i += 1) { const t = 0.42 + (i / some(26)) * 0.58, a = i * 2.4 + turn0; g.petal(at(t).add(new Vector3(Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05)), new Vector3(Math.cos(a), 0.25 - random() * 0.6, Math.sin(a)).normalize(), 0.6 * s, 0.17 * wide, UP.clone().add(new Vector3(Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5)).normalize(), GREEN[0], g.mix(GREEN, 0.6 + random() * 0.4)); }
      return;
    }
    case 'cactus': {
      const part = (at: Vector3, tall: number, r: number) => g.body(at, (t) => tall * t, (t, turn) => r * (t > 0.7 ? Math.sqrt(Math.max(0, 1 - ((t - 0.7) / 0.3) ** 2)) : 1) * (1 + 0.1 * Math.cos(turn * 8)), level ? 6 : 12, level ? 8 : 16, (t, turn) => g.mix(GREEN, 0.05 + t * 0.35 + (Math.cos(turn * 8) > 0 ? 0.3 : 0)));
      part(p, 2.1 * s, 0.24 * s);
      for (const [a, y, up] of [[0, 0.75, 0.85], [Math.PI, 1.05, 0.6]] as const) {
        const out = new Vector3(Math.cos(turn0 + a), 0, Math.sin(turn0 + a)), elbow = p.clone().addScaledVector(UP, y * s).addScaledVector(out, 0.48 * s);
        for (let i = 0; i < 4; i += 1) ball(g.sheet, p.clone().addScaledVector(UP, (y - 0.02 + i * 0.012) * s).addScaledVector(out, (0.2 + i * 0.09) * s), 0.14 * s, g.mix(GREEN, 0.25), level ? 0 : 1);
        part(elbow, up * s, 0.15 * s); g.flower(elbow.clone().addScaledVector(UP, up * s), 7, 0.1 * s, 0.07, 0.7, pair, YELLOW, 0.03, UP);
      }
      g.flower(p.clone().addScaledVector(UP, 2.08 * s), 8, 0.14 * s, 0.09, 0.65, pair, YELLOW, 0.04, UP);
      return;
    }
    case 'mushroom': for (const [x, z, k] of [[0, 0, 1], [0.2, 0.09, 0.6], [-0.13, 0.17, 0.45]]as [number, number, number][]) {
      const at = p.clone().add(new Vector3(x * s, 0, z * s)), h = 0.24 * k * s, r = 0.17 * k * s, n = level === 2 ? 4 : level ? 6 : 12;
      g.body(at, (t) => t * h * 1.1, (t) => (0.062 - 0.02 * t) * k * s, 2, n, () => CREAM);
      g.body(at.clone().addScaledVector(UP, h * 0.85), (t) => (t < 0.2 ? 0.03 * k * s * (1 - t * 5) : ((t - 0.2) / 0.8) ** 0.8 * 0.17 * k * s), (t) => (t < 0.2 ? 0.05 * k * s + (r - 0.05 * k * s) * t * 5 : r * Math.sqrt(Math.max(0, 1 - ((t - 0.2) / 0.8) ** 2))), level === 2 ? 3 : level ? 5 : 10, n, (t) => (t < 0.2 ? CREAM : g.mix(pair, t * 0.9)));
      if (!level) for (let i = 0; i < 7; i += 1) { const a = i * 2.4, q = 0.25 + (i / 7) * 0.62; ball(g.sheet, at.clone().add(new Vector3(Math.cos(a) * r * q, h * 0.85 + 0.17 * k * s * (1 - q * q) ** 0.42, Math.sin(a) * r * q)), 0.019 * k * s, CREAM, 0); }
    } return;
    case 'pumpkin': {
      const r = 0.36 * s;
      g.body(p, (t) => 0.5 * s * t - Math.max(0, t - 0.9) * 0.9 * s, (t, turn) => r * Math.sin(Math.min(1, 0.12 + t * 0.86) * Math.PI) ** 0.6 * (1 - 0.13 * Math.abs(Math.cos(turn * 4.5))), level ? 5 : 9, level ? 9 : 27, (t, turn) => g.mix(pair, 0.1 + t * 0.35 + (1 - Math.abs(Math.cos(turn * 4.5))) * 0.4));
      g.body(p.clone().addScaledVector(UP, 0.4 * s), (t) => t * 0.2 * s, (t) => (0.055 - 0.022 * t) * s, 2, 5, () => GREEN[0]);
      // Three-lobed leaves on the ground.
      for (let i = 0; i < 3; i += 1) for (const lobe of [-0.75, 0, 0.75]) {
        const a = turn0 + i * 1.9, from = p.clone().add(new Vector3(Math.cos(a) * r * 0.75, 0.05 * s, Math.sin(a) * r * 0.75));
        g.petal(from, new Vector3(Math.cos(a + lobe), 0.18, Math.sin(a + lobe)).normalize(), (lobe ? 0.2 : 0.27) * s, 0.16 * s, UP, GREEN[0], g.mix(GREEN, 0.7),true);
      }
      return;
    }
    case 'lily-pad': {
      const r = 0.36 * s, n = level ? 8 : 16, y = 0.008, middle = p.clone().setY(y);
      for (let i = 0; i < n; i += 1) { const a = turn0 + 0.35 + (i / n) * (TURN - 0.7), b = turn0 + 0.35 + ((i + 1) / n) * (TURN - 0.7); g.tri(middle, new Vector3(p.x + Math.cos(b) * r, y + 0.015, p.z + Math.sin(b) * r), new Vector3(p.x + Math.cos(a) * r, y + 0.015, p.z + Math.sin(a) * r), UP, GREEN[0], g.mix(GREEN, i % 2 ? 0.55 : 0.75)); }
      const at = middle.clone().add(new Vector3(Math.cos(turn0) * r * 0.45, 0.03, Math.sin(turn0) * r * 0.45));
      if (random() < 0.75) { g.flower(at, 10, 0.17 * s, 0.075, 0.45, pair, YELLOW, 0.03 * s, UP); if (!level) g.flower(at, 7, 0.13 * s, 0.065, 0.95, pair, YELLOW, 0, UP); }
    }
  }
}

/** Usual height of one plant in metres; `height` in the choices scales from it. */
export const PLANT_HEIGHTS: Record<PlantKind, number> = { grass: 0.42, 'tall-grass': 1.05, lawn: 0.13, wheat: 1, corn: 2.3, reeds: 1.6, fern: 0.55, clover: 0.13, daisy: 0.36, poppy: 0.55, tulip: 0.55, sunflower: 1.75, lavender: 0.55, bamboo: 4.4, cactus: 2.15, mushroom: 0.38, pumpkin: 0.6, 'lily-pad': 0.2 };

export function buildPlants(choices: PlantChoices, material: string): GeneratedBuild {
  const { kind, spread, seed } = choices, pair = PLANT_COLORS[choices.color].map((c) => new Color(c)) as [Color, Color];
  const count = Math.min(kind === 'lawn' ? 2400 : ['daisy', 'poppy', 'tulip'].includes(kind) ? 200 : 360, Math.max(1, Math.round(PER_METRE[kind] * spread * spread * choices.density))), size = choices.height / PLANT_HEIGHTS[kind];
  const side = Math.ceil(Math.sqrt(count));
  const levels = [0, 1, 2].map((level) => {
    const stems=[]
    const place = dice(seed + 3), g = new Garden(dice(seed + 11), level), skip = kind === 'lawn' ? [1, 2, 3][level]! : level === 2 && count > 30 ? 3 : 1;
    for (let i = 0; i < count; i += 1) {
      // One plant per cell of a grid, moved inside it: even, but never in rows (corn stays in rows).
      const loose = kind === 'corn' ? 0.25 : 0.95, cell = spread / side, x = (((i % side) + 0.5) / side - 0.5) * spread + (place() - 0.5) * cell * loose, z = ((Math.floor(i / side) + 0.5) / side - 0.5) * spread + (place() - 0.5) * cell * loose, big = count === 1 ? 1 : 0.8 + place() * 0.35;
      if(skip>1 && i%skip!==Math.floor(dice(seed+Math.floor(i/skip)*811)()*skip)) continue;
      g.random=dice(seed+11+i*103)
      const start=g.sheet.coordinateCount,p=new Vector3(count===1?0:x,0,count===1?0:z)
      grow(g,kind,p,size*big,pair)
      stems.push({start,end:g.sheet.coordinateCount,p,h:choices.height*big,flower:['poppy','daisy','tulip','sunflower','lavender','bamboo','corn'].includes(kind)})
    }
    const geometry=g.sheet.geometry();geometry.userData.stems=stems
    return [{geometry,material}];
  });
  fitLevels(levels,choices.height,kind==='lily-pad')
  if (kind !== 'cactus' || count > 1) return { levels };
  return { levels, blocks: { min: [-0.25 * size, 0, -0.25 * size], max: [0.25 * size, 2.1 * size, 0.25 * size] } };
}
