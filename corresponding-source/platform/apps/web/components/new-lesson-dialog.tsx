'use client';

import { SCHOOL_TYPES, SUBJECTS, gradeName, type FilmLook, type SchoolType, type SubjectId } from '@genvr/film';
import { ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { lessonLang, lt } from './studio/film/lesson-text';

/** What the New lesson step (board EL2) gives the new film: the args of `lesson.new` and the caption languages. */
export interface LessonSetup {
  subject: SubjectId; subjectName?: string; school: SchoolType; grade: number; topic: string; goals: string[];
  minutes: number; course?: string; lang: 'de' | 'en'; languages: string[];
}

/** The caption languages a teacher can choose here. */
export const LESSON_LANGUAGES: Array<{ id: string; de: string; en: string }> = [
  { id: 'de', de: 'Deutsch', en: 'German' }, { id: 'en', de: 'Englisch', en: 'English' }, { id: 'ar', de: 'Arabisch', en: 'Arabic' },
  { id: 'tr', de: 'Türkisch', en: 'Turkish' }, { id: 'bs', de: 'BKS', en: 'BCS' }, { id: 'uk', de: 'Ukrainisch', en: 'Ukrainian' },
];
const LANGUAGES = LESSON_LANGUAGES;
const MINUTES = [1, 3, 5, 10];

/**
 * Board EL2: after an E-Learning look, the teacher says what the lesson is for. Subject, school type and grade follow
 * the Austrian school system; the goals are taken from the curriculum by the teacher. The film is made only on "Plan".
 */
export function NewLessonDialog({ look, busy, startLanguages = [], onPlan, onCancel, onExample, error }: { look: FilmLook; busy: boolean; /** Chosen in New film; the main one first. */ startLanguages?: readonly string[]; onPlan: (setup: LessonSetup) => void; onCancel: () => void; onExample?: () => void; error?: string | null }) {
  const lang = lessonLang();
  const [subject, setSubject] = useState<SubjectId>('mathematik');
  const [otherName, setOtherName] = useState('');
  const [school, setSchool] = useState<SchoolType>('ms');
  const [grade, setGrade] = useState(5);
  const [topic, setTopic] = useState('');
  const [goals, setGoals] = useState('');
  const [languages, setLanguages] = useState<string[]>(() => { const kept = startLanguages.filter((l) => LANGUAGES.some((x) => x.id === l)); return kept.length ? kept : ['de', 'en']; });
  const [minutes, setMinutes] = useState(5);
  const [course, setCourse] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const grades = SCHOOL_TYPES.find((s) => s.id === school)!.grades as readonly number[];
  useEffect(() => { if (!grades.includes(grade)) setGrade(grades[0]!); }, [school]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onCancel(); };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [busy, onCancel]);

  const plan = () => {
    if (subject === 'other' && !otherName.trim()) { setProblem(lt('needSubject', lang)); return; }
    if (!topic.trim()) { setProblem(lt('needTopic', lang)); return; }
    setProblem(null);
    onPlan({
      subject, ...(subject === 'other' ? { subjectName: otherName.trim().slice(0, 80) } : {}), school, grade, topic: topic.trim().slice(0, 120),
      goals: goals.split('\n').map((g) => g.trim().slice(0, 300)).filter(Boolean).slice(0, 8), minutes,
      ...(course.trim() ? { course: course.trim().slice(0, 80) } : {}), lang, languages: languages.length ? languages : ['de'],
    });
  };
  const field = 'w-full rounded-lg border border-ink/20 bg-paper px-3 py-2 text-sm';
  const label = 'flex flex-col gap-1.5 text-xs font-bold uppercase tracking-wide text-ink/60';
  const chip = (on: boolean) => `rounded-full px-3 py-1 text-sm font-bold ring-1 ${on ? 'bg-ink text-paper ring-ink' : 'bg-surface text-ink/80 ring-ink/15 hover:ring-ink/40'}`;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div role="dialog" aria-modal="true" aria-label={lt('newLesson', lang)} lang={lang} data-film-id="film.lesson.new"
        className="flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-surface text-ink shadow-2xl ring-1 ring-ink/10">
        <div className="border-b border-ink/10 px-5 py-4">
          <h2 className="text-lg font-extrabold">{lt('newLesson', lang)}</h2>
          <p className="text-xs text-ink/60">{lt('lookLine', lang, { look: look.name })}</p>
        </div>
        <div className="flex flex-col gap-4 overflow-y-auto px-5 py-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className={label}>{lt('subject', lang)}
              <select className={field} value={subject} data-film-id="film.lesson.subject" onChange={(e) => setSubject(e.target.value as SubjectId)}>
                {SUBJECTS.map((s) => <option key={s.id} value={s.id}>{s[lang]}</option>)}</select></label>
            <label className={label}>{lt('school', lang)}
              <select className={field} value={school} data-film-id="film.lesson.school" onChange={(e) => setSchool(e.target.value as SchoolType)}>
                {SCHOOL_TYPES.map((s) => <option key={s.id} value={s.id}>{s[lang]}</option>)}</select></label>
            <label className={label}>{lt('grade', lang)}
              <select className={field} value={grade} data-film-id="film.lesson.grade" onChange={(e) => setGrade(Number(e.target.value))}>
                {grades.map((g) => <option key={g} value={g}>{gradeName(g, lang)}</option>)}</select></label>
          </div>
          {subject === 'other' ? <label className={label}>{lt('otherSubject', lang)}
            <input className={field} value={otherName} maxLength={80} onChange={(e) => setOtherName(e.target.value)} /></label> : null}
          <label className={label}>{lt('topic', lang)}
            <input className={field} value={topic} maxLength={120} placeholder={lt('topicHint', lang)} data-film-id="film.lesson.topic" onChange={(e) => setTopic(e.target.value)} /></label>
          <label className={label}>{lt('goals', lang)}
            <textarea className={`${field} min-h-24`} value={goals} data-film-id="film.lesson.goals" onChange={(e) => setGoals(e.target.value)} />
            <span className="text-xs font-normal normal-case tracking-normal text-ink/60">{lt('goalsHint', lang)}</span></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className={label}>{lt('languages', lang)}<div className="flex flex-wrap gap-1.5" role="group" aria-label={lt('languages', lang)}>
              {LANGUAGES.map((l) => { const on = languages.includes(l.id);
                return <button key={l.id} type="button" aria-pressed={on} className={chip(on)} data-film-id={`film.lesson.lang.${l.id}`}
                  onClick={() => setLanguages(on ? languages.filter((x) => x !== l.id) : [...languages, l.id])}>{l[lang]}</button>; })}</div></div>
            <div className={label}>{lt('length', lang)}<div className="flex flex-wrap gap-1.5" role="group" aria-label={lt('length', lang)}>
              {MINUTES.map((m) => <button key={m} type="button" aria-pressed={minutes === m} className={chip(minutes === m)} onClick={() => setMinutes(m)}>{lt('minutes', lang, { n: m })}</button>)}</div></div>
          </div>
          <label className={label}>{lt('course', lang)}
            <input className={field} value={course} maxLength={80} placeholder={lt('courseHint', lang)} data-film-id="film.lesson.course" onChange={(e) => setCourse(e.target.value)} /></label>
          <div className="flex gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 ring-1 ring-emerald-200">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden /><span><b>{lt('protection', lang)}</b> {lt('protectionText', lang)}</span></div>
          {problem || error ? <p role="alert" className="text-sm font-bold text-coral">{problem ?? error}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-ink/10 px-5 py-3">
          <span className="min-w-0 flex-1 text-xs text-ink/60">{lt('aiCheck', lang)}</span>
          <button type="button" className="rounded-lg px-3 py-2 text-sm font-bold ring-1 ring-ink/20" disabled={busy} onClick={onCancel}>{lt('cancel', lang)}</button>
          {onExample ? <button type="button" className="rounded-lg px-3 py-2 text-sm font-bold ring-1 ring-ink/20" disabled={busy} data-film-id="film.lesson.example" title={lt('exampleHint', lang)} onClick={onExample}>{lt('example', lang)}</button> : null}
          <button type="button" className="rounded-lg bg-ink px-4 py-2 text-sm font-bold text-paper disabled:opacity-50" disabled={busy} data-film-id="film.lesson.plan" onClick={plan}>{lt('plan', lang)}</button>
        </div>
      </div>
    </div>
  );
}
