import { Mesh, MeshBasicMaterial, PlaneGeometry, Texture } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { DrawnFigure, drawnFigures, readSheet, type DrawingSheet } from '../src/drawings';

const sheet: DrawingSheet = { columns: 4, rows: 2, rest: [0], fps: 10, pause: [1, 1], plays: [{ name: 'a', order: [1, 2, 0] }, { name: 'b', order: [5, 6, 0] }] };
const run = (figure: DrawnFigure, seconds: number) => { for (let i = 0; i < seconds * 20; i += 1) figure.update(0.05); };

describe('a drawn figure', () => {
  it('rests, plays one movement to its end, rests again and never repeats it at once', () => {
    const shown: number[] = [], figure = new DrawnFigure(sheet, (n) => shown.push(n), () => 0);
    run(figure, 0.9); expect(shown).toEqual([0]);
    run(figure, 5);
    expect(shown.slice(0, 7)).toEqual([0, 1, 2, 0, 5, 6, 0]);
    expect(shown.slice(7, 9)).toEqual([1, 2]);
  });
  it('does not rush through what it missed while the page slept', () => {
    const shown: number[] = [], figure = new DrawnFigure({ ...sheet, rest: [0, 1, 2, 3, 4, 5, 6, 7], plays: [] }, (n) => shown.push(n));
    figure.update(60); expect(shown).toEqual([0, 2]);
  });
  it('moves the picture under the model, cells counted from the top left', () => {
    const map = new Texture(), material = new MeshBasicMaterial({ map });
    material.userData.genvrDrawings = { ...sheet, rest: [6], plays: [] };
    expect(drawnFigures(new Mesh(new PlaneGeometry(), material))).toHaveLength(1);
    expect(map.offset.toArray()).toEqual([0.5, 0.5]);
    // The renderer watches this value, not the offset: without a change here the old drawing stays on the screen.
    expect(material.alphaTest).toBeCloseTo(0.5 + 6e-6, 9);
  });
  it('ignores a broken sheet from a foreign file', () => {
    for (const bad of [null, {}, { ...sheet, columns: 0 }, { ...sheet, rest: [8] }, { ...sheet, rest: [] }, { ...sheet, fps: 0 }, { ...sheet, pause: [5, 1] }, { ...sheet, plays: [{ name: 'a', order: ['x'] }] }]) expect(readSheet(bad)).toBeNull();
  });
});
