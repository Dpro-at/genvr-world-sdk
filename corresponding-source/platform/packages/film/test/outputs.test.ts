import { describe, expect, it } from 'vitest';
import { FILM_LANGUAGES, FilmStart } from '@genvr/contracts';
import { FilmSession, check, describe as read, emptyFilm, fileTitle, fillView, filmSettings, frameView, fromSeconds, outputSizes, shapeOf, startFilm, storyParts, toSeconds, videoSize, type FilmProject } from '../src/index.js';

const counter = () => { let n = 0; return () => `id${++n}`; };
/** A film with one recording per length, one after another. */
function shots(...lengths: number[]): FilmProject {
  const film = emptyFilm(); let start = 0;
  lengths.forEach((seconds, i) => {
    film.media.push({ id: `m${i}`, kind: 'video', name: `Shot ${i}`, asset: `a${i}`, duration: fromSeconds(seconds), cues: [], camera: null } as unknown as FilmProject['media'][number]);
    film.tracks[0]!.clips.push({ id: `c${i}`, type: 'media', media: `m${i}`, start: fromSeconds(start), duration: fromSeconds(seconds), in: 0, volume: 1 } as unknown as FilmProject['tracks'][number]['clips'][number]);
    start += seconds;
  });
  expect(check(film)).toEqual([]);
  return film;
}
const seconds = (film: FilmProject) => storyParts(film).map((p) => toSeconds(p.end - p.start));

describe('video sizes', () => {
  it('lists the main size first and the others in the same quality, 4K tall included', () => {
    const session = new FilmSession(emptyFilm(), counter());
    expect(outputSizes(session.project)).toEqual([{ shape: 'wide', width: 1920, height: 1080, main: true }]);
    expect(session.run('project.sizes', { main: 'wide', more: ['tall', 'square', 'wide'], quality: '4k' })).toMatchObject({ ok: true });
    expect(outputSizes(session.project).map((s) => [s.shape, s.width, s.height, s.main])).toEqual([['wide', 3840, 2160, true], ['tall', 2160, 3840, false], ['square', 2160, 2160, false]]);
    expect(session.run('project.sizes', { main: 'tall' })).toMatchObject({ ok: true });
    expect(session.project.size).toEqual({ width: 2160, height: 3840 });
    expect(check(session.project)).toEqual([]);
    expect(session.run('edit.undo', {})).toMatchObject({ ok: true });
    expect(outputSizes(session.project)).toHaveLength(3);
  });
  it('knows each shape in each quality and leaves other sizes unnamed', () => {
    for (const shape of ['wide', 'tall', 'square', 'portrait', 'cinema'] as const) for (const q of ['hd', 'fullhd', '4k'] as const) expect(shapeOf(videoSize(shape, q))).toBe(shape);
    expect(shapeOf({ width: 1440, height: 900 })).toBeNull();
  });
  it('fills the other frame, follows the framing of the film and of one shot, and leaves unlisted sizes alone', () => {
    const session = new FilmSession(shots(4, 4), counter()), tall = videoSize('tall');
    expect(frameView(session.project, tall)).toBeNull();
    session.run('project.sizes', { main: 'wide', more: ['tall'] });
    expect(frameView(session.project, session.project.size)).toBeNull();
    const middle = frameView(session.project, tall)!;
    expect(middle.height).toBeCloseTo(1920); expect(middle.width).toBeCloseTo(3413.33, 1); expect(Math.abs(middle.x)).toBe(0);
    expect(session.run('size.framing', { size: 'tall', x: 1 })).toMatchObject({ ok: true });
    // The right edge of the picture lies on the right edge of the frame.
    const right = frameView(session.project, tall)!;
    expect(right.x + right.width / 2).toBeCloseTo(tall.width / 2);
    expect(session.run('size.framing', { size: 'tall', clip: 'c1', x: -1, zoom: 2 })).toMatchObject({ ok: true });
    expect(frameView(session.project, tall, 'c0')).toEqual(right);
    expect(frameView(session.project, tall, 'c1')!.x).toBeGreaterThan(0);
    expect(session.run('size.framing', { size: 'tall', clip: 'c1', reset: true })).toMatchObject({ ok: true });
    expect(frameView(session.project, tall, 'c1')).toEqual(right);
    expect(session.run('size.framing', { size: 'square', x: 0 })).toMatchObject({ ok: false });
    expect(session.run('size.framing', { size: 'tall', clip: 'nope', x: 0 })).toMatchObject({ ok: false });
  });
});

describe('a new main shape', () => {
  it('lets whole recordings fill it, and keeps them uncropped in the shape they were recorded in', () => {
    const session = new FilmSession(shots(4, 4), counter()), wide = { width: 1920, height: 1080 };
    session.run('clip.transform', { clip: 'c1', scale: 0.5 });
    session.run('project.sizes', { main: 'tall', more: ['wide'] });
    const [a, b] = session.project.tracks[0]!.clips as Array<{ id: string; fill?: boolean }>;
    expect([a!.fill, b!.fill]).toEqual([true, undefined]);
    expect(fillView(session.project, videoSize('tall'), wide, 'c0').height).toBe(1920);
    expect(fillView(session.project, wide, wide, 'c0')).toMatchObject({ width: 1920, height: 1080 });
    session.run('size.framing', { size: 'wide', zoom: 2 });
    expect(fillView(session.project, wide, wide, 'c0').width).toBe(3840);
    expect(session.run('clip.fill', { clip: 'c0', on: false })).toMatchObject({ ok: true });
    expect(check(session.project)).toEqual([]);
  });
});

