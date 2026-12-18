'use client';
import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, BookOpen, Check, CircleDot, Hourglass, Plus, Share2, ShieldCheck, Sparkles, Trash2, X } from 'lucide-react';
import { LESSON_LIMITS, LESSON_PART_KINDS, LICENCE_NAMES, PART_NAMES, filmLook, filmSettings, gradeName, lessonChecked, schoolName, type FilmProject, type LessonLicence, type LessonPart, type LessonPartKind } from '@genvr/film';
import type { StudioFilming } from '../../../lib/use-studio-filming';
import { NewLessonDialog, type LessonSetup } from '../../new-lesson-dialog';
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

/** A list of short texts (terms, sources): type and press Enter to add, × to remove; each change is one command. */
function ListField({ label, hint, items, max, chips, lang, off, id, onSave }: { label: string; hint: string; items: string[]; max: number; chips?: boolean; lang: LessonLang; off: boolean; id: string; onSave: (items: string[]) => void }) {
  const [text, setText] = useState('');
  const add = () => { const v = text.trim(); if (!v || items.includes(v) || items.length >= max) return; onSave([...items, v]); setText(''); };
  const remove = (item: string) => <button type="button" className="text-ink/50 hover:text-ink" disabled={off} aria-label={lt('removeItem', lang, { x: item })} onClick={() => onSave(items.filter((i) => i !== item))}><X className="size-3" /></button>;
  return <div className="space-y-1" data-film-id={id}>
    <div className="text-[10px] font-semibold uppercase tracking-wide text-ink/50">{label} · {items.length}/{max}</div>
    {items.length ? (chips
      ? <div className="flex flex-wrap gap-1">{items.map((i) => <span key={i} className="inline-flex items-center gap-1 rounded-full border border-ink/15 bg-paper px-2 py-0.5 text-[11px] font-semibold">{i}{remove(i)}</span>)}</div>
      : <ul className="space-y-0.5">{items.map((i) => <li key={i} className="flex items-start gap-1.5 text-[11px] text-ink/80"><span className="min-w-0 flex-1 break-words">{i}</span>{remove(i)}</li>)}</ul>) : null}
    {items.length < max ? <input aria-label={label} className={field} maxLength={chips ? 60 : 300} placeholder={hint} value={text} disabled={off}
      onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} onBlur={add} /> : null}
  </div>;
}

/** "Revise with AI" (EL3): the teacher says what should change; the connected AI answers through MCP. */
function ReviseBox({ part, lang, off, run }: { part: LessonPart; lang: LessonLang; off: boolean; run: (id: string, args: Record<string, unknown>) => unknown }) {
  const [prompt, setPrompt] = useState('');
  if (part.ask) return <div className="space-y-1 rounded-md border border-violet-500/40 bg-violet-500/10 p-2 text-[11px] text-ink/85" role="status" data-film-id={`film.lesson.part.${part.id}.ask`}>
    <p className="flex gap-1.5"><Hourglass className="mt-0.5 size-3 shrink-0 text-violet-500" />{lt('reviseOpen', lang, { x: part.ask })}</p>
    <button type="button" className={button} disabled={off} onClick={() => run('lesson.part.ask', { part: part.id, prompt: '' })}>{lt('reviseCancel', lang)}</button>
  </div>;
  return <div className="space-y-1" data-film-id={`film.lesson.part.${part.id}.revise`}>
    <div className="flex gap-1">
      <input aria-label={lt('revise', lang)} className={field} maxLength={300} placeholder={lt('reviseHint', lang)} value={prompt} disabled={off}
        onChange={(e) => setPrompt(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && prompt.trim()) { run('lesson.part.ask', { part: part.id, prompt: prompt.trim() }); setPrompt(''); } }} />
      <button type="button" className={button} disabled={off || !prompt.trim()} title={lt('reviseSend', lang)} onClick={() => { run('lesson.part.ask', { part: part.id, prompt: prompt.trim() }); setPrompt(''); }}>
        <Sparkles className="size-3.5" />{lt('revise', lang)}</button>
    </div>
    <p className="text-[10px] leading-snug text-ink/55">{lt('reviseNote', lang)}</p>
  </div>;
}

