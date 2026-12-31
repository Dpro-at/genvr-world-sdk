import { describe, expect, it } from 'vitest';
import { DRAWN_EFFECTS, EFFECT_IDS, EFFECT_MENU_IDS, FilmSession, drawnProgress, drawnShapes, effectParams, emptyFilm, fromSeconds, isDrawnEffect, paintShapes, shade, waveAt } from '../src/index.js';

const film = () => {
  let n = 0;
  const f = new FilmSession(emptyFilm(), () => `id${++n}`);
  f.run('media.add', { media: { id: 'a', kind: 'video', asset: 'x', name: 'A', duration: fromSeconds(6), camera: null, cues: [] } });
  return f;
};

describe('drawn action effects', () => {
  it('depend only on their settings and the progress, and change with the seed', () => {
    for (const effect of DRAWN_EFFECTS) {
      const p = effectParams(effect);
      expect(drawnShapes(effect, p, 0.4, 16 / 9)).toEqual(drawnShapes(effect, p, 0.4, 16 / 9));
      expect(drawnShapes(effect, { ...p, seed: 2 }, 0.4, 16 / 9)).not.toEqual(drawnShapes(effect, p, 0.4, 16 / 9));
    }
  });
  it('hold only real numbers, start at once and are gone at the end, at the ends of every setting', () => {
    for (const effect of DRAWN_EFFECTS) for (const count of [1, 60]) {
      const p = { ...effectParams(effect), ...(effect === 'sparks' || effect === 'dust' ? { count } : {}) };
      expect(drawnShapes(effect, p, 0.05, 1).length).toBeGreaterThan(0);
      expect(drawnShapes(effect, p, 1, 1)).toEqual([]);
      for (let u = 0; u < 1; u += 0.03) for (const s of drawnShapes(effect, p, u, 1)) {
        expect([...s.points, ...(s.hole ?? [])].flat().every(Number.isFinite)).toBe(true);
        expect(s.alpha).toBeGreaterThanOrEqual(0); expect(s.color).toMatch(/^#[0-9a-f]{6}$/i);
      }
    }
  });
  it('are placed by the frame height, so a circle stays round in every frame', () => {
    const p = effectParams('impact_wave', { x: 0.5, y: 0.5 }), box = (aspect: number) => {
      const pts = drawnShapes('impact_wave', p, 0.5, aspect).find((s) => s.hole)!.points, xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
      return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), cx: (Math.max(...xs) + Math.min(...xs)) / 2 };
    };
    for (const aspect of [16 / 9, 9 / 16, 1]) { const b = box(aspect); expect(b.w).toBeCloseTo(b.h, 2); expect(b.cx).toBeCloseTo(aspect / 2, 2); }
  });
  it('the slash follows its direction; the wave grows and its bend fades', () => {
    const wide = (angle: number) => {
      const pts = drawnShapes('slash', effectParams('slash', { angle, curve: 0 }), 0.2, 1)[1]!.points, xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
      return (Math.max(...xs) - Math.min(...xs)) / (Math.max(...ys) - Math.min(...ys));
    };
    expect(wide(0)).toBeGreaterThan(3); expect(wide(90)).toBeLessThan(1 / 3);
    const p = effectParams('impact_wave');
    expect(waveAt(p, 0.6).radius).toBeGreaterThan(waveAt(p, 0.1).radius);
    expect(waveAt(p, 0.9).strength).toBeLessThan(waveAt(p, 0.1).strength);
  });
  it('dust is drawn on twos, quick effects on every film frame', () => {
    expect(drawnProgress('dust', 0.05, 1)).toBe(drawnProgress('dust', 0.01, 1));
    expect(drawnProgress('slash', 0.05, 0.4)).toBeGreaterThan(drawnProgress('slash', 0.01, 0.4));
    expect(drawnProgress('slash', 5, 0.4)).toBe(1);
  });
  it('are layers of their own length, not clip effects, and stay out of the menus', () => {
    const f = film();
    expect(f.run('adjustment.add', { effect: 'slash', start: 1 })).toMatchObject({ ok: true });
    expect(f.run('adjustment.add', { effect: 'dust', start: 2, duration: 2 })).toMatchObject({ ok: true });
    expect(f.run('adjustment.add', { effect: 'vignette', start: 4 })).toMatchObject({ ok: true });
    const fx = f.project.tracks.filter((t) => t.kind === 'effect').flatMap((t) => t.clips);
    expect(fx.map((c) => c.duration)).toEqual([fromSeconds(0.4), fromSeconds(2), fromSeconds(3)]);
    const clip = f.project.tracks.find((t) => t.kind === 'picture')!.clips[0]!.id;
    expect(f.run('effect.add', { clip, effect: 'sparks' })).toMatchObject({ ok: false, reason: expect.stringContaining('adjustment.add') });
    expect(EFFECT_MENU_IDS.some(isDrawnEffect)).toBe(false); expect(EFFECT_IDS.filter(isDrawnEffect)).toEqual([...DRAWN_EFFECTS]);
  });
  it('paints holes and erased parts, and leaves the pen as it was', () => {
    const log: string[] = [], pen = { fillStyle: '', globalAlpha: 0.3, globalCompositeOperation: 'source-over', beginPath() {}, moveTo() {}, lineTo() {}, closePath() {},
      fill(rule: string) { log.push(`${this.globalCompositeOperation} ${rule}`); } };
    const square: [number, number][] = [[0, 0], [1, 0], [1, 1]];
    paintShapes(pen as never, [{ points: square, hole: square, color: '#ffffff', alpha: 1 }, { points: square, color: '#000000', alpha: 1, erase: true }], 100);
    expect(log).toEqual(['source-over evenodd', 'destination-out nonzero']); expect(pen).toMatchObject({ globalAlpha: 1, globalCompositeOperation: 'source-over' });
    expect(shade('#000000', 1)).toBe('#ffffff');
  });
});
