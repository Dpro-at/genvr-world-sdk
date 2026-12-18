'use client';

import { FILM_LOOKS, LOOK_GROUPS, type FilmLook, type LookGroup } from '@genvr/film';
import { useState } from 'react';
import { Badge } from './ui-content';

const GROUP_NAMES: Record<LookGroup, string> = { film: 'Film', motion: 'Motion', cartoon: 'Cartoon', anime: 'Anime', screen: 'Screen' };
/** Screen looks (FL7) are made from a screen recording; their line says how they show it. */
const SCREEN_LINES: Record<string, string> = {
  'screen-app-tutorial': 'Wide 16:9 · zoom on each click',
  'screen-website-tour': 'Wide 16:9 · browser frame',
  'screen-short-post': 'Tall 9:16 · big captions',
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

const GROUP_TINTS: Record<LookGroup, string> = { film: '#2A303C', motion: '#0E7490', cartoon: '#B45309', anime: '#7C3AED', screen: '#334155' };
/** The look's picture, or a plain tile with its name while the picture is not installed. */
function LookCover({ look }: { look: FilmLook }) {
  const [missing, setMissing] = useState(false);
  if (look.group === 'screen') return <ScreenCover id={look.id} />;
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
        <span className="ml-auto text-sm text-ink/60">Every look is our own. Pick one to open its example film.</span>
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
