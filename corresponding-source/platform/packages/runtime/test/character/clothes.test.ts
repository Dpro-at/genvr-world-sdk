import { describe, expect, it } from 'vitest';
import { Outfit, READY_OUTFITS } from '@genvr/contracts';
import { makeClothes } from '../../src/character/clothes.js';

type Role = 'spine' | 'neck' | 'head' | 'arm' | 'hand' | 'leg' | 'foot';
type V = [number, number, number];

/** A T-posed body of tubes on a named skeleton, each tube skinned to its first bone; a round head with eyes. */
function body(withHead = true, inward = false) {
  const bones: Array<{ role: Role; name: string; at: V }> = [
    { role: 'spine', name: 'Hips', at: [0, 1.0, 0] },
    { role: 'spine', name: 'Spine', at: [0, 1.12, 0] },
    { role: 'spine', name: 'Spine2', at: [0, 1.32, 0] },
    { role: 'neck', name: 'Neck', at: [0, 1.48, 0] },
    { role: 'head', name: 'Head', at: [0, 1.56, 0] },
    { role: 'head', name: 'LeftEye', at: [0.032, 1.64, 0.085] },
    { role: 'head', name: 'RightEye', at: [-0.032, 1.64, 0.085] },
  ];
  for (const [side, sx] of [['Left', 1], ['Right', -1]] as const) {
    bones.push(
      { role: 'arm', name: `${side}Arm`, at: [0.18 * sx, 1.42, 0] },
      { role: 'arm', name: `${side}ForeArm`, at: [0.45 * sx, 1.42, 0] },
      { role: 'hand', name: `${side}Hand`, at: [0.7 * sx, 1.42, 0] },
      { role: 'leg', name: `${side}UpLeg`, at: [0.1 * sx, 0.95, 0] },
      { role: 'leg', name: `${side}Leg`, at: [0.1 * sx, 0.52, 0] },
      { role: 'foot', name: `${side}Foot`, at: [0.1 * sx, 0.08, 0] },
    );
  }
  const keep = withHead ? bones : bones.filter((b) => b.role !== 'head');
  const at = (name: string) => keep.findIndex((b) => b.name === name);
  const positions: number[] = [], skinIndex: number[] = [], skinWeight: number[] = [], index: number[] = [];
  const tube = (from: V, to: V, r: number, bone: number) => {
    const SEG = 16, RINGS = 12, base = positions.length / 3;
    const d: V = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
    const len = Math.hypot(...d);
    const u: V = [d[0] / len, d[1] / len, d[2] / len];
    const a: V = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const p: V = [u[1] * a[2] - u[2] * a[1], u[2] * a[0] - u[0] * a[2], u[0] * a[1] - u[1] * a[0]];
    const pl = Math.hypot(...p);
    const e1: V = [p[0] / pl, p[1] / pl, p[2] / pl];
    const e2: V = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]];
    for (let k = 0; k <= RINGS; k++)
      for (let s = 0; s < SEG; s++) {
        const t = k / RINGS, ang = (s / SEG) * Math.PI * 2;
        for (let c = 0; c < 3; c++) positions.push(from[c]! + d[c]! * t + (e1[c]! * Math.cos(ang) + e2[c]! * Math.sin(ang)) * r);
        skinIndex.push(bone, 0, 0, 0);
        skinWeight.push(1, 0, 0, 0);
      }
    for (let k = 0; k < RINGS; k++)
      for (let s = 0; s < SEG; s++) {
        const q = base + k * SEG, n = base + (k + 1) * SEG, s1 = (s + 1) % SEG;
        if (inward) index.push(q + s, n + s, q + s1, q + s1, n + s, n + s1);
        else index.push(q + s, q + s1, n + s, q + s1, n + s1, n + s);
      }
  };
  tube([0, 0.95, 0], [0, 1.48, 0], 0.14, at('Spine'));
  tube([0, 1.48, 0], [0, 1.56, 0], 0.05, at('Neck'));
  for (const side of ['Left', 'Right']) {
    const b = (n: string) => keep[at(`${side}${n}`)]!.at;
    tube(b('Arm'), b('ForeArm'), 0.045, at(`${side}Arm`));
    tube(b('ForeArm'), b('Hand'), 0.04, at(`${side}ForeArm`));
    tube(b('Hand'), [b('Hand')[0] * 1.25, 1.42, 0], 0.03, at(`${side}Hand`));
    tube(b('UpLeg'), b('Leg'), 0.07, at(`${side}UpLeg`));
    tube(b('Leg'), b('Foot'), 0.05, at(`${side}Leg`));
    tube(b('Foot'), [b('Foot')[0], 0.03, 0.15], 0.04, at(`${side}Foot`));
  }
  const headStart = index.length / 3;
  if (withHead) {
    const R = 0.1, cy = 1.64, base = positions.length / 3;
    for (let la = 0; la <= 20; la++)
      for (let lo = 0; lo < 30; lo++) {
        const t = (la / 20) * Math.PI, p = (lo / 30) * Math.PI * 2;
        positions.push(Math.sin(t) * Math.sin(p) * R, cy + Math.cos(t) * R, Math.sin(t) * Math.cos(p) * R);
        skinIndex.push(at('Head'), 0, 0, 0);
        skinWeight.push(1, 0, 0, 0);
      }
    for (let la = 0; la < 20; la++)
      for (let lo = 0; lo < 30; lo++) {
        const q = base + la * 30, n = base + (la + 1) * 30, l1 = (lo + 1) % 30;
        index.push(q + lo, n + lo, q + l1, q + l1, n + lo, n + l1);
      }
  }
  return {
    input: { positions: Float32Array.from(positions), skinIndex: Uint16Array.from(skinIndex), skinWeight: Float32Array.from(skinWeight), bones: keep, index },
    headStart,
    triangles: index.length / 3,
    at,
  };
}

