import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { frameFov, wallpaperFrame, WallpaperStepRow, WALLPAPER_RATIO } from '../studio/wallpaper-view.js';

import { movingThings, pictureMovements, WallpaperTab } from '../studio/wallpaper-tab.js';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('a host that shows a world as a live wallpaper', () => {
  it('keeps the frame 16:9, in the middle and inside the view', () => {
    for (const [w, h] of [[735, 750], [1600, 700], [500, 900], [1024, 600]] as const) {
      const f = wallpaperFrame(w, h);
      expect(f.width / f.height).toBeCloseTo(WALLPAPER_RATIO, 6);
      expect(f.x + f.width / 2).toBeCloseTo(w / 2, 6); expect(f.y + f.height / 2).toBeCloseTo(h / 2, 6);
      expect(f.x).toBeGreaterThanOrEqual(0); expect(f.y).toBeGreaterThanOrEqual(0);
    }
  });
  it('gives the picture angle of the frame, so the desktop shows the same part', () => {
    expect(frameFov(60, 500, 500)).toBeCloseTo(60, 6);
    const half = frameFov(60, 250, 500);
    expect(Math.tan(half * Math.PI / 360) * 2).toBeCloseTo(Math.tan(Math.PI / 6), 6);
  });
  it('shows Use it only when the host can use it, and saves the world before', () => {
    const app = read('../studio/app.tsx'), api = read('../studio/api.d.ts'), chrome = read('../../../apps/web/components/studio/studio-chrome.tsx');
    expect(api).toMatch(/wallpaper\?: StudioWallpaperOptions;/); expect(api).toMatch(/setWallpaper\(/);
    expect(chrome).toContain('host.wallpaper');
    const use = app.slice(app.indexOf('useWallpaper'));
    expect(use.search(/save\w*\(/)).toBeGreaterThan(-1); expect(use.search(/save\w*\(/)).toBeLessThan(use.search(/\.use\(/));
  });
  it('shows the five steps, the open one and the done ones; without steps there is no row', () => {
    const html = renderToStaticMarkup(createElement(WallpaperStepRow, { steps: { now: 'movement', done: ['plan', 'movement'] }, onStep: () => {} }));
    expect([...html.matchAll(/aria-label="([^"]+)" title/g)].map(m => m[1])).toEqual(['Plan, done', 'Build', 'Movement', 'Agents', 'Ready']);
    expect(html.match(/aria-current="step"/g)).toHaveLength(1);
    expect(read('../studio/app.tsx')).toContain('wallpaper.steps && desktop && ready && !testing');
  });
  it('hands Depth and Frame on only when the host sent both', () => {
    const app = read('../studio/app.tsx');
    expect(app).toContain('wallpaper.depth !== undefined && wallpaper.frame !== undefined'); expect(app).toContain('movement, ...extras');
  });
  const tab = (state: object, moving: object[] = []) => renderToStaticMarkup(createElement(WallpaperTab, { state, moving, busy: false, onSet: () => {}, onMake: () => {}, onPick: () => {} } as never));
  const settings = { real: true, city: null, time: 'night', weather: 'clear', agents: true, me: false };
  it('the tab offers an ordinary world only to become a wallpaper', () => {
    const html = tab({ running: false, made: false });
    expect(html).toContain('Make it a live wallpaper'); expect(html).not.toContain('role="switch"');
  });
  it('the tab shows view, weather, people with their places and what moves', () => {
    const html = tab({ running: false, movement: 'still', depth: 'off', frame: false, settings, cities: ['Vienna'], here: 'Vienna', places: ['sit', 'sit', 'home'] }, [{ id: 'a', name: 'Cat', plays: ['breathe', 'ear'] }]);
    for (const text of ['Still', 'Depth', 'Frame', 'Here (Vienna)', 'My agents', 'Sits here (2 places)', 'Small home', 'Cat', 'breathe, ear']) expect(html).toContain(text);
    expect(html).not.toContain('Sunset');
    const own = tab({ running: false, movement: 'turns', depth: 'off', frame: false, settings: { ...settings, real: false } });
    expect(own).toContain('Sunset'); expect(own).not.toContain('Depth'); expect(own).toContain('Nothing moves by itself yet');
  });
  it('reads the movements out of a picture file and names only the things that move', () => {
    const glb = (json: object) => { const text = JSON.stringify(json), head = Buffer.alloc(20); head.writeUInt32LE(text.length, 12); return Buffer.concat([head, Buffer.from(text), Buffer.from('pixels')]).toString('base64'); };
    const asset = (id: string, json: object) => ({ id, files: [{ path: 'picture.glb', data: glb(json) }] });
    const cat = asset('local.picture.1', { materials: [{ extras: { genvrDrawings: { rest: [0], plays: [{ name: 'ear' }] } } }] }), wall = asset('local.picture.2', { materials: [{}] });
    expect(pictureMovements(cat)).toEqual(['ear']); expect(pictureMovements(wall)).toBeNull(); expect(pictureMovements({ id: 'local.picture.3', files: [{ path: 'picture.glb', data: '%%' }] })).toBeNull();
    expect(movingThings({ instances: [{ instanceId: 'i1', itemId: cat.id, name: 'Cat' }, { instanceId: 'i2', itemId: wall.id, name: 'Wall' }] }, [cat, wall])).toEqual([{ id: 'i1', name: 'Cat', plays: ['ear'] }]);
  });
});