describe('stories', () => {
  it('cuts at the allowed length and leaves the rest as the last part', () => {
    const session = new FilmSession(shots(54), counter());
    expect(storyParts(session.project)).toEqual([]);
    session.run('stories.set', { seconds: 15 });
    expect(seconds(session.project)).toEqual([15, 15, 15, 9]);
    session.run('stories.set', { seconds: 60 });
    expect(seconds(session.project)).toEqual([54]);
    session.run('stories.set', { seconds: null });
    expect(filmSettings(session.project).stories).toBeUndefined();
  });
  it('prefers a shot change near the end of a part', () => {
    const session = new FilmSession(shots(5, 8, 10, 7), counter());
    session.run('stories.set', { seconds: 15 });
    expect(seconds(session.project)).toEqual([13, 15, 2]);
  });
  it('moves a cut, keeps the others in range and gives a cut back', () => {
    const session = new FilmSession(shots(54), counter());
    session.run('stories.set', { seconds: 15 });
    expect(session.run('stories.cut', { part: 1, at: 10 })).toMatchObject({ ok: true });
    expect(seconds(session.project)).toEqual([10, 15, 15, 14]);
    expect(session.run('stories.cut', { part: 2, at: 20 })).toMatchObject({ ok: true });
    expect(session.run('stories.cut', { part: 1, at: 12 })).toMatchObject({ ok: true });
    expect(seconds(session.project)).toEqual([12, 8, 15, 15, 4]);
    expect(read(session.project).storyParts[1]).toEqual({ part: 2, start: 12, end: 20, moved: true });
    expect(session.run('stories.cut', { part: 1, at: null })).toMatchObject({ ok: true });
    expect(seconds(session.project)[0]).toBe(15);
    for (const bad of [{ part: 1, at: 16 }, { part: 1, at: 0.5 }, { part: 5, at: 53 }, { part: 9, at: 1 }]) expect(session.run('stories.cut', bad)).toMatchObject({ ok: false });
    expect(storyParts(session.project).every((p) => p.end > p.start)).toBe(true);
  });
});

describe('starting a film', () => {
  it('puts the choices of New film and New series into the film', () => {
    const film = startFilm(emptyFilm(), FilmStart.parse({ purpose: 'stories', sizes: ['tall', 'wide'], look: 'clay' }), 'Opening week', 'film', counter());
    expect(check(film)).toEqual([]);
    expect(film.size).toEqual({ width: 1080, height: 1920 });
    expect(filmSettings(film)).toMatchObject({ kind: 'film', name: 'Opening week', look: 'clay', moreSizes: [{ shape: 'wide' }], stories: { seconds: 15, cuts: [] }, caption: { size: 'large' } });
    const series = startFilm(emptyFilm(), FilmStart.parse({ episode: 'The first robot' }), 'Rima', 'series', counter());
    expect(check(series)).toEqual([]);
    expect(series.episodes).toMatchObject([{ title: 'The first robot' }]);
    expect(filmSettings(series).stories).toBeUndefined();
    expect(FilmStart.safeParse({ sizes: ['tall', 'tall'] }).success).toBe(false);
    expect(FilmStart.safeParse({ sizes: [] }).success).toBe(false);
  });
  it('makes a safe file name in any language', () => {
    expect(fileTitle('Opening week: day/1')).toBe('Opening-week-day-1');
    expect(fileTitle('أسبوع الافتتاح')).toBe('أسبوع-الافتتاح');
    expect(fileTitle('../..')).toBe('film');
  });
});

describe('languages at the start', () => {
  const all = FILM_LANGUAGES.map((l) => ({ lang: l.code, level: 'text' as const }));
  it('puts the chosen languages into the film, the main one first', () => {
    const film = startFilm(emptyFilm(), FilmStart.parse({ languages: [{ lang: 'ar', level: 'text_voice' }, { lang: 'en', level: 'text' }] }), 'Rima', 'series', counter());
    expect(filmSettings(film).languages).toEqual([{ lang: 'ar', level: 'text_voice' }, { lang: 'en', level: 'text' }]); expect(check(film)).toEqual([]);
    expect(FilmStart.safeParse({ languages: [all[0], all[0]] }).success).toBe(false); expect(FilmStart.safeParse({ languages: [{ lang: 'xx', level: 'text' }] }).success).toBe(false);
  });
  it('has room for captions in every language beside the titles', () => {
    const session = new FilmSession(startFilm(emptyFilm(), FilmStart.parse({ languages: all }), 'Rima', 'film', counter()), counter());
    for (let i = 1; i < 8; i++) expect(session.run('track.add', { kind: 'caption' }).ok).toBe(true);
    for (const l of all) expect(session.run('subtitles.set', { lang: l.lang, name: l.lang, lines: [{ start: 0, end: 1, text: 'x' }], show: false })).toMatchObject({ ok: true });
    expect(session.run('track.add', { kind: 'caption' }).ok).toBe(false); expect(check(session.project)).toEqual([]);
  });
});