function PartCard({ part, index, count, lang, filming }: { part: LessonPart; index: number; count: number; lang: LessonLang; filming: StudioFilming }) {
  const studio = filming.studio, off = studio.rendering || filming.busy;
  const [open, setOpen] = useState(false);
  const run = (id: string, args: Record<string, unknown>) => studio.run(id, args);
  return <li className={`rounded-md border px-2 py-1.5 ${part.checked ? 'border-green-500/40' : 'border-amber-400/50'}`} data-film-id={`film.lesson.part.${part.id}`}>
    <div className="flex items-center gap-1.5">
      <button type="button" className="min-w-0 flex-1 truncate text-left text-xs font-semibold" aria-expanded={open} onClick={() => setOpen(!open)} title={part.text || part.title}>{part.title}</button>
      {part.ask ? <span title={lt('reviseOpen', lang, { x: part.ask })} className="text-violet-500"><Hourglass className="size-3" /></span> : null}
      {part.checked ? <span className="inline-flex items-center gap-0.5 text-[11px] text-green-600"><Check className="size-3" />{lt('checked', lang)}</span>
        : <span className="inline-flex items-center gap-0.5 text-[11px] text-amber-600"><CircleDot className="size-3" />{lt('notChecked', lang)}</span>}
      <button type="button" className={icon} disabled={off || index === 0} aria-label={lt('moveUp', lang)} title={lt('moveUp', lang)} onClick={() => run('lesson.part.move', { part: part.id, index: index - 1 })}><ArrowUp className="size-3" /></button>
      <button type="button" className={icon} disabled={off || index === count - 1} aria-label={lt('moveDown', lang)} title={lt('moveDown', lang)} onClick={() => run('lesson.part.move', { part: part.id, index: index + 1 })}><ArrowDown className="size-3" /></button>
      <button type="button" className={icon} disabled={off} aria-label={`${lt('remove', lang)}: ${part.title}`} title={lt('remove', lang)} onClick={() => run('lesson.part.remove', { part: part.id })}><Trash2 className="size-3" /></button>
    </div>
    {open ? <div className="mt-2 space-y-2">
      <Saved label={lt('partTitle', lang)} max={60} value={part.title} id={`film.lesson.part.${part.id}.title`} onSave={(title) => title.trim() && run('lesson.part.set', { part: part.id, title: title.trim() })} />
      <Saved label={lt('partText', lang)} max={1000} multiline value={part.text} id={`film.lesson.part.${part.id}.text`} onSave={(text) => run('lesson.part.set', { part: part.id, text })} />
      <ListField label={lt('terms', lang)} hint={lt('termsHint', lang)} items={part.terms ?? []} max={LESSON_LIMITS.terms} chips lang={lang} off={off}
        id={`film.lesson.part.${part.id}.terms`} onSave={(terms) => run('lesson.part.set', { part: part.id, terms })} />
      <ListField label={lt('sources', lang)} hint={lt('sourcesHint', lang)} items={part.sources ?? []} max={LESSON_LIMITS.sources} lang={lang} off={off}
        id={`film.lesson.part.${part.id}.sources`} onSave={(sources) => run('lesson.part.set', { part: part.id, sources })} />
      {part.kind === 'quiz' && part.quiz ? <div className="space-y-1.5 rounded-md bg-ink/5 p-2">
        <Saved label={lt('question', lang)} max={300} value={part.quiz.question} id={`film.lesson.part.${part.id}.question`} onSave={(question) => run('lesson.part.set', { part: part.id, quiz: { question } })} />
        <Saved label={lt('answer', lang)} max={300} value={part.quiz.answer} id={`film.lesson.part.${part.id}.answer`} onSave={(answer) => run('lesson.part.set', { part: part.id, quiz: { answer } })} />
        <label className="flex items-center gap-2 text-[11px] text-ink/70">{lt('pause', lang)}
          <input type="number" min={1} max={30} className="w-16 rounded-md border border-ink/15 bg-paper px-1.5 py-1 text-xs" value={part.quiz.pause}
            onChange={(e) => { const pause = Math.round(Number(e.target.value)); if (pause >= 1 && pause <= 30) run('lesson.part.set', { part: part.id, quiz: { pause } }); }} /></label>
        <p className="text-[11px] leading-snug text-ink/60">{lt('quizNote', lang)}</p>
      </div> : null}
      <ReviseBox part={part} lang={lang} off={off} run={run} />
      <button type="button" className={part.checked ? button : primary} disabled={off} data-film-id={`film.lesson.part.${part.id}.check`}
        onClick={() => run('lesson.check', { part: part.id, checked: !part.checked })}><Check className="size-3.5" />{lt(part.checked ? 'markUnchecked' : 'markChecked', lang)}</button>
    </div> : null}
  </li>;
}

/** An E-Learning film without a lesson yet (e.g. the example was not installed): the teacher starts one here. */
function StartLesson({ filming, lang }: { filming: StudioFilming; lang: LessonLang }) {
  const studio = filming.studio, off = studio.rendering || filming.busy;
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const look = filmLook(filmSettings(studio.project).look);
  const plan = ({ languages, ...args }: LessonSetup) => {
    const done = studio.film.batch([
      { id: 'project.settings', args: { languages: languages.map((l) => ({ lang: l, level: 'text' })) } },
      { id: 'lesson.new', args },
    ], { atomic: true, label: lt('newLesson', lang) });
    if (done.ok) { setOpen(false); setError(null); } else setError(done.failed.reason);
  };
  return <section aria-label={lt('lessonPanel', lang)} lang={lang} data-film-id="film.lesson" className="space-y-2 px-3 pb-4 text-ink">
    <p className="text-xs leading-relaxed text-ink/60">{lt('noLesson', lang)}</p>
    <button type="button" className={primary} disabled={off || !look} data-film-id="film.lesson.start" onClick={() => setOpen(true)}><BookOpen className="size-3.5" />{lt('newLesson', lang)}</button>
    {open && look ? <NewLessonDialog look={look} busy={off} error={error} onCancel={() => { setOpen(false); setError(null); }} onPlan={plan} /> : null}
  </section>;
}

/**
 * E-Learning films (boards EL2, EL3): what the lesson is for, its parts in order (each is a scene), the teacher's check
 * of every part, and how the lesson is shared. Every control runs a lesson.* command; only the teacher can mark a part
 * checked (lesson.check is refused over MCP).
 */
export function LessonPanel({ filming }: { filming: StudioFilming }) {
  const studio = filming.studio, lesson = studio.project.lesson, off = studio.rendering || filming.busy, lang = lessonLang();
  const [kind, setKind] = useState<LessonPartKind>('example');
  if (!lesson) return <StartLesson filming={filming} lang={lang} />;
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
