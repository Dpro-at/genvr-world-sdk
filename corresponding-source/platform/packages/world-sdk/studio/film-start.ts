import { FILM_LOOKS, FilmSession, emptyFilm, filmSettings, startFilm, type FilmProject } from '@genvr/film';
import type { WorkKind } from '@genvr/contracts';
import { LESSON_LANGUAGES, type LessonSetup } from '../../../apps/web/components/new-lesson-dialog';
import type { StudioProject } from '../src/studio-project';

const newId = () => crypto.randomUUID();

/** The lesson a teacher described (board EL2): its parts as scenes, captions in the chosen languages. */
export function addLesson(film: FilmProject, lesson: LessonSetup): FilmProject {
  const { languages, ...args } = lesson;
  // A language keeps what New film chose for it; ones the lesson step does not offer stay too.
  const before = filmSettings(film).languages, rows = [...languages.map((lang) => before.find((l) => l.lang === lang) ?? { lang, level: 'text' as const }),
    ...before.filter((l) => !languages.includes(l.lang) && !LESSON_LANGUAGES.some((x) => x.id === l.lang))];
  const session = new FilmSession({ ...film, settings: { ...filmSettings(film), languages: rows } }, newId);
  const made = session.run('lesson.new', args);
  if (!made.ok) throw new Error(made.reason);
  return session.project;
}

/** The look a new film starts with, or undefined when it has none. */
export const startLook = (project: StudioProject) => FILM_LOOKS.find((look) => look.id === project.film?.look);

/** The film of a project made by New film, New series or an agent. */
export function filmFromStart(project: StudioProject, lesson?: LessonSetup): FilmProject {
  if (!project.film || (project.kind !== 'film' && project.kind !== 'series')) throw new Error('This project does not start with a film.');
  const film = startFilm(emptyFilm(), project.film, project.title, project.kind, newId);
  return lesson ? addLesson(film, lesson) : film;
}

/** What a project saved before kinds existed is: a film once it has a look or recordings, else a game. */
export function kindFromFilm(film: FilmProject | undefined): WorkKind {
  if (!film) return 'game';
  const settings = filmSettings(film);
  return settings.look || film.media.length ? settings.kind : 'game';
}
