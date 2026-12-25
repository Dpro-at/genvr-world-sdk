import { describe, expect, it } from 'vitest';
import { FilmStart } from '@genvr/contracts';
import { FilmSession, check, chapterPlan, describe as read, emptyFilm, filmSettings, filmingWaits, fromSeconds, missingAssets, neededAssets, partLabel, partView, plannedSeconds,
  scenePreparation, sceneState, seasons, startFilm, storyParts, toSeconds, filmLength, readFilmFile, writeFilmFile, type FilmProject } from '../src/index.js';

let made = 0; const counter = () => () => `id${++made}`;
const start = (kind: 'film' | 'series', more: object = {}) => startFilm(emptyFilm(), FilmStart.parse({ ...more }), 'Rima', kind, counter());
const media = (id: string, seconds = 10) => ({ id, kind: 'video' as const, name: id, asset: `asset-${id}`, duration: fromSeconds(seconds), cues: [], camera: null });
const ok = (session: FilmSession, id: string, args: object = {}) => { const r = session.run(id, args); if (!r.ok) throw new Error(`${id}: ${r.reason}`); return r.result; };
const clips = (film: FilmProject) => film.tracks.flatMap((t) => t.clips);

describe('length, chapters, seasons', () => {
  it('makes chapters of at most ten minutes only when a film is longer than that', () => {
    expect(chapterPlan(600)).toEqual([]);
    expect(chapterPlan(7200)).toEqual(Array(12).fill(600));
    const odd = chapterPlan(3701); expect(odd).toHaveLength(7); expect(odd.reduce((a, b) => a + b)).toBe(3701); expect(Math.max(...odd)).toBeLessThanOrEqual(600);
    const short = start('film', { seconds: 300 }); expect(short.episodes).toBeUndefined(); expect(plannedSeconds(short)).toBe(300);
    const long = start('film', { seconds: 7200 });
    expect(long.episodes).toHaveLength(12); expect(long.open).toBe(long.episodes![0]!.id); expect(partLabel(long, 3)).toBe('Chapter 3'); expect(plannedSeconds(long)).toBe(7200); expect(check(long)).toEqual([]);
  });
  it('makes seasons and episodes, and an episode can go to a season', () => {
    const film = start('series', { seasons: 3, episodes: 9, seconds: 1440, episode: 'The market' });
    expect(film.episodes).toHaveLength(27); expect(film.episodes![0]!.title).toBe('The market'); expect(plannedSeconds(film)).toBe(27 * 1440); expect(partLabel(film, 10)).toBe('S2 E1'); expect(check(film)).toEqual([]);
    const s = new FilmSession(film, counter());
    ok(s, 'episode.add', { title: 'Extra', season: 2 });
    expect(seasons(s.project).map((x) => x.parts.length)).toEqual([9, 10, 9]); expect(s.project.episodes![18]!.title).toBe('Extra');
    ok(s, 'episode.set', { episode: s.project.episodes![0]!.id, season: 3 });
    expect(seasons(s.project).map((x) => x.parts.length)).toEqual([8, 10, 10]); expect(s.project.episodes!.at(-1)!.title).toBe('The market');
    ok(s, 'episode.move', { episode: s.project.episodes!.at(-1)!.id, season: 1, index: 0 }); expect(s.project.episodes![0]!.title).toBe('The market');
    expect(start('series').episodes).toHaveLength(1);
  });
  it('changes the plan without losing work', () => {
    const s = new FilmSession(start('series', { seasons: 2, episodes: 2 }), counter());
    ok(s, 'scene.add', { name: 'Late', episode: 4 });
    expect(s.run('work.plan', { seasons: 1 })).toMatchObject({ ok: false, reason: expect.stringContaining('S2 E2') });
    ok(s, 'work.plan', { episodes: 3 });
    expect(s.project.scenes![0]!.episode).toBe(5); expect(partLabel(s.project, 5)).toBe('S2 E2');
    const film = new FilmSession(start('film'), counter());
    ok(film, 'media.add', { media: media('a') }); ok(film, 'work.plan', { seconds: 3600 });
    expect(film.project.episodes).toHaveLength(6); expect(clips(film.project)).toHaveLength(1);
    ok(film, 'work.plan', { seconds: 300 }); expect(film.project.episodes).toBeUndefined(); expect(film.project.open).toBeUndefined(); expect(clips(film.project)).toHaveLength(1); expect(filmSettings(film.project).seconds).toBe(300);
    expect(film.run('work.plan', { seasons: 2 }).ok).toBe(false);
  });
});

