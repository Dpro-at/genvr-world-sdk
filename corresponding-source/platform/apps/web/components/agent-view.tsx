'use client';

import type { AvatarLook } from '@genvr/contracts';
import type { AgentViewFrom, GenvrRuntime } from '@genvr/runtime';
import { ArrowLeft, Check, ChevronDown, ChevronLeft, ChevronRight, CircleDot, Eye, LampDesk, Maximize, MessageSquare, Minimize, Mouse, PersonStanding, Search, Square, User } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { AvatarSketch } from './avatar-sketch';

/** Someone to look through: `id` is the player id in the runtime. */
export interface AgentViewRow { id: string; name: string; note?: string; working?: boolean; look: AvatarLook }

const bar = 'pointer-events-auto inline-flex h-10 items-center gap-2 rounded-lg bg-surface/95 px-3 text-sm font-bold shadow-lg ring-1 ring-ink/10 hover:bg-surface';
const line = 'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm font-semibold hover:bg-ink/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-ink';
const Face = ({ look }: { look: AvatarLook }) => <span className="size-7 shrink-0 overflow-hidden rounded-md bg-paper"><AvatarSketch look={look} focus="portrait" className="size-full" /></span>;

/**
 * The bar over the world while testing (boards V2–V4): who you are, their eyes or behind them, full screen and back.
 * Nothing else covers the world. A click on an agent opens the small menu.
 */
