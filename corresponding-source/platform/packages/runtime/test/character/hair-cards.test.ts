import { describe, expect, it } from 'vitest';
import { HairDo } from '@genvr/contracts';
import { hairCards, hairlineV, ownHairMaterials } from '../../src/character/hair-cards.js';

/** A round head (radius 0.1 m at 1.6 m) on a Head bone, with two eye bones. */
function head() {
  const positions: number[] = [];
  const R = 0.1, cy = 1.6;
  for (let la = 0; la <= 40; la++)
    for (let lo = 0; lo < 60; lo++) {
      const t = (la / 40) * Math.PI, p = (lo / 60) * Math.PI * 2;
      positions.push(Math.sin(t) * Math.sin(p) * R, cy + Math.cos(t) * R, Math.sin(t) * Math.cos(p) * R);
    }
  const count = positions.length / 3;
  const skinIndex = new Uint16Array(count * 4).fill(0);
  const skinWeight = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    skinIndex[i * 4] = 1;
    skinWeight[i * 4] = 1;
  }
  const bones = [
    { role: 'spine' as const, name: 'Hips', at: [0, 1, 0] as const },
    { role: 'head' as const, name: 'Head', at: [0, 1.52, 0] as const },
    { role: 'head' as const, name: 'LeftEye', at: [0.032, 1.6, 0.085] as const },
    { role: 'head' as const, name: 'RightEye', at: [-0.032, 1.6, 0.085] as const },
  ];
  return { positions: Float32Array.from(positions), skinIndex, skinWeight, bones, R, cy };
}

const outside = (p: Float32Array, cy: number, r: number) => {
  let min = Infinity;
  for (let i = 0; i < p.length; i += 3) min = Math.min(min, Math.hypot(p[i]!, p[i + 1]! - cy, p[i + 2]!));
  return min >= r * 0.97;
};

describe('hair cards (board A22)', () => {
  it('grows nothing for the body\'s own hair', () => {
    const h = head();
    const cards = hairCards(h, HairDo.parse({}), '#3b2a20')!;
    expect(cards.cards).toBeNull();
    expect(cards.cords).toBeNull();
  });
  it('grows short hair on the scalp, outside the head, coloured', () => {
    const h = head();
    const cards = hairCards(h, HairDo.parse({ style: 'short' }), '#3b2a20')!.cards!;
    expect(cards.index.length).toBeGreaterThan(1000);
    expect(outside(cards.position, h.cy, h.R)).toBe(true);
    // Nothing hangs over the face (below the brows, in front).
    for (let i = 0; i < cards.position.length; i += 3)
      if (cards.position[i + 2]! > 0.07 && Math.abs(cards.position[i]!) < 0.04) expect(cards.position[i + 1]!).toBeGreaterThan(1.6 + 0.0);
    // Linear colour of #3b2a20 at the roots.
    expect(cards.color[0]).toBeCloseTo(0.0437, 2);
  });
  it('long hair reaches below the chin; lighter tips change the tip colour', () => {
    const h = head();
    const long = hairCards(h, HairDo.parse({ style: 'long', tips: 1 }), '#3b2a20')!.cards!;
    let low = Infinity;
    for (let i = 1; i < long.position.length; i += 3) low = Math.min(low, long.position[i]!);
    expect(low).toBeLessThan(h.cy - h.R);
    const colors = new Set<number>();
    for (let i = 0; i < long.color.length; i += 3) colors.add(Math.round(long.color[i]! * 100));
    expect(Math.max(...colors)).toBeGreaterThan(20);
    const short = hairCards(h, HairDo.parse({ style: 'long', length: 0.5 }), '#3b2a20')!.cards!;
    let lowShort = Infinity;
    for (let i = 1; i < short.position.length; i += 3) lowShort = Math.min(lowShort, short.position[i]!);
    expect(lowShort).toBeGreaterThan(low);
  });
  it('braids are cords; brows and beard grow on the face', () => {
    const h = head();
    expect(hairCards(h, HairDo.parse({ style: 'braids' }), '#222222')!.cords!.index.length).toBeGreaterThan(1000);
    const brows = hairCards(h, HairDo.parse({ brows: 'thick' }), '#222222')!.cards!;
    for (let i = 0; i < brows.position.length; i += 3) {
      expect(brows.position[i + 2]!).toBeGreaterThan(0.05);
      expect(brows.position[i + 1]!).toBeGreaterThan(1.6);
    }
    const beard = hairCards(h, HairDo.parse({ beard: 'full' }), '#222222')!.cards!;
    let top = -Infinity;
    for (let i = 1; i < beard.position.length; i += 3) top = Math.max(top, beard.position[i]!);
    expect(top).toBeLessThan(1.6);
  });
  it('the hairline sits higher at the front than at the back', () => {
    expect(hairlineV([0, 0, 1])).toBeGreaterThan(hairlineV([0, 0, -1]));
  });
  it('a body without a head grows nothing', () => {
    const h = head();
    expect(hairCards({ ...h, bones: h.bones.map((b) => ({ ...b, role: 'spine' as const })) }, HairDo.parse({ style: 'short' }), '#000000')).toBeNull();
  });
  it('finds the body\'s own hair by name, or by sitting on the head above the eyes without eyes', () => {
    const h = head();
    const count = h.positions.length / 3;
    // Material 1: the upper half of the head (own hair); material 0: everything else, plus a body part below.
    const upper: number[] = [], rest: number[] = [];
    for (let i = 0; i < count; i++) (h.positions[i * 3 + 1]! > 1.62 ? upper : rest).push(i);
    const index = [...rest, ...upper];
    const groups = [{ start: 0, count: rest.length, materialIndex: 0 }, { start: rest.length, count: upper.length, materialIndex: 1 }];
    expect([...ownHairMaterials(h, groups, index, ['', ''])]).toEqual([1]);
    expect([...ownHairMaterials(h, groups, index, ['Skin', 'Hair'])]).toEqual([1]);
    expect([...ownHairMaterials(h, [{ start: 0, count: index.length, materialIndex: 0 }], index, [''])]).toEqual([]);
  });
});
