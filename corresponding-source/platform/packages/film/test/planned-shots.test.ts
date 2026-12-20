import { describe, expect, it } from 'vitest';
import { FilmSession, check, emptyFilm, fromSeconds, isHostOnly, readFilmFile, writeFilmFile, type Media } from '../src/index.js';

const counter = () => { let n = 0; return () => `id${++n}`; };
const media = (id: string, seconds: number): Media =>
  ({ id, kind: 'video', asset: `asset-${id}`, name: id, duration: fromSeconds(seconds), camera: null, cues: [] });
const result = (r: unknown) => (r as { ok: true; result: string }).result;

/** Board FL4: a scene's written plan of shots, made before recording or generating. */
describe('planned shots', () => {
  const start = () => {
    const session = new FilmSession(emptyFilm(), counter());
    const scene = result(session.run('scene.add', { name: 'Hang time', place: 'School gym' }));
    return { session, scene, plan: () => session.project.scenes![0]!.plan ?? [] };
  };

  it('are added in story order, changed, moved and removed, each in one undo step', () => {
    const { session, scene, plan } = start();
    const jump = result(session.run('scene.plan.add', { scene, name: 'Jump', action: 'She plants and leaps.', seconds: 2 }));
    const approach = result(session.run('scene.plan.add', { scene, name: 'Approach', seconds: 1.5, camera: 'Low side, tracking', index: 0 }));
    session.run('scene.plan.add', { scene, name: 'Landing', action: 'Both feet, she turns.', seconds: 2 });
    expect(plan().map((p) => p.name)).toEqual(['Approach', 'Jump', 'Landing']);
    expect(plan()[0]).toMatchObject({ action: '', camera: 'Low side, tracking' });
    expect(session.run('scene.plan.set', { scene, plan: jump, action: 'She plants, leaps and hits.' })).toMatchObject({ ok: true });
    expect(session.run('scene.plan.move', { scene, plan: approach, index: 2 })).toMatchObject({ ok: true });
    expect(plan().map((p) => p.name)).toEqual(['Jump', 'Landing', 'Approach']);
    expect(session.run('edit.undo', {})).toMatchObject({ ok: true });
    expect(plan().map((p) => p.name)).toEqual(['Approach', 'Jump', 'Landing']);
    expect(plan()[1]!.action).toBe('She plants, leaps and hits.');
    expect(session.run('scene.plan.remove', { scene, plan: jump })).toMatchObject({ ok: true });
    expect(plan().map((p) => p.name)).toEqual(['Approach', 'Landing']);
    expect(check(session.project)).toEqual([]);
  });

  it('reject bad input and unknown scenes or plans', () => {
    const { session, scene } = start();
    expect(session.run('scene.plan.add', { scene, name: '', seconds: 2 })).toMatchObject({ ok: false });
    expect(session.run('scene.plan.add', { scene, name: 'Too short', seconds: 0.1 })).toMatchObject({ ok: false });
    expect(session.run('scene.plan.add', { scene: 'nope', name: 'Jump', seconds: 2 })).toMatchObject({ ok: false });
    expect(session.run('scene.plan.set', { scene, plan: 'nope', name: 'Jump' })).toMatchObject({ ok: false });
    expect(session.run('scene.plan.add', { scene, name: 'Jump', seconds: 2, shot: 'no-such-recording' })).toMatchObject({ ok: false });
  });

  it('are filled by a recording and emptied again when that recording is removed', () => {
    const { session, scene, plan } = start();
    const jump = result(session.run('scene.plan.add', { scene, name: 'Jump', seconds: 2 }));
    expect(session.run('media.add', { media: media('take1', 2), place: 'none' })).toMatchObject({ ok: true });
    expect(session.run('scene.plan.set', { scene, plan: jump, shot: 'take1' })).toMatchObject({ ok: true });
    expect(plan()[0]!.shot).toBe('take1');
    expect(session.run('scene.plan.set', { scene, plan: jump, shot: null })).toMatchObject({ ok: true });
    expect(plan()[0]!.shot).toBeUndefined();
    session.run('scene.plan.set', { scene, plan: jump, shot: 'take1' });
    expect(session.run('media.remove', { media: 'take1' })).toMatchObject({ ok: true });
    expect(plan()[0]!.shot).toBeUndefined();
  });

  it('are open to agents, saved in the film file, and optional for older films', () => {
    for (const id of ['scene.plan.add', 'scene.plan.set', 'scene.plan.move', 'scene.plan.remove']) expect(isHostOnly(id)).toBe(false);
    const { session, scene } = start();
    expect(check(session.project)).toEqual([]);
    session.run('scene.plan.add', { scene, name: 'Jump', action: 'She leaps.', seconds: 2 });
    const reopened = readFilmFile(writeFilmFile(session.project, []));
    expect(reopened.project.scenes![0]!.plan).toEqual([expect.objectContaining({ name: 'Jump', action: 'She leaps.', seconds: 2 })]);
  });
});