const outfit = (o: unknown) => Outfit.parse(o);
const hiddenCount = (h: Uint8Array) => h.reduce((n, x) => n + x, 0);

describe('clothes made from the body (board A23)', () => {
  it('makes nothing and hides nothing without an outfit', () => {
    const b = body();
    const made = makeClothes(b.input, outfit({}));
    expect(made.garments).toHaveLength(0);
    expect(hiddenCount(made.hidden)).toBe(0);
  });

  it('dresses the casual outfit: skin under it hidden, garments just outside the skin', () => {
    const b = body();
    const made = makeClothes(b.input, READY_OUTFITS.casual.outfit);
    expect(made.garments.map((g) => g.slot).sort()).toEqual(['bottom', 'shoes', 'top']);
    expect(made.missing).toHaveLength(0);
    expect(hiddenCount(made.hidden)).toBeGreaterThan(b.triangles * 0.4);
    // The head is never covered by a top.
    for (let t = b.headStart; t < b.triangles; t++) expect(made.hidden[t]).toBe(0);
    // The hoodie's torso part lies outside the torso tube (radius 0.14).
    const top = made.garments.find((g) => g.slot === 'top')!;
    let inside = 0, torso = 0;
    for (let i = 0; i < top.position.length; i += 3) {
      const y = top.position[i + 1]!;
      if (y < 1.05 || y > 1.4 || Math.abs(top.position[i]!) > 0.13) continue;
      torso++;
      if (Math.hypot(top.position[i]!, top.position[i + 2]!) < 0.14) inside++;
    }
    expect(torso).toBeGreaterThan(50);
    expect(inside).toBe(0);
    // Garments are skinned like the body: every weight sums to one.
    for (const g of made.garments)
      for (let i = 0; i < g.skinWeight.length; i += 4) expect(g.skinWeight[i]! + g.skinWeight[i + 1]! + g.skinWeight[i + 2]! + g.skinWeight[i + 3]!).toBeCloseTo(1, 4);
  });

  it('a model wound the other way round still gets its clothes outside', () => {
    const top = makeClothes(body(true, true).input, outfit({ top: { style: 'tee', color: '#ffffff' } })).garments[0]!;
    for (let i = 0; i < top.position.length; i += 3) {
      const y = top.position[i + 1]!;
      if (y > 1.05 && y < 1.4 && Math.abs(top.position[i]!) < 0.13) expect(Math.hypot(top.position[i]!, top.position[i + 2]!)).toBeGreaterThanOrEqual(0.14);
    }
  });

  it('a tee has shorter sleeves than a long-sleeve top; fit and length change the garment', () => {
    const b = body();
    const reach = (style: string, extra: object = {}) => {
      const top = makeClothes(b.input, outfit({ top: { style, color: '#ffffff', ...extra } })).garments[0]!;
      let x = 0;
      for (let i = 0; i < top.position.length; i += 3) x = Math.max(x, top.position[i]!);
      return x;
    };
    expect(reach('long-sleeve')).toBeGreaterThan(reach('tee') + 0.15);
    expect(reach('tank')).toBeLessThan(reach('tee'));
    const tight = makeClothes(b.input, outfit({ top: { style: 'tee', color: '#ffffff', fit: 'tight' } })).garments[0]!;
    const loose = makeClothes(b.input, outfit({ top: { style: 'tee', color: '#ffffff', fit: 'loose' } })).garments[0]!;
    const widest = (g: typeof tight) => {
      let r = 0;
      for (let i = 0; i < g.position.length; i += 3) if (g.position[i + 1]! > 1.1 && g.position[i + 1]! < 1.3) r = Math.max(r, Math.hypot(g.position[i]!, g.position[i + 2]!));
      return r;
    };
    expect(widest(loose)).toBeGreaterThan(widest(tight));
    expect(reach('long-sleeve', { length: 0.7 })).toBeLessThan(reach('long-sleeve'));
  });

  it('a skirt and a thobe are tubes round the legs, kept for the fit check', () => {
    const b = body();
    const skirt = makeClothes(b.input, outfit({ bottom: { style: 'skirt', color: '#222222' } }));
    expect(skirt.tubes).toHaveLength(1);
    expect(skirt.tubes[0]!.slot).toBe('bottom');
    const g = skirt.garments[skirt.tubes[0]!.garment]!;
    expect(g.position.length / 3).toBeGreaterThanOrEqual(skirt.tubes[0]!.start + skirt.tubes[0]!.seg * skirt.tubes[0]!.rings);
    const thobe = makeClothes(b.input, READY_OUTFITS.thobe.outfit);
    const long = thobe.garments.find((x) => x.slot === 'outer')!;
    let low = Infinity;
    for (let i = 1; i < long.position.length; i += 3) low = Math.min(low, long.position[i]!);
    expect(low).toBeLessThan(0.3);
    // Lower down, the cloth goes with the thighs.
    const tube = thobe.tubes[0]!;
    const last = tube.start + (tube.rings - 1) * tube.seg;
    expect(long.skinWeight[last * 4]!).toBeLessThan(0.5);
  });

  it('a hat and glasses sit on the head and follow only the head bone', () => {
    const b = body();
    const made = makeClothes(b.input, outfit({ hat: { style: 'cap', color: '#111111' }, glasses: { style: 'sunglasses', color: '#111111' } }));
    const hat = made.garments.find((g) => g.slot === 'hat')!;
    const frames = made.garments.find((g) => g.slot === 'glasses' && g.kind === 'cloth')!;
    const lens = made.garments.find((g) => g.kind === 'lens');
    expect(lens).toBeTruthy();
    for (const g of [hat, frames]) for (let i = 0; i < g.skinIndex.length; i += 4) expect(g.skinIndex[i]).toBe(b.at('Head'));
    let hatLow = Infinity, frontZ = -Infinity;
    for (let i = 1; i < hat.position.length; i += 3) hatLow = Math.min(hatLow, hat.position[i]!);
    for (let i = 2; i < frames.position.length; i += 3) frontZ = Math.max(frontZ, frames.position[i]!);
    expect(hatLow).toBeGreaterThan(1.6);
    expect(frontZ).toBeGreaterThan(0.1);
    // Hat and glasses never hide the skin.
    expect(hiddenCount(made.hidden)).toBe(0);
  });

  it('says what it could not make', () => {
    const b = body(false);
    const made = makeClothes(b.input, outfit({ hat: { style: 'beanie', color: '#111111' }, top: { style: 'tee', color: '#ffffff' } }));
    expect(made.garments.map((g) => g.slot)).toEqual(['top']);
    expect(made.missing.map((m) => m.slot)).toEqual(['hat']);
  });

  it('the outfit contract refuses a garment in the wrong slot', () => {
    expect(Outfit.safeParse({ top: { style: 'jeans', color: '#ffffff' } }).success).toBe(false);
    expect(Outfit.safeParse({ hat: { style: 'tee', color: '#ffffff' } }).success).toBe(false);
    expect(Outfit.safeParse({ glasses: { style: 'round', color: '#000000' } }).success).toBe(true);
  });
});
