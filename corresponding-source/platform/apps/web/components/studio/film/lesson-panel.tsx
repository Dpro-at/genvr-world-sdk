'use client';
import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, BookOpen, Check, CircleDot, Plus, Share2, ShieldCheck, Trash2 } from 'lucide-react';
import { LESSON_PART_KINDS, LICENCE_NAMES, PART_NAMES, filmLook, filmSettings, gradeName, lessonChecked, schoolName, type FilmProject, type LessonLicence, type LessonPart, type LessonPartKind } from '@genvr/film';
import type { StudioFilming } from '../../../lib/use-studio-filming';
import { lessonLang, lt, type LessonLang } from './lesson-text';

const button = 'inline-flex items-center justify-center gap-1.5 rounded-md border border-ink/10 bg-paper px-2.5 py-1.5 text-xs font-semibold hover:bg-ink/10 disabled:opacity-35';
const primary = 'inline-flex items-center justify-center gap-1.5 rounded-md bg-ink px-3 py-1.5 text-xs font-bold text-paper hover:opacity-90 disabled:opacity-35';
const icon = 'inline-flex size-6 items-center justify-center rounded-md hover:bg-ink/10 disabled:opacity-35';
const chip = (on: boolean) => `rounded-full border px-2 py-0.5 text-[11px] font-semibold ${on ? 'border-ink bg-ink text-paper' : 'border-ink/15 hover:bg-ink/10'}`;
const heading = 'flex items-center gap-1.5 px-1 pb-1 text-[11px] font-bold tracking-wide text-ink/60 uppercase';
const field = 'w-full rounded-md border border-ink/15 bg-paper px-2 py-1.5 text-xs';

/** An E-Learning film (EL1): its look is in the E-Learning group, or it already holds a lesson. */
export const isLessonFilm = (project: FilmProject) => !!project.lesson || filmLook(filmSettings(project).look)?.group === 'elearning';

/** A text field that saves when it loses focus (one undo step per edit, not per key). */
function Saved({ value, onSave, multiline, label, max, id, hint }: { value: string; onSave: (v: string) => void; multiline?: boolean; label: string; max: number; id: string; hint?: string }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const save = () => { if (text !== value) onSave(text); };
  return multiline
    ? <textarea aria-label={label} className={`${field} min-h-16`} maxLength={max} value={text} data-film-id={id} onChange={(e) => setText(e.target.value)} onBlur={save} />
    : <input aria-label={label} className={field} maxLength={max} value={text} placeholder={hint} data-film-id={id} onChange={(e) => setText(e.target.value)} onBlur={save} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />;
}

function PartCard({ part, index, count, lang, filming }: { part: LessonPart; index: number; count: number; lang: LessonLang; filming: StudioFilming }) {
  const studio = filming.studio, off = studio.rendering || filming.busy;
  const [open, setOpen] = useState(false);
  const run = (id: string, args: Record<string, unknown>) => studio.run(id, args);
  return <li className={`rounded-md border px-2 py-1.5 ${part.checked ? 'border-green-500/40' : 'border-amber-400/50'}`} data-film-id={`film.lesson.part.${part.id}`}>
    <div className="flex items-center gap-1.5">
      <button type="button" className="min-w-0 flex-1 truncate text-left text-xs font-semibold" aria-expanded={open} onClick={() => setOpen(!open)} title={part.text || part.title}>{part.title}</button>
      {part.checked ? <span className="inline-flex items-center gap-0.5 text-[11px] text-green-600"><Check className="size-3" />{lt('checked', lang)}</span>
        : <span className="inline-flex items-center gap-0.5 text-[11px] text-amber-600"><CircleDot className="size-3" />{lt('notChecked', lang)}</span>}
      <button type="button" className={icon} disabled={off || index === 0} aria-label={lt('moveUp', lang)} title={lt('moveUp', lang)} onClick={() => run('lesson.part.move', { part: part.id, index: index - 1 })}><ArrowUp className="size-3" /></button>
      <button type="button" className={icon} disabled={off || index === count - 1} aria-label={lt('moveDown', lang)} title={lt('moveDown', lang)} onClick={() => run('lesson.part.move', { part: part.id, index: index + 1 })}><ArrowDown className="size-3" /></button>
      <button type="button" className={icon} disabled={off} aria-label={`${lt('remove', lang)}: ${part.title}`} title={lt('remove', lang)} onClick={() => run('lesson.part.remove', { part: part.id })}><Trash2 className="size-3" /></button>
    </div>
    {open ? <div className="mt-2 space-y-2">
      <Saved label={lt('partTitle', lang)} max={60} value={part.title} id={`film.lesson.part.${part.id}.title`} onSave={(title) => title.trim() && run('lesson.part.set', { part: part.id, title: title.trim() })} />
      <Saved label={lt('partText', lang)} max={1000} multiline value={part.text} id={`film.lesson.part.${part.id}.text`} onSave={(text) => run('lesson.part.set', { part: part.id, text })} />
      {part.kind === 'quiz' && part.quiz ? <div className="space-y-1.5 rounded-md bg-ink/5 p-2">
        <Saved label={lt('question', lang)} max={300} value={part.quiz.question} id={`film.lesson.part.${part.id}.question`} onSave={(question) => run('lesson.part.set', { part: part.id, quiz: { question } })} />
        <Saved label={lt('answer', lang)} max={300} value={part.quiz.answer} id={`film.lesson.part.${part.id}.answer`} onSave={(answer) => run('lesson.part.set', { part: part.id, quiz: { answer } })} />
        <label className="flex items-center gap-2 text-[11px] text-ink/70">{lt('pause', lang)}
          <input type="number" min={1} max={30} className="w-16 rounded-md border border-ink/15 bg-paper px-1.5 py-1 text-xs" value={part.quiz.pause}
            onChange={(e) => { const pause = Math.round(Number(e.target.value)); if (pause >= 1 && pause <= 30) run('lesson.part.set', { part: part.id, quiz: { pause } }); }} /></label>
        <p className="text-[11px] leading-snug text-ink/60">{lt('quizNote', lang)}</p>
      </div> : null}
      <button type="button" className={part.checked ? button : primary} disabled={off} data-film-id={`film.lesson.part.${part.id}.check`}
        onClick={() => run('lesson.check', { part: part.id, checked: !part.checked })}><Check className="size-3.5" />{lt(part.checked ? 'markUnchecked' : 'markChecked', lang)}</button>
    </div> : null}
  </li>;
}