export function AgentView({ runtime, rows, onStop, onSeen, onChat }: {
  runtime: RefObject<GenvrRuntime | null>;
  rows: readonly AgentViewRow[];
  onStop: () => void;
  /** Told when someone else's view starts or ends. */
  onSeen?: (seen: boolean) => void;
  /** Opens the host's chat with an agent; without it the menu has no such line. */
  onChat?: ((id: string) => void) | undefined;
}) {
  const [view, setView] = useState<{ id: string; from: AgentViewFrom } | null>(null);
  const [list, setList] = useState(false), [query, setQuery] = useState('');
  const [menu, setMenu] = useState<{ row: AgentViewRow; x: number; y: number } | null>(null);
  const [full, setFull] = useState(false), root = useRef<HTMLDivElement>(null);
  const byId = useMemo(() => new Map(rows.map((row) => [row.id, row])), [rows]);
  const now = view ? byId.get(view.id) : undefined;
  const see = (id: string, from: AgentViewFrom) => { setList(false); setMenu(null); if (runtime.current?.setAgentView({ id, from })) setView({ id, from }); };
  const self = () => { setList(false); setMenu(null); runtime.current?.setAgentView(null); setView(null); };
  const step = (by: number) => { const at = rows.findIndex((row) => row.id === view?.id); if (at >= 0) see(rows[(at + by + rows.length) % rows.length]!.id, view!.from); };
  const fullscreen = () => { void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => undefined); };
  const seen = Boolean(view);
  useEffect(() => { onSeen?.(seen); }, [seen]);
  useEffect(() => () => { runtime.current?.setAgentView(null); onSeen?.(false); }, []);
  // The runtime leaves the view by itself (the agent is gone, a ride starts): the bar follows.
  useEffect(() => {
    const timer = setInterval(() => setView((old) => { const real = runtime.current?.agentView() ?? null; return old?.id === real?.id && old?.from === real?.from ? old : real && { id: real.id, from: real.from }; }), 400);
    const onFull = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFull); onFull();
    return () => { clearInterval(timer); document.removeEventListener('fullscreenchange', onFull); };
  }, [runtime]);
  // Typing in the search never walks.
  useEffect(() => {
    const world = runtime.current;
    if (!list || !world) return;
    world.setControlsEnabled(false);
    return () => world.setControlsEnabled(true);
  }, [list, runtime]);
  useEffect(() => {
    let down: { x: number; y: number } | null = null;
    const onDown = (event: PointerEvent) => {
      if (event.target instanceof HTMLCanvasElement) { down = { x: event.clientX, y: event.clientY }; setMenu(null); setList(false); } else down = null;
    };
    const onUp = (event: PointerEvent) => {
      if (!down || event.button !== 0 || Math.hypot(event.clientX - down.x, event.clientY - down.y) > 5) return;
      const id = runtime.current?.playerAt(event.clientX, event.clientY), row = id ? byId.get(id) : undefined, box = root.current?.getBoundingClientRect();
      if (row && box) setMenu({ row, x: Math.max(8, Math.min(event.clientX - box.left + 12, box.width - 244)), y: Math.max(60, Math.min(event.clientY - box.top - 20, box.height - 190)) });
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
      if (event.key === 'Escape' && !event.defaultPrevented) {
        if (list || menu) { setList(false); setMenu(null); } else if (view) self(); else if (!document.querySelector('[role=dialog]')) onStop();
      } else if (event.code === 'KeyF' && !typing && !event.repeat) fullscreen();
    };
    window.addEventListener('pointerdown', onDown, true); window.addEventListener('pointerup', onUp, true); window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('pointerdown', onDown, true); window.removeEventListener('pointerup', onUp, true); window.removeEventListener('keydown', onKey); };
  });
  const found = query.trim().toLowerCase(), shown = rows.filter((row) => !found || `${row.name} ${row.note ?? ''}`.toLowerCase().includes(found));
  const eyes = (from: AgentViewFrom, icon: ReactNode, text: string) => (
    <button type="button" aria-pressed={view?.from === from} onClick={() => see(view!.id, from)} className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 ${view?.from === from ? 'bg-ink text-on-brand' : 'hover:bg-ink/10'}`}>{icon}<span className="hidden sm:inline">{text}</span></button>
  );
  return (
    <div ref={root} onClick={(event) => { if (event.detail) (event.target as Element).closest('button')?.blur(); }} className="pointer-events-none absolute inset-0 z-30 text-ink">
      <div className="absolute left-3 top-3 flex items-center gap-1.5">
        {view && rows.length > 1 ? <button type="button" title="Previous agent" aria-label="Previous agent" onClick={() => step(-1)} className={`${bar} !px-2.5`}><ChevronLeft className="size-4" aria-hidden /></button> : null}
        {rows.length ? (
          <button type="button" aria-haspopup="listbox" aria-expanded={list} title="Choose who you are" onClick={() => { setMenu(null); setQuery(''); setList(!list); }} className={bar}>
            {now ? <Face look={now.look} /> : <User className="size-4" aria-hidden />}{now?.name ?? 'You'}{now?.note ? <span className="hidden font-medium text-ink/55 sm:inline">{now.note}</span> : null}<ChevronDown className="size-3.5" aria-hidden />
          </button>
        ) : null}
        {view && rows.length > 1 ? <button type="button" title="Next agent" aria-label="Next agent" onClick={() => step(1)} className={`${bar} !px-2.5`}><ChevronRight className="size-4" aria-hidden /></button> : null}
        {view ? <span role="group" aria-label="Seen from" className={`${bar} !gap-0.5 !px-1`}>{eyes('eyes', <Eye className="size-4" aria-hidden />, 'Eyes')}{eyes('behind', <PersonStanding className="size-4" aria-hidden />, 'Behind')}</span> : null}
      </div>
      <div className="absolute right-3 top-3 flex gap-1.5">
        <button type="button" title={full ? 'Leave full screen (F)' : 'Full screen (F)'} aria-label={full ? 'Leave full screen' : 'Full screen'} onClick={(event) => { fullscreen(); event.currentTarget.blur(); }} className={`${bar} !px-2.5`}>{full ? <Minimize className="size-4" aria-hidden /> : <Maximize className="size-4" aria-hidden />}</button>
        <button type="button" title="Back to editing (Esc)" onClick={onStop} className={`${bar} !bg-brand !text-on-brand`}><Square className="size-3.5" aria-hidden />Stop test</button>
      </div>
      {list ? (
        <div className="pointer-events-auto absolute left-3 top-16 flex max-h-[min(32rem,calc(100%-5rem))] w-72 flex-col rounded-xl bg-surface p-2 shadow-2xl ring-1 ring-ink/10">
          <label className="mb-1 flex items-center gap-2 rounded-lg bg-paper px-2.5 py-2 text-sm"><Search className="size-4 text-ink/55" aria-hidden />
            <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${rows.length} agents`} aria-label="Search agents" className="min-w-0 flex-1 bg-transparent outline-none" /></label>
          <div role="listbox" aria-label="Who you are" className="min-h-0 overflow-y-auto">
            {found ? null : <button type="button" role="option" aria-selected={!view} onClick={self} className={`${line} ${view ? '' : 'bg-ink/10'}`}><span className="grid size-7 place-items-center"><User className="size-5" aria-hidden /></span><span className="flex-1">You</span>{view ? null : <Check className="size-4" aria-hidden />}</button>}
            {shown.map((row) => (
              <button key={row.id} type="button" role="option" aria-selected={view?.id === row.id} onClick={() => see(row.id, view?.from ?? 'eyes')} className={`${line} [contain-intrinsic-size:auto_48px] [content-visibility:auto] ${view?.id === row.id ? 'bg-ink/10' : ''}`}>
                <Face look={row.look} /><span className="min-w-0 flex-1"><span className="block truncate">{row.name}</span>{row.note ? <span className="block truncate text-xs font-medium text-ink/55">{row.note}</span> : null}</span>
                {row.working ? <span title="At work"><LampDesk className="size-4 text-ink/55" aria-label="At work" /></span> : <span title="Free now"><CircleDot className="size-4 text-ink/30" aria-label="Free now" /></span>}
              </button>
            ))}
            {shown.length ? null : <p className="px-2.5 py-3 text-sm text-ink/55">Nobody with this name.</p>}
          </div>
        </div>
      ) : null}
      {menu ? (
        <div role="menu" aria-label={menu.row.name} style={{ left: menu.x, top: menu.y }} className="pointer-events-auto absolute w-56 rounded-xl bg-surface p-1.5 shadow-2xl ring-1 ring-ink/10">
          <p className="mb-1 flex items-center gap-2.5 border-b border-ink/10 px-2 pb-2 pt-1 text-sm font-bold"><Face look={menu.row.look} /><span className="min-w-0"><span className="block truncate">{menu.row.name}</span>{menu.row.note ? <span className="block truncate text-xs font-medium text-ink/55">{menu.row.note}</span> : null}</span></p>
          <button type="button" role="menuitem" onClick={() => see(menu.row.id, 'eyes')} className={line}><Eye className="size-4" aria-hidden />See through their eyes</button>
          <button type="button" role="menuitem" onClick={() => see(menu.row.id, 'behind')} className={line}><PersonStanding className="size-4" aria-hidden />Follow from behind</button>
          {onChat ? <button type="button" role="menuitem" onClick={() => { setMenu(null); onChat(menu.row.id); }} className={line}><MessageSquare className="size-4" aria-hidden />Open chat</button> : null}
        </div>
      ) : null}
      {now ? (
        <p className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-5 whitespace-nowrap rounded-lg bg-surface/95 px-4 py-2.5 text-xs font-bold shadow-lg ring-1 ring-ink/10">
          <span className="flex items-center gap-1.5"><Mouse className="size-4" aria-hidden />Look around</span>
          <span className="flex items-center gap-1.5"><span className="rounded bg-ink px-1.5 py-0.5 text-on-brand">W A S D</span>Walk as {now.name}</span>
          <span className="flex items-center gap-1.5"><ArrowLeft className="size-4" aria-hidden />Esc: back to you</span>
        </p>
      ) : null}
    </div>
  );
}
