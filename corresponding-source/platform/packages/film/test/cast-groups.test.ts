import { describe, expect, it } from 'vitest';
import { FilmStart } from '@genvr/contracts';
import { FilmSession, check, emptyFilm, migrate, startFilm, type FilmProject } from '../src/index.js';

let n = 0;
const id = () => `i${++n}`;
const start = (cast?: { main?: number; extras?: number }): FilmProject => startFilm(emptyFilm(), FilmStart.parse(cast ? { cast } : {}), 'Rima', 'film', id);
const must = (s: FilmSession, command: string, args: unknown) => { const r = s.run(command, args); if (!r.ok) throw new Error(r.reason); return r.result as string; };

describe('characters, extras and animals', () => {
  it('starts with the asked numbers, waiting for looks', () => {
    const film = start({ main: 3, extras: 20 });
    expect(film.cast!.map((c) => [c.name, c.role, c.look, c.actor === c.id])).toEqual([['Character 1', 'lead', undefined, true], ['Character 2', 'support', undefined, true], ['Character 3', 'support', undefined, true]]);
    expect(film.groups).toMatchObject([{ kind: 'people', count: 20, looks: [] }]);
    expect(check(film)).toEqual([]);
    expect(migrate(JSON.parse(JSON.stringify(film)))).toEqual(film);
    expect(start().cast ?? start().groups).toBeUndefined();
    expect(FilmStart.safeParse({ cast: { extras: 61 } }).success).toBe(false);
  });
  it('places, changes and removes a group, with undo, and keeps scenes right', () => {
    const s = new FilmSession(emptyFilm(), id);
    const crows = must(s, 'group.add', { kind: 'animals', name: 'Crows', looks: ['user.mixamo.a.character'], at: { x: 1, z: 2 } });
    expect(s.project.groups![0]).toMatchObject({ act: 'fly', count: 6, radius: 8 });
    expect(s.run('group.set', { group: crows, act: 'sit' }).ok).toBe(false);
    must(s, 'group.set', { group: crows, kind: 'people' });
    expect(s.project.groups![0]!.act).toBe('walk');
    const scene = must(s, 'scene.add', { name: 'Street', groups: [{ group: crows, job: 'fly up when Rima runs' }] });
    expect(s.run('scene.set', { scene, groups: [{ group: 'nobody', job: '' }] }).ok).toBe(false);
    must(s, 'group.remove', { group: crows });
    expect(s.project.groups).toEqual([]); expect(s.project.scenes![0]!.groups).toEqual([]);
    must(s, 'edit.undo', {}); expect(s.project.groups).toHaveLength(1);
  });
  it('limits one world and frees what follows a removed character', () => {
    const s = new FilmSession(emptyFilm(), id), at = { x: 0, z: 0 };
    must(s, 'group.add', { kind: 'people', name: 'A', count: 60, at });
    expect(s.run('group.add', { kind: 'people', name: 'B', count: 30, at }).ok).toBe(false);
    must(s, 'group.add', { kind: 'people', name: 'B', count: 30, at, world: 'other' });
    const rima = must(s, 'cast.add', { name: 'Rima' });
    expect(s.project.cast![0]!.actor).toBe(rima);
    expect(s.run('group.add', { kind: 'animals', name: 'Fox', act: 'follow', follow: 'nobody' }).ok).toBe(false);
    must(s, 'group.add', { kind: 'animals', name: 'Fox', count: 1, act: 'follow', follow: rima });
    must(s, 'scene.add', { name: 'One', who: [{ cast: rima, job: '' }] });
    must(s, 'cast.remove', { cast: rima });
    expect(s.project.groups![2]!.follow).toBeUndefined(); expect(s.project.scenes![0]!.who).toEqual([]);
  });
  it('makes one of a group a main character with its look', () => {
    const s = new FilmSession(emptyFilm(), id), g = must(s, 'group.add', { kind: 'people', name: 'Market', count: 2, looks: ['robot', 'human'] });
    const who = must(s, 'group.promote', { group: g, name: 'Omar', look: 'human' });
    expect(s.project.cast![0]).toMatchObject({ id: who, name: 'Omar', look: { body: 'human' } }); expect(s.project.groups![0]!.count).toBe(1);
    must(s, 'group.promote', { group: g, name: 'Mila' }); expect(s.project.groups).toEqual([]);
  });
});
