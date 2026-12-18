import { expect, it } from 'vitest';
import { FilmSession, check, describe as describeFilm, emptyFilm, fromSeconds, neededAssets, type Media } from '../src/index.js';

it('a picture shot keeps its picture, joins a scene and fills a planned shot in one step', () => {
  let n = 0;
  const s = new FilmSession(emptyFilm(), () => `id-${++n}`);
  const added = s.run('scene.add', { name: 'Campfire' }), scene = (added.ok ? added.result : '') as string;
  const planned = s.run('scene.plan.add', { scene, name: 'Stars over the fire', seconds: 4 }), plan = (planned.ok ? planned.result : '') as string;
  const media: Media = { id: 'pic', kind: 'video', asset: 'baked', name: 'Stars', duration: fromSeconds(4), camera: null, cues: [], picture: { asset: 'still', move: 'in' } };
  const done = s.batch([
    { id: 'media.add', args: { media } },
    { id: 'scene.shot', args: { scene, media: 'pic' } },
    { id: 'scene.plan.set', args: { scene, plan, shot: 'pic' } },
  ], { label: 'Picture shot Stars', atomic: true });
  expect(done.ok).toBe(true);
  expect(check(s.project)).toEqual([]);
  // The still picture stays with the film, next to the made shot.
  expect([...neededAssets(s.project)].sort()).toEqual(['baked', 'still']);
  expect(s.project.scenes![0]!.plan![0]!.shot).toBe('pic');
  expect((describeFilm(s.project).media as Array<{ picture?: string }>)[0]!.picture).toBe('in');
  s.run('edit.undo');
  expect(s.project.media).toEqual([]);
  expect(s.project.scenes![0]!.plan![0]!.shot).toBeUndefined();
});

it('refuses an unknown camera move', () => {
  const s = new FilmSession(emptyFilm(), () => 'x');
  const media = { id: 'pic', kind: 'video', asset: 'baked', name: 'Stars', duration: fromSeconds(4), camera: null, cues: [], picture: { asset: 'still', move: 'spin' } };
  expect(s.run('media.add', { media }).ok).toBe(false);
});

it('a director run keeps its category, world, look and skill (FL3b)', () => {
  const s = new FilmSession(emptyFilm(), () => 'run');
  const r = s.run('director.start', { idea: 'Fractions with pizza', kind: 'film', episodes: 1, minutes: 3, autonomy: 'each', category: 'lesson', world: 'none', look: 'learn-whiteboard', skill: 'explainer' });
  expect(r.ok).toBe(true);
  expect(s.project.director).toMatchObject({ category: 'lesson', world: 'none', look: 'learn-whiteboard', skill: 'explainer' });
  expect(s.run('director.stop', {}).ok).toBe(true);
  expect(s.run('director.start', { idea: 'x', kind: 'film', episodes: 1, minutes: 1, autonomy: 'auto', category: 'podcast' }).ok).toBe(false);
  // Older runs without these fields stay valid.
  expect(s.run('director.start', { idea: 'x', kind: 'film', episodes: 1, minutes: 1, autonomy: 'auto' }).ok).toBe(true);
  expect(check(s.project)).toEqual([]);
});