describe('a timeline for every part', () => {
  const two = (length = 10) => { const s = new FilmSession(start('series', { episodes: 2 }), counter()); ok(s, 'media.add', { media: media('a', length) }); return s; };
  it('swaps timelines, keeps them through undo and is no undo step itself', () => {
    const s = two(), [one, second] = s.project.episodes!.map((e) => e.id), steps = s.history.past.length;
    ok(s, 'episode.open', { episode: second }); expect(clips(s.project)).toEqual([]); expect(s.history.past.length).toBe(steps); expect(s.state.playhead).toBe(0);
    ok(s, 'media.add', { media: media('b', 20) }); expect(toSeconds(filmLength(s.project))).toBe(20);
    ok(s, 'episode.open', { episode: one }); expect(clips(s.project).map((c) => c.type === 'media' && c.media)).toEqual(['a']);
    expect(check(s.project)).toEqual([]); expect(neededAssets(s.project)).toEqual(new Set(['asset-a', 'asset-b']));
    const view = partView(s.project, second!); expect(toSeconds(filmLength(view))).toBe(20); expect(check(view)).toEqual([]); expect(clips(s.project)).toHaveLength(1);
    ok(s, 'edit.undo'); expect(s.project.open).toBe(second); expect(clips(s.project)).toEqual([]);
    ok(s, 'edit.redo'); expect(toSeconds(filmLength(s.project))).toBe(20);
  });
  it('does not change a stored timeline while its part is edited', () => {
    const s = two(), [one, second] = s.project.episodes!.map((e) => e.id);
    ok(s, 'episode.open', { episode: second }); const before = s.project; ok(s, 'episode.open', { episode: one });
    ok(s, 'clip.remove', { clips: [clips(s.project)[0]!.id] });
    expect(before.episodes![0]!.timeline!.tracks.flatMap((t) => t.clips)).toHaveLength(1);
  });
  it('keeps a recording another part uses and replaces it everywhere', () => {
    const s = two(), second = s.project.episodes![1]!.id;
    ok(s, 'episode.open', { episode: second });
    expect(s.run('media.remove', { media: 'a' })).toMatchObject({ ok: false });
    ok(s, 'media.replace', { media: 'a', asset: 'new', duration: fromSeconds(4), camera: null, cues: [] });
    const waiting = s.project.episodes![0]!.timeline!.tracks.flatMap((t) => t.clips);
    expect(toSeconds(waiting[0]!.duration)).toBe(4); expect(check(s.project)).toEqual([]);
  });
  it('removes a part and opens its neighbour', () => {
    const s = two(), one = s.project.episodes![0]!.id;
    ok(s, 'scene.add', { name: 'In two', episode: 2 });
    expect(s.run('episode.remove', { episode: one }).ok).toBe(false);
    ok(s, 'episode.remove', { episode: one, confirm: true });
    expect(s.project.episodes).toHaveLength(1); expect(s.project.open).toBe(s.project.episodes![0]!.id); expect(s.project.scenes![0]!.episode).toBe(1); expect(s.project.media).toHaveLength(1); expect(check(s.project)).toEqual([]);
  });
  it('divides an older series the first time another episode opens', () => {
    const film: FilmProject = { ...emptyFilm(), settings: { ...filmSettings({}), kind: 'series' }, episodes: ['One', 'Two'].map((t) => ({ id: t, title: t, outline: '', cast: [] })) };
    const s = new FilmSession(film, counter());
    ok(s, 'media.add', { media: media('a') }); ok(s, 'media.add', { media: media('b', 6) });
    ok(s, 'scene.add', { name: 'S1', episode: 1, shots: ['a'] }); ok(s, 'scene.add', { name: 'S2', episode: 2, shots: ['b'] });
    ok(s, 'episode.open', { episode: 'Two' });
    expect(clips(s.project)).toMatchObject([{ media: 'b', start: 0 }]);
    ok(s, 'episode.open', { episode: 'One' }); expect(clips(s.project)).toMatchObject([{ media: 'a', start: 0 }]); expect(check(s.project)).toEqual([]);
  });
  it('keeps story cuts and markers with their part, and travels in a project file', () => {
    const s = two(18), [one, second] = s.project.episodes!.map((e) => e.id);
    ok(s, 'stories.set', { seconds: 15 }); ok(s, 'stories.cut', { part: 1, at: 4 }); expect(storyParts(s.project)).toHaveLength(1 + 1);
    ok(s, 'episode.open', { episode: second }); expect(filmSettings(s.project).stories).toEqual({ seconds: 15, cuts: [] });
    ok(s, 'episode.open', { episode: one }); expect(filmSettings(s.project).stories!.cuts).toHaveLength(1);
    ok(s, 'episode.open', { episode: second });
    const back = readFilmFile(writeFilmFile(s.project, [{ id: 'asset-a', type: 'video/webm', bytes: new Uint8Array([1]) }]));
    expect(back.project).toEqual(s.project); expect(missingAssets(s.project, [])).toEqual(['asset-a']);
  });
  it('refuses a damaged stored timeline', () => {
    const film = start('series', { episodes: 2 });
    film.episodes![1]!.timeline = { tracks: [{ ...film.tracks[0]!, clips: [{ id: 'x', type: 'media', media: 'gone', start: 0, duration: fromSeconds(1), in: 0, volume: 1 }] }], markers: [], draft: [] };
    expect(check(film).map((p) => p.problem).join()).toContain('missing');
    film.episodes![1]!.timeline = { tracks: 'no' } as never; expect(check(film)).not.toEqual([]);
  });
  it('stays quick with 200 episodes', () => {
    const s = new FilmSession(start('series', { seasons: 5, episodes: 40, seconds: 600 }), counter());
    for (let i = 0; i < 6; i++) { ok(s, 'episode.open', { episode: s.project.episodes![i * 30]!.id }); for (let k = 0; k < 10; k++) ok(s, 'media.add', { media: media(`m${i}-${k}`) }); }
    const from = performance.now(); for (let i = 0; i < 20; i++) ok(s, 'scene.add', { name: `S${i}`, episode: 3 });
    expect((performance.now() - from) / 20).toBeLessThan(60);
  });
});

