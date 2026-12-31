'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Clapperboard, CopyCheck, Download, Film, Flag, Info, Layers, Lock, Pause, Play, Scissors, Send, Settings2, X } from 'lucide-react';
import { filmSettings, isSeries, openPart, outputSizes, partLabel, partView, partWord, qualityOf, seasonOf, seasons, storyParts, flashWarnings, languageStatus, timelineLength, timelineOf, timelines, toSeconds } from '@genvr/film';
import { useStudioHost } from '../../../lib/studio-host';
import type { StudioFilming } from '../../../lib/use-studio-filming';
import { makeFile, partFileName, type ExportFile } from '../../../lib/video-studio/export-work';
import type { PlayControl } from '../../../lib/video-studio/render';
import { languageOf } from '../../../lib/video-studio/subtitles';
import { lessonLang, lt } from './lesson-text';
import { ShapeIcon, shapeName } from './video-section';

const button = 'inline-flex items-center justify-center gap-1.5 rounded-md border border-ink/10 bg-paper px-2.5 py-1.5 text-xs font-semibold hover:bg-ink/10 disabled:opacity-35';
const primary = 'inline-flex items-center justify-center gap-1.5 rounded-md bg-ink px-3 py-1.5 text-xs font-semibold text-paper hover:bg-ink/85 disabled:opacity-35';
const icon = 'inline-flex size-7 items-center justify-center rounded-md hover:bg-ink/10 disabled:opacity-35';
const label = 'text-[10px] font-semibold uppercase tracking-wide text-ink/50';
const QUALITY = { hd: 'HD', fullhd: 'Full HD', '4k': '4K' } as const;

/** `film`: the whole work; `part`: the open chapter or episode; `season`: its season; `choose`: ticked ones. */
type Scope = 'film' | 'part' | 'season' | 'choose' | 'clip' | 'range';
type Captions = 'picture' | 'srt' | 'none';
interface FileRow { lang: string | null; name: string; state: 'waiting' | 'making' | 'done' | 'error'; pct: number; blob?: Blob; error?: string }

const Help = ({ text }: { text: string }) => <span title={text} aria-label={text} className="inline-flex text-ink/50"><Info className="size-3.5" /></span>;
/** Status dot (design rule 8): green ready, yellow missing / working, red error, grey off. */
const Dot = ({ state, title }: { state: 'ok' | 'missing' | 'error' | 'off'; title: string }) =>
  <span title={title} aria-label={title} className={`inline-block size-1.5 shrink-0 rounded-full ${state === 'ok' ? 'bg-green-500' : state === 'missing' ? 'bg-amber-400' : state === 'error' ? 'bg-red-500' : 'bg-ink/25'}`} />;
