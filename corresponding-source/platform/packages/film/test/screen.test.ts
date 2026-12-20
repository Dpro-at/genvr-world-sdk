import { describe, expect, it } from 'vitest';
import {
  FilmSession, FILM_LOOKS, PointerFile, StepsFile, check, emptyFilm, filmClicks, frameFor, fromSeconds, mediaScreen, planZooms, pointerAt,
  readFilmFile, stepCaption, stepsToScenes, thinPointer, writeFilmFile, zoomAt, type Media, type PointerEvent,
} from '../src/index.js';

const counter = () => { let n = 0; return () => `id${++n}`; };
const laptop = { kind: 'laptop' as const, w: 1440, h: 900, orientation: 'landscape' as const };
const down = (at: number, x = 0.5, y = 0.5): PointerEvent => ({ at, x, y, kind: 'down', button: 0 });

const pointerFile = PointerFile.parse({ v: 1, device: laptop, startedAt: '2026-12-18T08:00:00Z', events: [
  { at: 0, x: 0.1, y: 0.1, kind: 'move' }, { at: 5, x: 0.11, y: 0.1, kind: 'move' }, { at: 40, x: 0.2, y: 0.2, kind: 'move' },
  down(6000, 0.3, 0.4), { at: 6100, x: 0.3, y: 0.4, kind: 'up', button: 0 },
  down(7500, 0.5, 0.4), { at: 9000, x: 0.5, y: 0.4, kind: 'scroll' },
  { at: 12000, x: 0.7, y: 0.6, kind: 'down', button: 0, agent: { id: 'a1', name: 'Sara', engine: 'Local model' } },
] });
const stepsFile = StepsFile.parse({ v: 1, startedAt: '2026-12-18T08:00:00Z', steps: [
  { from: 0, to: 5900, kind: 'page', page: { url: 'https://girru.dev/', title: 'Girru — Home' }, headings: ['Your agents'] },
  { from: 6000, to: 7400, kind: 'click', target: { role: 'button', name: 'Sign up' } },
  { from: 7500, to: 9000, kind: 'type', target: { role: 'textbox', name: 'Email' } },
  { from: 9000, to: 11500, kind: 'pause' },
  { from: 11600, to: 14000, kind: 'page', page: { url: 'https://girru.dev/inbox', title: 'Check your inbox' } },
  { from: 12000, to: 15000, kind: 'note', note: { text: 'Here you confirm your email.', agent: { id: 'a1', name: 'Sara', engine: 'Local model' } } },
] });
const recording = (id: string, seconds: number): Media => ({ id, kind: 'video', asset: `asset-${id}`, name: 'Sign up', duration: fromSeconds(seconds), camera: null, cues: [],
  screen: mediaScreen(pointerFile, stepsFile, laptop) });

