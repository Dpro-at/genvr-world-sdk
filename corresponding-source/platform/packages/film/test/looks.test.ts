import { describe, expect, it } from 'vitest';
import { FILM_LOOKS, FilmSession, LOOK_GROUPS, LookId, check, emptyFilm, filmLook, filmSettings, readFilmFile, writeFilmFile } from '../src/index.js';

const counter = () => { let n = 0; return () => `id${++n}`; };

describe('film looks', () => {
  it('lists each look once, with a valid id and a known group', () => {
    const ids = FILM_LOOKS.map((look) => look.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const look of FILM_LOOKS) {
      expect(LookId.safeParse(look.id).success).toBe(true);
      expect(LOOK_GROUPS).toContain(look.group);
    }
    for (const group of LOOK_GROUPS) expect(FILM_LOOKS.some((look) => look.group === group)).toBe(true);
    expect(filmLook('anime-sports')?.group).toBe('anime');
    expect(filmLook('')).toBeUndefined();
    expect(filmLook('no-such-look')).toBeUndefined();
  });

  it('is set and cleared through project.settings, in one undo step', () => {
    const session = new FilmSession(emptyFilm(), counter());
    expect(filmSettings(session.project).look).toBeUndefined();
    expect(session.run('project.settings', { look: 'anime-sports' })).toMatchObject({ ok: true });
    expect(filmSettings(session.project).look).toBe('anime-sports');
    expect(session.run('project.settings', { look: 'Anime Sports!' })).toMatchObject({ ok: false });
    expect(session.run('project.settings', { look: '' })).toMatchObject({ ok: true });
    expect(filmSettings(session.project).look).toBe('');
    expect(session.run('edit.undo', {})).toMatchObject({ ok: true });
    expect(filmSettings(session.project).look).toBe('anime-sports');
  });

  it('keeps older films without a look valid, and saves the look in the file', () => {
    const old = emptyFilm();
    old.settings = { ...filmSettings(old), name: 'Before looks' };
    expect(check(old)).toEqual([]);
    const film = emptyFilm();
    film.settings = { ...filmSettings(film), look: 'paper-cut' };
    expect(check(film)).toEqual([]);
    const reopened = readFilmFile(writeFilmFile(film, []));
    expect(reopened.project.settings?.look).toBe('paper-cut');
  });
});
