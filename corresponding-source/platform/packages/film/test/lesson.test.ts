import { describe, expect, it } from 'vitest';
import { DEFAULT_FILM_SETTINGS, FILM_LOOKS, FilmSession, ownerStateChanged, LOOK_PARTS, check, emptyFilm, isHostOnly, readFilmFile, writeFilmFile, type FilmProject, type Lesson } from '../src/index.js';

const counter = () => { let n = 0; return () => `id${++n}`; };
const film = (look = 'learn-lesson'): FilmProject => ({ ...emptyFilm(), settings: { ...DEFAULT_FILM_SETTINGS, look } } as FilmProject);
const start = (look?: string) => {
  const s = new FilmSession(film(look), counter());
  const made = s.run('lesson.new', { subject: 'mathematik', school: 'ms', grade: 5, topic: 'Brüche im Alltag', goals: ['Brüche als Teile eines Ganzen darstellen'] });
  return { s, made };
};
const lesson = (s: FilmSession) => s.project.lesson as Lesson;

describe('E-Learning films (EL1–EL3)', () => {
  it('has seven E-Learning looks of our own, each with its parts', () => {
    const looks = FILM_LOOKS.filter((l) => l.group === 'elearning');
    expect(looks).toHaveLength(7);
    for (const look of looks) expect(LOOK_PARTS[look.id], look.id).toBeDefined();
  });

  it('starts a lesson with the look\'s parts, one scene each, in German', () => {
    const { s, made } = start();
    expect(made).toEqual({ ok: true, result: expect.anything() });
    const l = lesson(s);
    expect(l).toMatchObject({ subjectName: 'Mathematik', school: 'ms', grade: 5, minutes: 5, licence: 'cc-by' });
    expect(l.parts.map((p) => p.title)).toEqual(['Einstieg', 'Erklärung', 'Begriffe', 'Beispiel 1', 'Zusammenfassung']);
    expect(l.parts.every((p) => !p.checked)).toBe(true);
    expect(s.project.scenes!.map((sc) => sc.name)).toEqual(l.parts.map((p) => p.title));
    expect(l.parts.map((p) => p.scene)).toEqual(s.project.scenes!.map((sc) => sc.id));
    expect(check(s.project)).toEqual([]);
    expect(s.run('lesson.new', { subject: 'deutsch', school: 'vs', grade: 2, topic: 'x' })).toMatchObject({ ok: false });
  });

  it('refuses a grade the school type does not teach', () => {
    const s = new FilmSession(film(), counter());
    expect(s.run('lesson.new', { subject: 'mathematik', school: 'vs', grade: 7, topic: 'x' })).toMatchObject({ ok: false });
    expect(s.project.lesson).toBeUndefined();
  });

  it('numbers repeated parts and gives a quiz its question, pause and answer', () => {
    const { s } = start('learn-quiz');
    const l = lesson(s);
    expect(l.parts.map((p) => p.title)).toEqual(['Einstieg', 'Quiz 1', 'Quiz 2', 'Quiz 3', 'Zusammenfassung']);
    const quiz = l.parts[1]!;
    s.run('lesson.part.set', { part: quiz.id, quiz: { question: 'Welcher Bruch ist größer: 3/8 oder 1/2?', answer: '1/2', pause: 6 } });
    expect(lesson(s).parts[1]!.quiz).toEqual({ question: 'Welcher Bruch ist größer: 3/8 oder 1/2?', answer: '1/2', pause: 6 });
    expect(s.project.scenes!.find((sc) => sc.id === quiz.scene)!.instructions).toContain('Pause: 6 s');
    expect(s.run('lesson.part.set', { part: l.parts[0]!.id, quiz: { question: 'x' } })).toMatchObject({ ok: false });
  });

  it('only the teacher marks a part checked, and any change unchecks it', () => {
    const { s } = start();
    const part = lesson(s).parts[0]!.id;
    expect(isHostOnly('lesson.check')).toBe(true);
    expect(isHostOnly('lesson.part.set')).toBe(false);
    s.run('lesson.check', { part });
    expect(lesson(s).parts[0]!.checked).toBe(true);
    s.run('lesson.part.set', { part, text: 'Pizza in 8 Stücke: wer bekommt wie viel?' });
    expect(lesson(s).parts[0]!.checked).toBe(false);
  });

  it('no history step may mark a part checked: only the teacher does that', () => {
    const { s } = start();
    const part = lesson(s).parts[0]!.id;
    s.run('lesson.check', { part });
    s.run('lesson.check', { part, checked: false });
    // Undoing the teacher's "not checked" would check the part again: refused for agents.
    expect(ownerStateChanged(s.project, s.historyTarget('edit.undo')!)).toBe(true);
    s.run('lesson.part.set', { part: lesson(s).parts[1]!.id, text: 'neu' });
    // Undoing a plain edit of an unchecked part changes no check: allowed.
    expect(ownerStateChanged(s.project, s.historyTarget('edit.undo')!)).toBe(false);
  });

  it('adds, moves and removes parts with their scenes, and undo brings them back', () => {
    const { s } = start();
    const added = s.run('lesson.part.add', { kind: 'quiz', index: 1 }) as { ok: true; result: { part: string; scene: string } };
    expect(lesson(s).parts[1]!.title).toBe('Quiz 1');
    expect(s.project.scenes![1]!.id).toBe(added.result.scene);
    const last = lesson(s).parts.at(-1)!.id;
    s.run('lesson.part.move', { part: last, index: 0 });
    expect(s.project.scenes!.map((sc) => sc.name)).toEqual(lesson(s).parts.map((p) => p.title));
    expect(lesson(s).parts[0]!.title).toBe('Zusammenfassung');
    s.run('lesson.part.remove', { part: added.result.part });
    expect(s.project.scenes!.some((sc) => sc.id === added.result.scene)).toBe(false);
    s.run('edit.undo', {});
    expect(s.project.scenes!.some((sc) => sc.id === added.result.scene)).toBe(true);
    expect(lesson(s).parts).toHaveLength(6);
  });

  it('keeps a removed part\'s scene when something is already in it', () => {
    const { s } = start();
    const part = lesson(s).parts[0]!;
    s.project.scenes!.find((sc) => sc.id === part.scene)!.shots.push('m1');
    s.run('lesson.part.remove', { part: part.id });
    expect(s.project.scenes!.some((sc) => sc.id === part.scene)).toBe(true);
  });

  it('reads a part saved without terms or sources as having none', () => {
    const { s } = start();
    const part = lesson(s).parts[0]!;
    delete (part as { terms?: string[] }).terms; delete (part as { sources?: string[] }).sources;
    expect(s.run('lesson.part.set', { part: part.id, text: 'Neu' })).toMatchObject({ ok: true });
    expect(check(s.project)).toEqual([]);
  });

  it('keeps shown terms and sources with the part and its scene, and a change unchecks it', () => {
    const { s } = start();
    const part = lesson(s).parts[2]!;
    s.run('lesson.check', { part: part.id });
    expect(s.run('lesson.part.set', { part: part.id, terms: ['Zähler', ' Nenner '], sources: ['Lehrplan MS Mathematik, 1. Klasse'] })).toMatchObject({ ok: true });
    expect(lesson(s).parts[2]).toMatchObject({ terms: ['Zähler', 'Nenner'], sources: ['Lehrplan MS Mathematik, 1. Klasse'], checked: false });
    const instructions = s.project.scenes!.find((sc) => sc.id === part.scene)!.instructions;
    expect(instructions).toContain('Shown terms: Zähler, Nenner');
    expect(instructions).toContain('Sources: Lehrplan MS Mathematik');
    expect(s.run('lesson.part.set', { part: part.id, terms: Array.from({ length: 13 }, (_, i) => `t${i}`) })).toMatchObject({ ok: false });
  });

  it('asks the AI to revise a part; the answer closes the request and waits for the teacher', () => {
    const { s } = start();
    const part = lesson(s).parts[1]!.id;
    expect(s.run('lesson.part.set', { part, text: 'x', answered: true })).toMatchObject({ ok: false });
    s.run('lesson.part.ask', { part, prompt: 'Einfacher erklären, mit Pizza-Beispiel' });
    s.run('lesson.check', { part });
    const inspect = s.run('project.inspect', {}) as { ok: true; result: { lesson: Lesson } };
    expect(inspect.result.lesson.parts[1]!.ask).toBe('Einfacher erklären, mit Pizza-Beispiel');
    s.run('lesson.part.set', { part, text: 'Eine Pizza hat 8 Stücke. 3 davon sind 3/8.', answered: true });
    expect(lesson(s).parts[1]!.ask).toBeUndefined();
    expect(lesson(s).parts[1]!.checked).toBe(false);
    s.run('lesson.part.ask', { part, prompt: 'Kürzer' });
    s.run('lesson.part.ask', { part, prompt: '' });
    expect(lesson(s).parts[1]!.ask).toBeUndefined();
    expect(check(s.project)).toEqual([]);
  });

  it('changes details and licence, shows the lesson in inspect, and survives the film file', () => {
    const { s } = start();
    expect(s.run('lesson.set', { licence: 'class', author: 'Frau Huber', minutes: 10 })).toMatchObject({ ok: true });
    expect(s.run('lesson.set', { grade: 12 })).toMatchObject({ ok: false });
    const inspect = s.run('project.inspect', {}) as { ok: true; result: { lesson: Lesson } };
    expect(inspect.result.lesson).toMatchObject({ licence: 'class', author: 'Frau Huber', minutes: 10 });
    const back = readFilmFile(writeFilmFile(s.project, []));
    expect(back.project.lesson).toEqual(lesson(s));
  });
});