describe('screen recordings (FL7)', () => {
  it('has three Screen looks of our own', () => {
    expect(FILM_LOOKS.filter((l) => l.group === 'screen').map((l) => l.id)).toEqual(['screen-app-tutorial', 'screen-website-tour', 'screen-short-post']);
  });

  it('thins moves to 30 a second and keeps every press, scroll and key', () => {
    const thin = thinPointer(pointerFile.events);
    expect(thin.filter((e) => e.kind === 'move').map((e) => e.at)).toEqual([0, 40]);
    expect(thin.filter((e) => e.kind !== 'move')).toHaveLength(5);
  });

  it('refuses typed characters in the pointer file and keeps key names and shortcuts', () => {
    const key = (k: string) => PointerFile.safeParse({ v: 1, device: laptop, startedAt: 'x', events: [{ at: 0, x: 0, y: 0, kind: 'key', key: k }] }).success;
    for (const ok of ['Enter', 'Tab', 'Escape', 'ArrowLeft', 'F12', 'Meta+S', 'Ctrl+Shift+Z', 'Shift+Tab']) expect(key(ok), ok).toBe(true);
    for (const bad of ['a', 'A', '1', ' ', '@', 'Shift+a', 'Shift+A', 'é', 'Space', 'Ctrl+Ctrl+S', 'Hyper+S']) expect(key(bad), bad).toBe(false);
  });

  it('refuses page addresses with a query or hash, or of another kind', () => {
    const page = (url: string) => StepsFile.safeParse({ v: 1, startedAt: 'x', steps: [{ from: 0, to: 1, kind: 'page', page: { url, title: 't' } }] }).success;
    for (const ok of ['https://girru.dev/inbox', 'http://127.0.0.1:3000/a', 'file:///C:/page.html']) expect(page(ok), ok).toBe(true);
    for (const bad of ['https://x.dev/?token=1', 'https://x.dev/#me', 'javascript:alert(1)', 'mailto:me@x.dev', 'not a url']) expect(page(bad), bad).toBe(false);
    expect(StepsFile.safeParse({ v: 1, startedAt: 'x', steps: [{ from: 0, to: 1, kind: 'page', headings: Array(11).fill('h') }] }).success).toBe(false);
  });

  it('refuses a pointer file from a screen of another shape and cuts what runs past the video', () => {
    const phone = { kind: 'phone' as const, w: 1080, h: 2400, orientation: 'portrait' as const };
    expect(() => mediaScreen(pointerFile, stepsFile, phone, 16)).toThrow(/1440×900 screen/);
    const short = mediaScreen(pointerFile, stepsFile, { ...laptop, w: 1920, h: 1200 }, 10);
    expect(short.pointer.every((e) => e.at <= 10_000)).toBe(true);
    expect(short.steps.map((s) => [s.from, s.to])).toEqual([[0, 5900], [6000, 7400], [7500, 9000], [9000, 10_000]]);
  });

  it('refuses a type step that carries text (the schema has no place for it)', () => {
    expect(StepsFile.safeParse({ v: 1, startedAt: 'x', steps: [{ from: 0, to: 1, kind: 'type', target: { role: 'textbox', name: 'Email' }, text: 'me@x.com' }] }).success).toBe(false);
  });
});

describe('zoom from clicks (FL7b rules)', () => {
  it('stays wide in the first 2.5 s and the last second, joins clicks under 3 s apart, and is in 0.5 s before', () => {
    const zooms = planZooms([{ at: 1, x: 0.1, y: 0.1 }, { at: 6, x: 0.3, y: 0.4 }, { at: 7.5, x: 0.5, y: 0.4 }, { at: 12, x: 0.7, y: 0.6 }, { at: 19.5, x: 0.9, y: 0.9 }], 20);
    expect(zooms).toHaveLength(2);
    expect(zooms[0]!.start).toBeCloseTo(6 - 0.5 - 0.4);
    expect(zooms[0]!.end).toBeCloseTo(7.5 + 1.5 + 0.4);
    expect(zooms[0]!.x).toBeCloseTo(0.4);
    expect(zooms[1]!.start).toBeCloseTo(12 - 0.9);
  });

  it('eases in and out and is full depth in the middle', () => {
    const zooms = [{ id: 'z', start: fromSeconds(5), end: fromSeconds(9), depth: 1.5, x: 0.2, y: 0.8, auto: true }];
    expect(zoomAt(zooms, 4.9).scale).toBe(1);
    expect(zoomAt(zooms, 5.2).scale).toBeGreaterThan(1);
    expect(zoomAt(zooms, 5.2).scale).toBeLessThan(1.5);
    expect(zoomAt(zooms, 7)).toEqual({ scale: 1.5, x: 0.2, y: 0.8 });
  });

  it('moves clicks of a trimmed clip onto the film clock', () => {
    const media = recording('r', 20);
    expect(filmClicks([{ start: fromSeconds(10), duration: fromSeconds(5), in: fromSeconds(5), media }]).map((c) => c.at)).toEqual([11, 12.5]);
  });
});

describe('pointer and frame', () => {
  it('follows the pointer, shows a press, and names the agent that drove it', () => {
    const events = thinPointer(pointerFile.events);
    const p = pointerAt(events, 12100, false)!;
    expect(p).toMatchObject({ x: 0.7, y: 0.6, agent: { name: 'Sara' } });
    expect(p.pressedAgo).toBeCloseTo(0.1);
    expect(pointerAt(events, 20, false)!.x).toBeCloseTo(0.15);
    expect(pointerAt([], 10, true)).toBeNull();
  });

  it('takes the frame from the device unless the film sets one', () => {
    expect(frameFor('auto', laptop)).toBe('laptop');
    expect(frameFor('auto', { kind: 'phone', w: 390, h: 844, orientation: 'portrait' })).toBe('phone');
    expect(frameFor('browser', laptop)).toBe('browser');
    expect(frameFor('auto', undefined)).toBe('none');
  });
});

