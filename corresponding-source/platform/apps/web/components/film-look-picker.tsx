'use client';

import { FILM_LOOKS, LOOK_GROUPS, type FilmLook, type LookGroup } from '@genvr/film';
import { useState } from 'react';
import { Badge } from './ui-content';

const GROUP_NAMES: Record<LookGroup, string> = { film: 'Film', motion: 'Motion', cartoon: 'Cartoon', anime: 'Anime', screen: 'Screen', elearning: 'E-Learning' };
/** Screen looks (FL7) are made from a screen recording; their line says how they show it. */
const SCREEN_LINES: Record<string, string> = {
  'screen-app-tutorial': 'Wide 16:9 · zoom on each click',
  'screen-website-tour': 'Wide 16:9 · browser frame',
  'screen-short-post': 'Tall 9:16 · big captions',
  'learn-lesson': 'Unterrichtsvideo · 16:9 · key terms, recap',
  'learn-whiteboard': 'Tafelbild-Erklärung · drawn while explained',
  'learn-course-episode': 'Kursfolge · course = series',
  'learn-short-clip': 'Lernclip · 9:16 · one idea',
  'learn-quiz': 'Quizvideo · question, pause, answer',
  'learn-language': 'Sprachlektion · word, picture, spoken',
  'learn-step-by-step': 'Schritt für Schritt · numbered steps',
};

/** A drawn cover for a Screen look until its picture is made: a laptop or a phone with a pointer. */
function ScreenCover({ id }: { id: string }) {
  const tall = id === 'screen-short-post';
  return (
    <div aria-hidden className="relative flex aspect-[4/3] w-full items-center justify-center bg-[#E9ECF1]">
      <div className={`relative rounded-lg border-[6px] border-[#2A303C] bg-white ${tall ? 'h-[78%] w-[30%] rounded-2xl' : 'h-[58%] w-[62%]'}`}>
        <div className="m-[8%] h-[22%] rounded bg-[#0E7490]" />
        <div className="mx-[8%] h-[8%] w-1/2 rounded bg-[#C9CFD9]" />
        <svg viewBox="0 0 24 24" className="absolute left-[55%] top-[45%] size-6 drop-shadow" aria-hidden><path d="M5 3l14 8-6 2-2 6z" fill="#0B0D12" stroke="#fff" strokeWidth="1.5" /></svg>
      </div>
    </div>
  );
}

/** The cover of a film look on the create page (see public/create/README.md). */
export const lookCover = (id: string) => `/create/looks/${id}.webp`;

const GROUP_TINTS: Record<LookGroup, string> = { film: '#2A303C', motion: '#0E7490', cartoon: '#B45309', anime: '#7C3AED', screen: '#334155', elearning: '#065F46' };

