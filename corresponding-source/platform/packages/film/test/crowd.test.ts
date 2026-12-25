import { describe, expect, it } from 'vitest';
import { CastGroup, actorAt, crowdAt, makeCrowd } from '../src/index.js';
const group = (patch: object = {}) => CastGroup.parse({ id: 'g', kind: 'people', name: 'Market', count: 12, looks: ['a', 'b', 'c'], act: 'walk', at: { x: 5, z: -3 }, radius: 8, seed: 7, ...patch });
const far = (p: { x: number; z: number }) => Math.hypot(p.x - 5, p.z + 3);
describe('groups in the background', () => {
  it('stands in the same places for every take, inside its ring, with mixed looks', () => {
    for (const act of ['walk', 'talk', 'sit', 'watch'] as const) {
      const a = makeCrowd(group({ act })), b = makeCrowd(group({ act }));
      expect(a.members).toHaveLength(12);
      expect(crowdAt(a, 9.37)).toEqual(crowdAt(b, 9.37));
      for (let t = 0; t < 60; t += 3) for (const p of crowdAt(a, t)) expect(far(p)).toBeLessThan(9.5);
      expect(new Set(a.members.map((m) => m.look)).size).toBe(3);
    }
  });
  it('moves without jumps and really walks', () => {
    const c = makeCrowd(group()); let before = crowdAt(c, 0), way = 0;
    for (let t = 0.1; t < 200; t += 0.1) { const now = crowdAt(c, t); now.forEach((p, i) => { const d = Math.hypot(p.x - before[i]!.x, p.z - before[i]!.z); way += d; expect(d).toBeLessThan(0.9); }); before = now; }
    expect(way / 12).toBeGreaterThan(100);
  });
  it('walks around what stands in the way', () => {
    const blocked = (x: number, z: number) => Math.abs(x - 5) < 2 && Math.abs(z + 3) < 2, c = makeCrowd(group({ count: 5 }), blocked);
    for (let t = 0; t < 120; t += 0.5) for (const p of crowdAt(c, t)) expect(Math.abs(p.x - 5) < 1.5 && Math.abs(p.z + 3) < 1.5).toBe(false);
  });
  it('lets birds fly and land, follow someone and keep away from people', () => {
    const birds = makeCrowd(group({ kind: 'animals', act: 'fly', count: 6 })); let top = 0, low = 0;
    for (let t = 0; t < 40; t += 0.25) for (const p of crowdAt(birds, t)) { top = Math.max(top, p.lift); if (!p.lift) low++; }
    expect(top).toBeGreaterThan(1); expect(low).toBeGreaterThan(50);
    const fox = makeCrowd(group({ kind: 'animals', act: 'follow', count: 1 })), p = crowdAt(fox, 3, { focus: { x: 40, z: 40 } })[0]!;
    expect(Math.hypot(p.x - 40, p.z - 40)).toBeLessThan(3);
    const rest = makeCrowd(group({ kind: 'animals', act: 'rest', count: 1 })), home = rest.members[0]!.home, moved = crowdAt(rest, 1, { keepAway: [{ x: home.x + 0.5, z: home.z }] })[0]!;
    expect(Math.hypot(moved.x - home.x - 0.5, moved.z - home.z)).toBeCloseTo(1.6);
  });
  it('moves a main character by its cues', () => {
    const cue = (c: object) => ({ id: 'c', actor: 'rima', label: 'Rima', action: 'none', start: 0, end: 4, text: '', volume: 1, ...c }), home = { x: 0, z: 0, yaw: 0 };
    const move = (a: string) => a === 'run' ? { clip: null, moves: 'run' as const } : a === 'wave' ? { clip: 'Wave', moves: null } : { clip: null, moves: null };
    expect(actorAt([], 'rima', 3, home, move)).toMatchObject({ x: 0, z: 0, clip: 'Idle' });
    expect(actorAt([cue({ at: { x: 1, z: 1 }, to: [{ x: 1, z: 21 }], action: 'run' })], 'rima', 2, home, move)).toMatchObject({ x: 1, z: 9, yaw: 0, clip: 'Run' });
    expect(actorAt([cue({ start: 1, action: 'wave' })], 'rima', 2, home, move).clip).toBe('Wave');
    expect(actorAt([cue({ text: 'Hello' })], 'rima', 2, home, move).clip).toBe('Talk');
    expect(actorAt([cue({ actor: 'omar', action: 'run' })], 'rima', 2, home, move).z).toBe(0);
  });
});
