import { describe, expect, it } from 'vitest';
import { FILM_LOOKS, check, emptyFilm, filmSettings } from '@genvr/film';
import { NewWork, createStudioProject, createWork, importStudioProject } from '../src/studio-project.js';
import { filmFromStart, kindFromFilm, startLook } from '../studio/film-start';

describe('new works', () => {
  it('makes a game with every choice of New game', () => {
    const game = createWork({ kind: 'game', title: ' Harbor Rescue ', style: 'realistic', starter: 'island', sizeTier: 'medium',
      play: { orientation: 'portrait', view: 'side', moves: ['dash'], devices: ['phone'] } });
    expect(game).toMatchObject({ kind: 'game', title: 'Harbor Rescue', play: { view: 'side', moves: ['dash'], devices: ['phone'] } });
    expect(game.world.sizeTier).toBe('medium');
    expect(() => createWork({ kind: 'game', title: 'x', style: 'voxel', starter: 'island' })).toThrow();
    expect(NewWork.safeParse({ kind: 'film', title: '', film: {} }).success).toBe(false);
  });
  it('makes a film and a series whose choices survive saving and are put into the film', () => {
    const saved = importStudioProject(JSON.stringify(createWork({ kind: 'film', title: 'Opening week', film: { purpose: 'stories', sizes: ['tall', 'square'], partSeconds: 30, look: 'clay' } })));
    const film = filmFromStart(saved);
    expect(check(film)).toEqual([]);
    expect(film.size).toEqual({ width: 1080, height: 1920 });
    expect(filmSettings(film)).toMatchObject({ name: 'Opening week', look: 'clay', stories: { seconds: 30 }, moreSizes: [{ shape: 'square' }] });
    const series = filmFromStart(createWork({ kind: 'series', title: 'Rima', film: { episode: 'The first robot' } }));
    expect(filmSettings(series).kind).toBe('series');
    expect(series.episodes?.[0]?.title).toBe('The first robot');
    expect(kindFromFilm(series)).toBe('game'); // Nothing chosen or recorded yet: only the saved kind can say more.
    expect(() => filmFromStart(createStudioProject('blocky', 'empty'))).toThrow();
  });
  it('asks the lesson questions only for E-Learning looks and plans the lesson', () => {
    const look = FILM_LOOKS.find((l) => l.group === 'elearning')!, project = createWork({ kind: 'film', title: 'Fractions', film: { look: look.id } });
    expect(startLook(project)?.group).toBe('elearning');
    const film = filmFromStart(project, { subject: 'mathematik', school: 'ms', grade: 5, topic: 'Fractions', goals: ['Add fractions'], minutes: 3, lang: 'en', languages: ['en', 'ar'] });
    expect(filmSettings(film).languages.map((l) => l.lang)).toEqual(['en', 'ar']);
    expect(check(film)).toEqual([]);
  });
  it('knows an older film by its look', () => {
    const film = emptyFilm();
    expect(kindFromFilm(undefined)).toBe('game'); expect(kindFromFilm(film)).toBe('game');
    film.settings = { ...filmSettings(film), look: 'clay' }; expect(kindFromFilm(film)).toBe('film');
    film.settings = { ...film.settings, kind: 'series' }; expect(kindFromFilm(film)).toBe('series');
  });
});