const clock = (seconds: number) => { const h = Math.floor(seconds / 3600), m = Math.floor(seconds / 60) % 60, s = String(Math.floor(seconds % 60)).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`; };
const save = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
};

/**
 * Export window (board 16): what to export (full film, the selected shot, or the marked In / Out), one file per
 * language, captions on the picture / as separate .srt / none. Files are made on this computer with the same
 * renderer as Play film, one after another. Board G16: a long film is joined from its chapters, a series gives one file
 * for each episode; making them can pause and go on.
 */
export function ExportWindow({ filming, scope: initialScope, close }: { filming: StudioFilming; scope: 'film' | 'clip' | 'range'; close: () => void }) {
  const { sendFilm } = useStudioHost();
  const dialog = useRef<HTMLDialogElement>(null), canvas = useRef<HTMLCanvasElement>(null), cancel = useRef<AbortController | null>(null);
  const studio = filming.studio, project = studio.project, settings = filmSettings(project);
  const series = isSeries(project), word = partWord(project), all = seasons(project).flatMap((s) => s.parts.map((p) => ({ ...p, season: s.season, seconds: toSeconds(timelineLength(timelineOf(project, p.part))) })));
  const long = all.length > 1, open = all.find((p) => p.number === openPart(project)), season = open ? all.filter((p) => p.season === seasonOf(open.part)) : [];
  const [scope, setScope] = useState<Scope>(initialScope === 'film' && series && long ? 'part' : initialScope);
  const [ticked, setTicked] = useState<string[]>(() => project.open ? [project.open] : []);
  const control = useRef<PlayControl>({ paused: false }), [paused, setPaused] = useState(false);
  const pause = (value: boolean) => { control.current.paused = value; setPaused(value); };
  const [captions, setCaptions] = useState<Captions>(settings.caption.inExport ? 'picture' : 'none');
  const status = languageStatus(project);
  /** A language can make a file only when the film has captions or a voice in it (forExport needs one). */
  const usable = (lang: string) => timelines(project).some((x) => x.tracks.some((t) => t.lang === lang && t.clips.length));
  const [chosen, setChosen] = useState<string[]>(() => status.map((s) => s.lang).filter(usable));
  const [files, setFiles] = useState<FileRow[]>([]), [working, setWorking] = useState(false), [error, setError] = useState('');
  useEffect(() => { dialog.current?.showModal(); return () => cancel.current?.abort(); }, []);

  const shot = project.tracks.filter((t) => t.kind === 'picture').flatMap((t) => t.clips).find((c) => c.id === studio.selected && c.type === 'media');
  const shotName = shot && shot.type === 'media' ? shot.name ?? project.media.find((m) => m.id === shot.media)?.name ?? 'Shot' : null;
  const marked = project.range ? { from: toSeconds(project.range.in), to: Math.min(studio.length, toSeconds(project.range.out)) } : null;
  const range = scope === 'clip' && shot ? { from: toSeconds(shot.start), to: toSeconds(shot.start + shot.duration) } : scope === 'range' && marked ? marked : undefined;
  /** Parts that get exported; ones with nothing filmed are left out. Null: a work without parts. */
  const wanted = !long || scope === 'clip' || scope === 'range' ? null
    : (scope === 'film' ? all : scope === 'part' ? open ? [open] : [] : scope === 'season' ? season : all.filter((p) => ticked.includes(p.part.id))).filter((p) => p.seconds > 0);
  const scopeReady = scope === 'clip' ? !!shot : scope === 'range' ? !!marked : wanted ? wanted.length > 0 : studio.length > 0;

  const languages = status.length ? chosen.filter((l) => status.some((s) => s.lang === l)) : [];
  /** No words and no voice in any language yet (a silent film from pictures): one file, the film as it plays now. */
  const wordless = !status.some((s) => usable(s.lang));
  const spoken: Array<string | null> = wordless ? [null] : languages;
  // One file per size (board G11); a film made as stories gives numbered files, one per part.
  const allSizes = outputSizes(project), [leftOut, setLeftOut] = useState<string[]>([]);
  const sizeKey = (s: { shape: string | null }) => s.shape ?? 'own';
  const sizes = allSizes.filter((s) => !leftOut.includes(sizeKey(s)));
  /** What becomes a file: the shot or range, each story, each chosen part, or all chapters in one file. */
  const stories = !wanted && scope !== 'film' ? [] : wanted ? wanted.flatMap((p) => storyParts(partView(project, p.part.id)).map((story) => ({ part: p.part.id as string | null, story }))) : storyParts(project).map((story) => ({ part: null as string | null, story }));
  const pieces: Array<{ parts: (string | null)[]; name: string; story?: number; piece?: { from: number; to: number } | undefined; seconds: number }> = stories.length
    ? stories.map(({ part, story }) => ({ parts: [part], name: partFileName(project, part), story: story.number, piece: { from: toSeconds(story.start), to: toSeconds(story.end) }, seconds: toSeconds(story.end - story.start) }))
    : !wanted ? [{ parts: [project.open ?? null], name: partFileName(project, long ? project.open ?? null : null), piece: range, seconds: Math.max(0, (range?.to ?? studio.length) - (range?.from ?? 0)) }]
      : scope === 'film' && !series ? wanted.length ? [{ parts: wanted.map((p) => p.part.id), name: partFileName(project, null), seconds: wanted.reduce((n, p) => n + p.seconds, 0) }] : []
        : wanted.map((p) => ({ parts: [p.part.id], name: partFileName(project, p.part.id), seconds: p.seconds }));
  const targets: Array<ExportFile & { seconds: number }> = pieces.flatMap(({ name, story, seconds, parts, piece }) => sizes.flatMap((size) => spoken.map((lang) => ({ size, lang, parts, piece, seconds,
    name: [name, ...(allSizes.length > 1 ? [sizeKey(size)] : []), ...(lang ? [lang] : []), ...(story ? [story] : [])].join(long && parts[0] && parts.length === 1 ? ' ' : '-') + '.webm' }))));
  const toggle = (lang: string) => setChosen((list) => list.includes(lang) ? list.filter((l) => l !== lang) : [...list, lang]);

  const run = async () => {
    if (!canvas.current || studio.isRendering() || filming.isBusy() || !targets.length || !scopeReady) return;
    const flashes = wanted ? wanted.flatMap((p) => flashWarnings(partView(project, p.part.id)).map((text) => `${partLabel(project, p.number)}: ${text}`)) : flashWarnings(project);
    if (flashes.length && !window.confirm(`${flashes.join('\n')}\n\nFlashing can hurt people with photosensitive epilepsy. Export anyway?`)) return;
    // E-Learning films (EL3): parts the teacher has not checked are a reminder, never a block.
    const unchecked = project.lesson ? project.lesson.parts.filter((p) => !p.checked).length : 0;
    if (unchecked && !window.confirm(lt('unchecked', lessonLang(), { n: unchecked }))) return;
    const controller = new AbortController(); cancel.current = controller;
    const rows: FileRow[] = targets.map(({ lang, name }) => ({ lang, name, state: 'waiting', pct: 0 }));
    const update = (index: number, patch: Partial<FileRow>) => { rows[index] = { ...rows[index]!, ...patch }; setFiles([...rows]); };
    setFiles([...rows]); setWorking(true); setError(''); pause(false);
    studio.setRendering(true);
    const resume = filming.pauseForPlayback();
    try {
      for (const [index, target] of targets.entries()) {
        if (controller.signal.aborted || !canvas.current) break;
        update(index, { state: 'making' });
        try {
          const { video: blob, srt } = await makeFile(studio, canvas.current, target, { captions: captions === 'picture' ? 'picture' : 'none', srt: captions === 'srt', signal: controller.signal, control: control.current,
            progress: (seconds) => update(index, { pct: Math.max(0, Math.min(100, Math.round((seconds / Math.max(0.05, target.seconds)) * 100))) }) });
          save(blob, target.name);
          if (srt) save(srt, target.name.replace(/\.webm$/, '.srt'));
          update(index, { state: 'done', pct: 100, blob });
        } catch (e) {
          if (controller.signal.aborted) { update(index, { state: 'error', error: 'Cancelled.' }); break; }
          update(index, { state: 'error', error: e instanceof Error ? e.message : 'Export failed.' });
        }
      }
      const made = rows.filter((r) => r.state === 'done').length;
      studio.setMessage(made ? `Exported ${made} file${made === 1 ? '' : 's'}.` : 'Nothing was exported.');
    } finally {
      resume(); studio.setRendering(false); setWorking(false); pause(false); cancel.current = null;
    }
  };

  const doneCount = files.filter((f) => f.state === 'done').length;
  const off = working || filming.busy || (studio.rendering && !working);
  const total = all.reduce((n, p) => n + p.seconds, 0), filmed = (list: typeof all) => list.filter((p) => p.seconds > 0).length;
  const many = `${word.toLowerCase()}s`, none = `Nothing is filmed in this ${word.toLowerCase()} yet`;
  const clipScope = { id: 'clip' as const, text: 'Selected shot', icon: Clapperboard, hint: shot ? `${shotName} · ${Math.round(toSeconds(shot.duration))} s` : 'select a shot', ...(shot ? {} : { why: 'Select a picture clip on the timeline first' }) };
  const rangeScope = { id: 'range' as const, text: 'Marked range', icon: Scissors, hint: marked ? `${clock(marked.from)} → ${clock(marked.to)}` : 'set in / out marks', ...(marked ? {} : { why: 'Set In / Out marks on the timeline first (I and O)' }) };
  const partScope = { id: 'part' as const, text: `This ${word.toLowerCase()}`, icon: Flag, hint: open ? `${partLabel(project, open.number)} · ${clock(open.seconds)}` : '', ...(open?.seconds ? {} : { why: none }) };
  const chooseScope = { id: 'choose' as const, text: `Choose ${many}`, icon: CopyCheck, hint: `1 to ${all.length}` };
  const SCOPES: Array<{ id: Scope; text: string; icon: typeof Film; hint: string; why?: string }> = !long
    ? [{ id: 'film', text: 'Full film', icon: Film, hint: `0:00 → ${clock(studio.length)}` }, clipScope, rangeScope]
    : [...(series ? [partScope, { id: 'season' as const, text: 'This season', icon: Layers, hint: `${filmed(season)} of ${season.length} filmed`, ...(filmed(season) ? {} : { why: 'Nothing is filmed in this season yet' }) }, chooseScope]
      : [{ id: 'film' as const, text: 'Whole film', icon: Film, hint: `${clock(total)} · one file`, ...(total ? {} : { why: 'Nothing is filmed yet' }) }, partScope, chooseScope]),
    ...(shot || scope === 'clip' ? [clipScope] : []), ...(marked || scope === 'range' ? [rangeScope] : [])];
  const time = (size: string) => targets.filter((t) => sizeKey(t.size) === size), joined = targets.some((t) => t.parts.length > 1);

  const ready = files.filter((f) => f.blob);
  /** The host opens its own sheet above the Studio, so this window gives way. */
  const send = (film: Blob, name: string) => { sendFilm?.(film, name); if (!working) dialog.current?.close(); };
  return createPortal(<dialog ref={dialog} aria-label="Export" onClose={close} onCancel={(e) => { if (working) { e.preventDefault(); cancel.current?.abort(); } }}
    className="m-auto max-h-[90vh] w-[min(35rem,calc(100vw-2rem))] overflow-hidden rounded-lg border border-ink/20 bg-paper p-0 text-ink shadow-xl backdrop:bg-black/60">
    <div className="flex max-h-[90vh] flex-col">
      <header className="flex items-center gap-2 border-b border-ink/10 px-4 py-3"><Download className="size-4" />
        <div className="flex-1"><h2 className="text-sm font-semibold">Export</h2>
          <p className="flex items-center gap-1 text-[11px] text-ink/60"><Lock className="size-3" />Files are made on this computer. Nothing is uploaded.</p></div>
        <button type="button" className={icon} aria-label="Close export" title="Close (Esc)" disabled={working} onClick={() => dialog.current?.close()}><X className="size-4" /></button></header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <section aria-label="What" className="border-b border-ink/10 px-4 py-3">
          <p className={`${label} mb-1.5`}>What</p>
          <div role="radiogroup" aria-label="What to export" className="grid grid-cols-3 gap-1.5">
            {SCOPES.map(({ id, text, icon: Icon, hint, why }) => <button key={id} type="button" role="radio" aria-checked={scope === id} disabled={off || !!why} title={why ?? `${text}: ${hint}`}
              onClick={() => setScope(id)} className={`flex min-w-0 items-center gap-2.5 rounded-md px-2.5 py-2 text-left disabled:opacity-35 ${scope === id ? 'bg-ink/15 ring-1 ring-ink/50' : 'bg-ink/5 hover:bg-ink/10'}`}>
              <Icon className="size-4 shrink-0" /><span className="min-w-0"><b className="block truncate text-xs">{text}</b><span className="block truncate text-[11px] text-ink/55">{hint}</span></span></button>)}
          </div>
          {scope === 'choose' ? <div role="group" aria-label={`Choose ${many}`} className="mt-2 max-h-48 overflow-y-auto rounded-md border border-ink/10 p-1.5">
            {seasons(project).map(({ season: n, parts: rows }) => { const list = all.filter((p) => p.season === n && p.seconds > 0), every = list.length > 0 && list.every((p) => ticked.includes(p.part.id));
              return <div key={n}>{series ? <label className="flex h-7 items-center gap-2 px-1 text-xs font-semibold"><input type="checkbox" checked={every} disabled={off || !list.length}
                onChange={() => setTicked((t) => every ? t.filter((id) => !list.some((p) => p.part.id === id)) : [...new Set([...t, ...list.map((p) => p.part.id)])])} />Season {n}<span className="flex-1" /><span className="font-normal text-ink/55">{list.length} of {rows.length} filmed</span></label> : null}
              {all.filter((p) => p.season === n).map((p) => <label key={p.part.id} className={`flex h-7 items-center gap-2 px-1 text-xs ${series ? 'pl-6' : ''} ${p.seconds ? '' : 'text-ink/45'}`}>
                <input type="checkbox" checked={p.seconds > 0 && ticked.includes(p.part.id)} disabled={off || !p.seconds} onChange={() => setTicked((t) => t.includes(p.part.id) ? t.filter((id) => id !== p.part.id) : [...t, p.part.id])} />
                <span className="min-w-0 flex-1 truncate">{p.inSeason} · {p.part.title}</span><span className="text-ink/55">{p.seconds ? clock(p.seconds) : 'not filmed'}</span></label>)}</div>; })}
          </div> : null}
        </section>

        <section aria-label="Sizes" className="border-b border-ink/10 px-4 py-3">
          <p className="mb-1.5 flex items-center gap-2"><span className={`${label} flex-1`}>Video files · one for each size</span>{allSizes.length > 1 ? <span className="text-[11px] text-ink/55">{sizes.length} of {allSizes.length}</span> : null}</p>
          {allSizes.map((s) => { const key = sizeKey(s), on = sizes.includes(s);
            return <label key={key} className="flex h-9 items-center gap-2.5 px-1 text-xs">
              <input type="checkbox" checked={on} disabled={off || (on && sizes.length === 1)} title={on && sizes.length === 1 ? 'At least one size' : undefined} onChange={() => setLeftOut((list) => on ? [...list, key] : list.filter((k) => k !== key))} />
              <span className="flex w-10 justify-center text-ink/60"><ShapeIcon width={s.width} height={s.height} /></span>
              <b className={on ? '' : 'text-ink/50'}>{shapeName(s.shape)}</b><span className="text-ink/55">{s.width} × {s.height}</span>
              <span className="flex-1" />{long && on && targets.length ? <span className="text-ink/55">{time(key).length === 1 ? clock(time(key)[0]!.seconds) : `${time(key).length} files`}</span> : null}{s.main && allSizes.length > 1 ? <span className="text-ink/45">Main</span> : null}</label>; })}
          {stories.length ? <p className="mt-1 text-xs text-ink/60">Stories: each size becomes {stories.length} numbered {stories.length === 1 ? 'file' : 'files'}, one for each part.</p> : null}
        </section>

        <section aria-label="Languages" className="border-b border-ink/10 px-4 py-3">
          <p className="mb-1.5 flex items-center gap-2"><span className={`${label} flex-1`}>Languages · one file each</span>{status.length ? <span className="text-[11px] text-ink/55">{languages.length} of {status.length}</span> : null}</p>
          {status.length ? status.map((row) => {
            const info = languageOf(row.lang), on = languages.includes(row.lang), can = usable(row.lang);
            const level = row.level === 'text_voice' ? 'text + voice' : 'captions only';
            const ready = !row.missing.length, text = !can ? 'Nothing in this language yet' : ready ? (row.level === 'text_voice' ? 'Text and voice ready' : 'Captions ready')
              : `Missing: ${row.missing.join(', ')}`;
            return <div key={row.lang} className="flex h-9 items-center gap-2 px-1 text-xs">
              <button type="button" aria-pressed={on} disabled={off || !can} aria-label={`${on ? 'Leave out' : 'Include'} ${info?.label ?? row.lang}`}
                title={!can ? 'Nothing in this language yet' : on ? 'Included — click to leave out' : 'Left out — click to include'} onClick={() => toggle(row.lang)}
                className={`inline-flex size-6 items-center justify-center rounded-md disabled:opacity-35 ${on ? 'bg-ink/15 text-ink ring-1 ring-ink/30' : 'border border-ink/10 text-ink/40'}`}><Check className="size-3.5" /></button>
              <b className="rounded bg-ink/10 px-1.5 py-0.5 text-[10px]">{row.lang.toUpperCase()}</b>
              <span dir={info?.rtl ? 'rtl' : undefined} className={`font-semibold ${on ? '' : 'text-ink/50'}`}>{info?.native ?? row.lang}</span>
              {row.main ? <span className="text-ink/45">main</span> : null}
              <span className="flex-1" /><span className="text-[11px] text-ink/55">{level}</span>
              <Dot state={!can ? 'off' : ready ? 'ok' : 'missing'} title={text} />
            </div>; })
            : <p className="text-xs text-ink/60">No languages set in Film settings: one file with the film as it plays now.</p>}
          {status.length && wordless ? <p className="mt-1 text-xs text-ink/60">No words or voice in this film yet: one file with the film as it plays now.</p> : null}
        </section>

        <section aria-label="Captions" className="border-b border-ink/10 px-4 py-3">
          <p className={`${label} mb-1.5`}>Captions</p>
          <div className="flex items-center gap-2">
            <div role="radiogroup" aria-label="Captions" className="inline-flex gap-0.5 rounded-md border border-ink/10 bg-paper p-0.5">
              {([['picture', 'On the picture'], ['srt', 'Separate .srt'], ['none', 'None']] as const).map(([v, text]) => <button key={v} type="button" role="radio" aria-checked={captions === v} disabled={off}
                className={`rounded px-2.5 py-1 text-xs font-semibold disabled:opacity-35 ${captions === v ? 'bg-ink text-paper' : 'hover:bg-ink/10'}`} onClick={() => setCaptions(v)}>{text}</button>)}
            </div>
            <Help text="Caption look comes from Film settings › Caption look. Separate .srt saves a caption file next to each video, without captions on the picture." />
          </div>
        </section>

        <section aria-label="Video" className="flex items-center gap-2 border-b border-ink/10 px-4 py-2.5 text-xs">
          <Film className="size-3.5 text-ink/60" /><b>Video</b><span className="flex-1" />
          <span className="text-ink/60">{QUALITY[qualityOf(project.size)]} · WebM</span>
          <Help text="Change the sizes, their framing and the story parts in Film settings › Video." /><Settings2 className="size-3.5 text-ink/40" aria-hidden />
        </section>

        <section aria-label="Progress" className={`px-4 py-3 ${files.length || working ? '' : 'hidden'}`}>
          <p className="mb-1.5 flex items-center gap-2"><span className={`${label} flex-1`}>Progress</span>
            <span className="flex items-center gap-1.5 text-[11px] text-ink/55"><Dot state={working ? 'missing' : files.some((f) => f.state === 'error') ? 'error' : 'ok'} title={working ? 'Working' : 'Finished'} />{doneCount} of {files.length} done</span></p>
          {files.map((f) => <div key={f.name} className="flex h-8 items-center gap-2 text-xs">
            <Dot state={f.state === 'done' ? 'ok' : f.state === 'error' ? 'error' : f.state === 'making' ? 'missing' : 'off'} title={f.error ?? { waiting: 'Waiting', making: 'Making the file', done: 'Done', error: 'Failed' }[f.state]} />
            <span className="min-w-0 flex-1 truncate font-mono" title={f.error}>{f.name}</span>
            <span className="inline-block h-1.5 w-28 overflow-hidden rounded-full bg-ink/10"><span className={`block h-full ${f.state === 'done' ? 'bg-green-500' : f.state === 'error' ? 'bg-red-500' : 'bg-amber-400'}`} style={{ width: `${f.pct}%` }} /></span>
            <span className="w-10 text-right text-[11px] text-ink/55">{f.state === 'done' ? 'done' : f.state === 'error' ? 'failed' : `${f.pct}%`}</span>
            <button type="button" className={icon} aria-label={`Save ${f.name}`} title={f.blob ? 'Save file' : 'Save file (when done)'} disabled={!f.blob} onClick={() => f.blob && save(f.blob, f.name)}><Download className="size-3.5" /></button>
            {sendFilm ? <button type="button" className={icon} aria-label={`Send ${f.name} to Content Planner`} title={f.blob ? 'Send to Content Planner…' : 'Send to Content Planner (when done)'} disabled={!f.blob} onClick={() => f.blob && send(f.blob, f.name)}><Send className="size-3.5" /></button> : null}
          </div>)}
          <canvas ref={canvas} aria-label="Export preview" className={`mt-2 w-full rounded-md bg-black ${working ? '' : 'hidden'}`} style={{ maxHeight: '10rem', objectFit: 'contain' }} />
          {working ? <p className="mt-1 text-[11px] text-ink/55">{paused ? 'Paused. Go on when you like.' : `${joined ? 'Chapters are made one after another and joined. ' : ''}Keep this window open. If you hide it, the export waits and goes on when you come back.`}</p> : null}
        </section>
        {error ? <p role="status" className="px-4 pb-2 text-xs text-ink/70">{error}</p> : null}
      </div>

      <footer className="flex items-center gap-2 border-t border-ink/10 px-4 py-3">
        <span className="min-w-0 flex-1 truncate text-[11px] text-ink/60" title={targets.map((t) => t.name).join(', ')}>{targets.length ? `Files: ${targets.map((t) => t.name).join(', ')}` : !scopeReady ? `Nothing filmed to export here.` : 'Choose at least one language.'}</span>
        {working ? <button type="button" className={button} onClick={() => pause(!paused)}>{paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}{paused ? 'Go on' : 'Pause'}</button> : null}
        {working ? <button type="button" className={button} onClick={() => cancel.current?.abort()}>Cancel</button>
          : <button type="button" className={button} onClick={() => dialog.current?.close()}>{doneCount ? 'Done' : 'Cancel'}</button>}
        {sendFilm && !working && ready.length === 1 ? <button type="button" className={button} onClick={() => send(ready[0]!.blob!, ready[0]!.name)}><Send className="size-3.5" />Send to Content Planner…</button> : null}
        <button type="button" className={primary} disabled={off || !targets.length || !scopeReady} onClick={() => void run().catch((e) => setError(e instanceof Error ? e.message : 'Export failed.'))}>
          <Download className="size-3.5" />{working ? 'Exporting…' : `Export ${targets.length} file${targets.length === 1 ? '' : 's'}`}</button>
      </footer>
    </div>
  </dialog>, document.body);
}