describe('steps to scenes (FL7c)', () => {
  it('cuts at page changes, one planned shot per step, pauses join the step before', () => {
    const scenes = stepsToScenes(mediaScreen(pointerFile, stepsFile, laptop), 16);
    expect(scenes.map((s) => s.name)).toEqual(['Girru — Home', 'Check your inbox']);
    expect(scenes[0]!.shots.map((s) => s.caption)).toEqual(['Open Girru — Home', 'Click Sign up', 'Fill in Email']);
    expect(scenes[0]!.shots[2]!.to).toBeCloseTo(11.6);
    expect(scenes[0]!.shots[2]!.action).toContain('not saved');
    expect(scenes[1]!.shots.map((s) => s.caption)).toEqual(['Open Check your inbox', 'Here you confirm your email.']);
    expect(scenes[1]!.to).toBe(16);
    expect(stepCaption({ from: 0, to: 1, kind: 'pause' })).toBe('');
  });
});

describe('screen commands (MCP)', () => {
  const start = () => {
    const session = new FilmSession(emptyFilm(), counter());
    expect(session.run('media.add', { media: recording('rec', 16) })).toMatchObject({ ok: true });
    return session;
  };

  it('makes zooms from clicks, keeps hand-made ones, and undoes in one step', () => {
    const s = start();
    expect(s.run('screen.zoom.add', { start: 13.5, end: 15 })).toMatchObject({ ok: true });
    const made = s.run('screen.zoom.auto', {}) as { ok: true; result: { zooms: number; kept: number } };
    expect(made.result).toEqual({ zooms: 1, kept: 1 });
    expect(s.project.screen!.zooms.map((z) => z.auto)).toEqual([true, false]);
    expect(s.run('screen.zoom.add', { start: 6, end: 7 })).toMatchObject({ ok: false });
    s.run('edit.undo', {});
    expect(s.project.screen!.zooms).toHaveLength(1);
  });

  it('sets the pointer look and the frame, and agents see it in inspect', () => {
    const s = start();
    s.run('screen.pointer.set', { look: 'hidden', size: 2 });
    expect(s.run('screen.pointer.set', { look: 'agent' })).toMatchObject({ ok: false });
    s.run('screen.frame.set', { frame: 'browser' });
    const seen = (s.run('project.inspect', {}) as { ok: true; result: { screen: unknown; screenRecordings: unknown[] } }).result;
    expect(seen.screen).toMatchObject({ pointer: { look: 'hidden', size: 2, smooth: true }, frame: 'browser' });
    expect(seen.screenRecordings).toEqual([{ media: 'rec', name: 'Sign up', device: laptop, clicks: 3, steps: 6 }]);
  });

  it('makes scenes, planned shots and English captions from the steps, and the film still checks and saves', () => {
    const s = start();
    const r = s.run('screen.steps.apply', { media: 'rec' }) as { ok: true; result: { scenes: string[]; captions: number } };
    expect(r.ok).toBe(true);
    expect(r.result.scenes).toHaveLength(2);
    expect(r.result.captions).toBe(5);
    const scenes = s.project.scenes!;
    expect(scenes[0]!.shots).toEqual(['rec']);
    expect(scenes[0]!.plan!.every((p) => p.shot === 'rec')).toBe(true);
    const en = s.project.tracks.find((t) => t.kind === 'caption' && t.lang === 'en')!;
    expect(en.clips.map((c) => c.type === 'caption' ? c.text : '')).toContain('Click Sign up');
    expect(check(s.project)).toEqual([]);
    const back = readFilmFile(writeFilmFile(s.project, [{ id: 'asset-rec', type: 'video/mp4', bytes: new Uint8Array([1, 2, 3]) }])).project;
    expect(back.media[0]!.screen).toEqual(s.project.media[0]!.screen);
    expect(back.scenes).toEqual(s.project.scenes);
  });

  it('refuses steps for a recording without a steps file', () => {
    const s = new FilmSession(emptyFilm(), counter());
    s.run('media.add', { media: { id: 'plain', kind: 'video', asset: 'a', name: 'Plain', duration: fromSeconds(4), camera: null, cues: [] } });
    expect(s.run('screen.steps.apply', { media: 'plain' })).toMatchObject({ ok: false });
  });
});