/** Drawn covers for the E-Learning looks (EL1), until their pictures are made. */
function LearnCover({ id }: { id: string }) {
  const box = 'relative aspect-[4/3] w-full overflow-hidden';
  const bar = (left: string, top: string, width: string, height: string, color: string, round = '4px') =>
    <span className="absolute" style={{ left, top, width, height, background: color, borderRadius: round }} />;
  if (id === 'learn-whiteboard') return <div aria-hidden className={box} style={{ background: '#F7F5EF' }}>{bar('12%', '18%', '40%', '6%', '#1F2937')}
    <svg viewBox="0 0 100 60" className="absolute left-[12%] top-[32%] h-1/2 w-3/5"><path d="M2 50 Q25 5 50 30 T98 12" fill="none" stroke="#0E7490" strokeWidth="2.5" /><circle cx="50" cy="30" r="3" fill="#E5484D" /></svg>
    <span className="absolute right-[10%] top-[20%] h-[44%] w-[8%] rotate-[18deg] rounded bg-[#D97706]" /></div>;
  if (id === 'learn-quiz') return <div aria-hidden className={box} style={{ background: '#1E1B4B' }}>{bar('12%', '16%', '76%', '16%', '#F2F3F5', '6px')}
    {['#22C55E', '#F59E0B', '#3B82F6', '#E5484D'].map((c, i) => <span key={c} className="absolute rounded-md" style={{ left: `${12 + (i % 2) * 39}%`, top: `${42 + Math.floor(i / 2) * 22}%`, width: '37%', height: '17%', background: c }} />)}</div>;
  if (id === 'learn-language') return <div aria-hidden className={box} style={{ background: '#FEF3C7' }}><span className="absolute left-[14%] top-[18%] h-[58%] w-[32%] rounded-full bg-[#E5484D]" />
    {bar('53%', '30%', '34%', '9%', '#1F2937')}{bar('53%', '46%', '24%', '7%', '#9CA3AF')}{bar('53%', '58%', '28%', '7%', '#9CA3AF')}</div>;
  if (id === 'learn-step-by-step') return <div aria-hidden className={box} style={{ background: '#ECFDF5' }}>{[0, 1, 2].map((i) => (
    <span key={i} className="absolute flex justify-center rounded-lg bg-white ring-2 ring-[#A7F3D0]" style={{ left: `${10 + i * 28}%`, top: '30%', width: '22%', height: '46%' }}>
      <span className="mt-[12%] flex size-6 items-center justify-center rounded-full bg-[#059669] text-xs font-bold text-white">{i + 1}</span></span>))}</div>;
  if (id === 'learn-short-clip') return <div aria-hidden className={box} style={{ background: '#0F172A' }}><span className="absolute left-[38%] top-[8%] h-[84%] w-[24%] rounded-xl border-[3px] border-[#334155] bg-[#F8FAFC]">
    <span className="mx-[12%] mt-[16%] block h-[30%] rounded bg-[#0E7490]" /><span className="mx-[12%] mt-[10%] block h-[8%] rounded bg-[#1F2937]" /></span></div>;
  if (id === 'learn-course-episode') return <div aria-hidden className={box} style={{ background: '#EEF2FF' }}>{['#C7D2FE', '#A5B4FC', '#6366F1'].map((c, i) => (
    <span key={c} className="absolute rounded-lg ring-2 ring-white" style={{ left: `${12 + i * 6}%`, top: `${20 + i * 6}%`, width: '56%', height: '50%', background: c }} />))}</div>;
  return <div aria-hidden className={box} style={{ background: '#F1F5F9' }}>{bar('10%', '16%', '46%', '10%', '#1F2937')}{bar('10%', '34%', '36%', '6%', '#94A3B8')}{bar('10%', '46%', '40%', '6%', '#94A3B8')}
    {bar('10%', '62%', '26%', '13%', '#FDE68A', '999px')}<span className="absolute right-[10%] top-[22%] h-[52%] w-[28%] rounded-full bg-[#0E7490]" /></div>;
}
/** The look's picture, or a plain tile with its name while the picture is not installed. */
function LookCover({ look }: { look: FilmLook }) {
  const [missing, setMissing] = useState(false);
  // Screen and E-Learning looks show their picture when it is installed, else their drawn cover.
  if (missing && look.group === 'screen') return <ScreenCover id={look.id} />;
  if (missing && look.group === 'elearning') return <LearnCover id={look.id} />;
  if (missing) return (
    <div aria-hidden className="flex aspect-[4/3] w-full items-center justify-center p-4 text-center text-sm font-semibold text-white/90" style={{ background: GROUP_TINTS[look.group] }}>{look.name}</div>
  );
  return <img src={lookCover(look.id)} alt="" width={384} height={384} loading="lazy" className="aspect-[4/3] w-full object-cover" onError={() => setMissing(true)} />;
}

/**
 * The Films side of the create page (board FL3): the film looks by group. Picking one opens that
 * look's example film to edit (an empty film in the look when no example is installed); nothing is
 * generated until the person asks for it in the chat.
 */
export function FilmLookPicker({ busy, onPick }: { busy: string | null; onPick: (look: FilmLook) => void }) {
  const [group, setGroup] = useState<LookGroup | 'all'>('all');
  const shown = group === 'all' ? FILM_LOOKS : FILM_LOOKS.filter((look) => look.group === group);
  const chip = (id: LookGroup | 'all', name: string, count: number) => (
    <button
      key={id}
      type="button"
      aria-pressed={group === id}
      onClick={() => setGroup(id)}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold ring-1 transition ${group === id ? 'bg-ink text-paper ring-ink' : 'bg-surface text-ink/80 ring-ink/10 hover:ring-ink/30'}`}
    >
      {name}
      <span className={group === id ? 'text-paper/70' : 'text-ink/50'}>{count}</span>
    </button>
  );
  return (
    <section aria-label="Film looks">
      <div className="mb-5 flex flex-wrap items-center gap-2" role="group" aria-label="Look groups">
        {chip('all', 'All', FILM_LOOKS.length)}
        {LOOK_GROUPS.map((id) => chip(id, GROUP_NAMES[id], FILM_LOOKS.filter((look) => look.group === id).length))}
        <span className="ml-auto text-sm text-ink/60">Choose a look to start a film. Installed examples open in the editor.</span>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {shown.map((look) => (
          <button
            key={look.id}
            type="button"
            disabled={busy !== null}
            onClick={() => onPick(look)}
            className="group overflow-hidden rounded-[var(--radius-card)] bg-surface text-left shadow-sm ring-1 ring-ink/5 transition hover:-translate-y-1 hover:shadow-lg disabled:pointer-events-none disabled:opacity-50"
          >
            <LookCover look={look} />
            <div className="flex items-start justify-between gap-2 p-3">
              <div className="min-w-0">
                <h2 className="truncate text-base font-extrabold">{look.name}</h2>
                <p className="text-xs text-ink/60">{SCREEN_LINES[look.id] ?? GROUP_NAMES[look.group]}</p>
              </div>
              {busy === look.id ? <Badge tone="good">Creating…</Badge> : null}
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