describe('scenes: preparation, state, lines, takes', () => {
  it('goes from idea to filmed by itself', () => {
    const s = new FilmSession(start('film'), counter()), scene = ok(s, 'scene.add', { name: 'Well' }) as string;
    const now = () => s.project.scenes![0]!, state = () => sceneState(s.project, now());
    expect(state()).toBe('idea'); ok(s, 'scene.set', { scene, instructions: 'She finds it.' }); expect(state()).toBe('idea');
    ok(s, 'scene.set', { scene, place: 'Old well' }); expect(state()).toBe('preparing');
    const cast = ok(s, 'cast.add', { name: 'Rima', actor: 'player' }) as string; ok(s, 'scene.set', { scene, who: [{ cast, job: '' }] });
    const line = ok(s, 'line.write', { cast, scene, text: { en: 'Hello' } }) as string; expect(s.project.lines![0]).toMatchObject({ scene, episode: 1 });
    const plan = ok(s, 'scene.plan.add', { scene, name: 'Wide', seconds: 4, camera: 'wide' }) as string;
    expect(scenePreparation(s.project, now())).toEqual({ text: 'ready', cast: 'ready', voices: 'missing', place: 'ready', camera: 'ready' });
    ok(s, 'line.approve', { line }); expect(state()).toBe('ready');
    ok(s, 'scene.plan.add', { scene, name: 'Close', seconds: 3 }); ok(s, 'media.add', { media: media('a') }); ok(s, 'scene.shot', { scene, media: 'a' }); ok(s, 'scene.plan.set', { scene, plan, shot: 'a' });
    expect(state()).toBe('filming'); ok(s, 'scene.plan.remove', { scene, plan: now().plan![1]!.id }); expect(state()).toBe('filmed');
    ok(s, 'scene.remove', { scene, confirm: true }); expect(s.project.lines![0]!.scene).toBeUndefined();
  });
  it('lets a landscape need no people and no voices', () => {
    const s = new FilmSession(start('film'), counter()), scene = ok(s, 'scene.add', { name: 'Sea', place: 'Coast', instructions: 'Waves.', skip: ['cast', 'voices'] }) as string;
    ok(s, 'scene.plan.add', { scene, name: 'Wide', seconds: 4, camera: 'drone' }); expect(sceneState(s.project, s.project.scenes![0]!)).toBe('ready');
  });
  it('keeps the earlier takes of a shot and goes back to one', () => {
    const s = new FilmSession(start('film'), counter()); ok(s, 'media.add', { media: media('a') });
    ok(s, 'media.replace', { media: 'a', asset: 'second', duration: fromSeconds(8), camera: null, cues: [] });
    expect(s.project.media[0]).toMatchObject({ asset: 'second', take: 2, takes: [{ take: 1, asset: 'asset-a' }] }); expect(neededAssets(s.project)).toEqual(new Set(['second', 'asset-a']));
    ok(s, 'shot.take', { media: 'a', take: 1 }); expect(s.project.media[0]).toMatchObject({ asset: 'asset-a', take: 1, takes: [{ take: 2 }] });
    ok(s, 'media.replace', { media: 'a', asset: 'third', duration: fromSeconds(8), camera: null, cues: [] }); expect(s.project.media[0]).toMatchObject({ take: 3 });
    ok(s, 'shot.take.remove', { media: 'a', take: 2 }); expect(s.project.media[0]!.takes!.map((t) => t.take)).toEqual([1]);
  });
  it('allows sixty scenes in each part', () => {
    const s = new FilmSession(start('series', { episodes: 2 }), counter()); for (let i = 0; i < 60; i++) ok(s, 'scene.add', { name: `S${i}` });
    expect(s.run('scene.add', { name: 'More' }).ok).toBe(false); ok(s, 'scene.add', { name: 'More', episode: 2 });
    expect(s.run('scene.set', { scene: s.project.scenes!.at(-1)!.id, episode: 1 }).ok).toBe(false);
  });
  it('waits for the owner before filming when asked to', () => {
    const s = new FilmSession(start('film'), counter()); ok(s, 'director.start', { idea: 'A well', kind: 'film', episodes: 1, minutes: 120, autonomy: 'before_filming' }); ok(s, 'director.claim', { agent: 'Rami' });
    expect(filmingWaits(s.project)).toContain('owner'); ok(s, 'director.step', { label: 'Scenes written', op: 'prepared', state: 'done' });
    expect(s.project.director!.status).toBe('paused'); ok(s, 'director.approve', { step: s.project.director!.steps[0]!.id }); expect(filmingWaits(s.project)).toBeNull();
  });
  it('tells agents the parts, the states and the takes', () => {
    const s = new FilmSession(start('series', { seasons: 2, episodes: 2, seconds: 600 }), counter()); ok(s, 'scene.add', { name: 'A', episode: 3 });
    expect(read(s.project)).toMatchObject({ planned: 2400, scenes: [{ state: 'idea' }], episodes: [{ number: 1, label: 'S1 E1', open: true }, {}, { label: 'S2 E1', scenes: 1 }, {}] });
    expect(() => s.list()).not.toThrow();
  });
});