/**
 * E-Learning films (boards EL2, EL3): what the lesson is for, its parts in order (each is a scene), the teacher's check
 * of every part, and how the lesson is shared. Every control runs a lesson.* command; only the teacher can mark a part
 * checked (lesson.check is refused over MCP).
 */
export function LessonPanel({ filming }: { filming: StudioFilming }) {
  const studio = filming.studio, lesson = studio.project.lesson, off = studio.rendering || filming.busy, lang = lessonLang();
  const [kind, setKind] = useState<LessonPartKind>('example');
  if (!lesson) return <section aria-label={lt('lessonPanel', lang)} className="px-3 pb-4 text-xs text-ink/60">{lt('newLesson', lang)}: {lt('aiCheck', lang)}</section>;
  const { checked, total } = lessonChecked(lesson);
  return <section aria-label={lt('lessonPanel', lang)} lang={lang} data-film-id="film.lesson" className="space-y-4 px-3 pb-4 text-ink">
    <div className="space-y-1">
      <h3 className={heading}><BookOpen className="size-3.5" />{lt('lessonPanel', lang)}</h3>
      <p className="text-sm font-bold">{lesson.topic}</p>
      <p className="text-[11px] text-ink/60">{lesson.subjectName} · {schoolName(lesson.school, lang)} · {gradeName(lesson.grade, lang)} · {lt('minutes', lang, { n: lesson.minutes })}{lesson.course ? ` · ${lesson.course}` : ''}</p>
      {lesson.goals.length ? <ul className="list-disc space-y-0.5 pl-4 text-[11px] text-ink/70">{lesson.goals.map((g) => <li key={g}>{g}</li>)}</ul> : null}
    </div>

    <div role="status" className={`rounded-md px-2.5 py-2 text-[11px] leading-snug ${checked === total ? 'bg-green-500/10 text-green-700' : 'bg-amber-400/15 text-amber-800'}`} data-film-id="film.lesson.checked">
      {checked === total ? lt('allChecked', lang) : <><b>{lt('checkedOf', lang, { c: checked, t: total })}</b> {lt('checkNote', lang)}</>}
    </div>

    <div className="space-y-2">
      <h3 className={heading}>{lt('parts', lang)}</h3>
      <ol className="space-y-1.5">{lesson.parts.map((p, i) => <PartCard key={p.id} part={p} index={i} count={lesson.parts.length} lang={lang} filming={filming} />)}</ol>
      <div className="flex items-center gap-1.5">
        <select aria-label={lt('addPart', lang)} className="rounded-md border border-ink/15 bg-paper px-1.5 py-1 text-xs" value={kind} onChange={(e) => setKind(e.target.value as LessonPartKind)}>
          {LESSON_PART_KINDS.map((k) => <option key={k} value={k}>{PART_NAMES[k][lang]}</option>)}</select>
        <button type="button" className={button} disabled={off} data-film-id="film.lesson.part.add" onClick={() => studio.run('lesson.part.add', { kind, lang })}><Plus className="size-3.5" />{lt('addPart', lang)}</button>
      </div>
    </div>

    <div className="space-y-2" data-film-id="film.lesson.share">
      <h3 className={heading}><Share2 className="size-3.5" />{lt('share', lang)}</h3>
      <div className="flex flex-wrap gap-1" role="radiogroup" aria-label={lt('share', lang)}>
        {(Object.keys(LICENCE_NAMES) as LessonLicence[]).map((l) => <button key={l} type="button" role="radio" aria-checked={lesson.licence === l} className={chip(lesson.licence === l)} disabled={off}
          data-film-id={`film.lesson.licence.${l}`} onClick={() => studio.run('lesson.set', { licence: l })}>{LICENCE_NAMES[l][lang]}</button>)}
      </div>
      <p className="text-[11px] leading-snug text-ink/60">{lt(lesson.licence === 'class' ? 'classNote' : 'shareNote', lang)}</p>
      {lesson.licence !== 'class' ? <Saved label={lt('author', lang)} hint={lt('author', lang)} max={80} value={lesson.author} id="film.lesson.author" onSave={(author) => studio.run('lesson.set', { author: author.trim() })} /> : null}
    </div>

    <p className="flex gap-1.5 text-[11px] leading-snug text-green-700"><ShieldCheck className="size-3.5 shrink-0" aria-hidden />{lt('protection', lang)}</p>
  </section>;
}
