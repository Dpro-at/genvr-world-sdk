'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { SIZE_TIERS, type SizeTier } from '@genvr/contracts';
import { Check, ChevronDown, FolderOpen, Globe, Loader, MapPin, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { Scene } from '@genvr/film';
import type { StudioFilming } from '../../../lib/use-studio-filming';
import { STYLE_CARDS, styleName, type StyleId } from '../../../lib/styles';
import { filmWorlds, useFilmWorlds, type FilmWorld, type FilmWorldsHost, type MyWorld } from '../../../lib/video-studio/film-worlds';

const row = 'flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-ink/10 focus:bg-ink/10 focus:outline-none disabled:opacity-40';
const field = 'mt-1 w-full rounded-md border border-ink/15 bg-paper px-2 py-1.5 text-sm text-ink';
const primary = 'inline-flex h-9 items-center gap-1.5 rounded-md bg-ink px-4 text-sm font-bold text-paper disabled:opacity-40';
const quiet = 'inline-flex h-9 items-center gap-1.5 rounded-md bg-ink/10 px-4 text-sm font-bold hover:bg-ink/15';
const problem = (e: unknown) => e instanceof Error ? e.message : 'That did not work. Try again.';
/** The picture of a world's look; its icon when the picture is not there. */
const Picture = ({ style, className }: { style?: string; className: string }) => { const [gone, setGone] = useState(false), card = STYLE_CARDS.find((c) => c.id === style);
  return card && !gone ? <img src={card.image} alt="" draggable={false} onError={() => setGone(true)} className={`shrink-0 object-cover ${className}`} /> : <span aria-hidden className={`flex shrink-0 items-center justify-center bg-ink/10 text-ink/50 ${className}`}><Globe className="size-4" /></span>; };

function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  return createPortal(<div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4" onPointerDown={(e) => { if (e.target === e.currentTarget) close(); }} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') close(); }}>
    <section role="dialog" aria-modal="true" aria-label={title} className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl bg-surface p-4 text-ink shadow-2xl ring-1 ring-ink/10">
      <header className="mb-3 flex items-center"><h2 className="flex-1 text-base font-bold">{title}</h2><button type="button" aria-label="Close" title="Close (Esc)" onClick={close} className="rounded-md p-1.5 hover:bg-ink/10"><X className="size-4" /></button></header>{children}</section></div>, document.body);
}

function NewWorld({ worlds, done, close }: { worlds: FilmWorldsHost; done: (id: string) => void; close: () => void }) {
  const [title, setTitle] = useState(`World ${worlds.list.length + 1}`), [style, setStyle] = useState<StyleId>(filmWorlds.current()?.style ?? 'blocky'), [sizeTier, setSize] = useState<SizeTier>('compact'), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const make = async () => { setBusy(true); setError(''); try { const id = await worlds.create({ title: title.trim(), style, sizeTier }); done(id); } catch (e) { setError(problem(e)); setBusy(false); } };
  return <Dialog title="New world" close={close}>{/* No form: an embedding host may forbid form submission. */}<div onKeyDown={(e) => { if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT' && title.trim() && !busy) void make(); }} className="space-y-3">
    <label className="block text-xs text-ink/60">Name<input autoFocus className={field} maxLength={120} value={title} onFocus={(e) => e.target.select()} onChange={(e) => setTitle(e.target.value)} /></label>
    <div role="radiogroup" aria-label="Look" className="grid grid-cols-3 gap-2">{STYLE_CARDS.filter((c) => c.ready).map((c) => <button key={c.id} type="button" role="radio" aria-checked={style === c.id} onClick={() => setStyle(c.id)}
      className={`relative overflow-hidden rounded-xl text-left ring-2 ${style === c.id ? 'ring-ink' : 'ring-transparent hover:ring-ink/25'}`}><Picture style={c.id} className="h-20 w-full" /><b className="block bg-ink/5 px-2 py-1.5 text-xs">{c.name}</b>{style === c.id ? <span className="absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-ink text-paper"><Check className="size-3" /></span> : null}</button>)}</div>
    <label className="block text-xs text-ink/60">Size<select className={field} value={sizeTier} onChange={(e) => setSize(e.target.value as SizeTier)}>{Object.entries(SIZE_TIERS).map(([id, t]) => <option key={id} value={id}>{id[0]!.toUpperCase() + id.slice(1)} · {t.sideMeters >= 1000 ? `${t.sideMeters / 1000} km` : `${t.sideMeters} m`}</option>)}</select></label>
    <p className="text-xs text-ink/60">It starts empty, on flat ground.</p>
    {error ? <p role="alert" className="text-xs font-bold text-red-500">{error}</p> : null}
    <footer className="flex justify-end gap-2"><button type="button" className={quiet} onClick={close}>Cancel</button><button type="button" className={primary} disabled={busy || !title.trim()} onClick={() => void make()}>{busy ? <Loader className="size-4 animate-spin" /> : <Plus className="size-4" />}Make it</button></footer>
  </div></Dialog>;
}

function MyWorlds({ worlds, done, close }: { worlds: FilmWorldsHost; done: (id: string) => void; close: () => void }) {
  const [list, setList] = useState<MyWorld[] | null>(null), [picked, setPicked] = useState<string[]>([]), [busy, setBusy] = useState(false), [error, setError] = useState(''), room = worlds.limit - worlds.list.length;
  useEffect(() => { let live = true; worlds.mine().then((rows) => { if (live) setList(rows); }, (e) => { if (live) { setList([]); setError(problem(e)); } }); return () => { live = false; }; }, []);
  const add = async () => { setBusy(true); setError(''); try { done((await worlds.addMine(picked))[0]!); } catch (e) { setError(problem(e)); setBusy(false); } };
  return <Dialog title="From my worlds" close={close}>
    <div className="min-h-24 flex-1 overflow-y-auto">{!list ? <p className="flex items-center gap-2 p-3 text-sm text-ink/60"><Loader className="size-4 animate-spin" />Looking for your worlds</p> : !list.length ? <p className="p-3 text-sm text-ink/60">{error ? '' : 'You have no games yet. Choose New world instead.'}</p>
      : <div className="grid grid-cols-3 gap-2 p-0.5">{list.map((w) => { const on = picked.includes(w.id); return <button key={w.id} type="button" aria-pressed={on} disabled={!on && picked.length >= room} title={w.title} onClick={() => setPicked(on ? picked.filter((x) => x !== w.id) : [...picked, w.id])}
        className={`relative overflow-hidden rounded-xl text-left ring-2 disabled:opacity-40 ${on ? 'ring-ink' : 'ring-transparent hover:ring-ink/25'}`}><Picture style={w.style} className="h-20 w-full" /><b dir="auto" className="block truncate bg-ink/5 px-2 pt-1.5 text-xs">{w.title}</b><span className="block bg-ink/5 px-2 pb-1.5 text-[11px] text-ink/55">{w.style ? styleName(w.style) : 'World'}</span>
        {on ? <span className="absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-ink text-paper"><Check className="size-3" /></span> : null}</button>; })}</div>}</div>
    <p className="mt-3 text-xs text-ink/60">The film gets copies. Your games stay as they are.</p>
    {error ? <p role="alert" className="mt-1 text-xs font-bold text-red-500">{error}</p> : null}
    <footer className="mt-3 flex justify-end gap-2"><button type="button" className={quiet} onClick={close}>Cancel</button><button type="button" className={primary} disabled={busy || !picked.length} onClick={() => void add()}>{busy ? <Loader className="size-4 animate-spin" /> : <Plus className="size-4" />}Add {picked.length > 1 ? `${picked.length} worlds` : 'world'}</button></footer>
  </Dialog>;
}

/**
 * Board G22: a button with a world's name; its menu lists the worlds of this film, a new one and the owner's own.
 * `pick` gets the chosen one, also right after it was made.
 */
export function WorldButton({ filming, chosen, muted, pick, label, className, manage = false }: { filming: StudioFilming; chosen: FilmWorld | null; muted?: boolean; pick: (id: string) => void; label: string; className: string; /** Rename and take out (the top bar's menu). */ manage?: boolean }) {
  const worlds = useFilmWorlds(), [at, setAt] = useState<{ x: number; y: number } | null>(null), [ask, setAsk] = useState<'new' | 'mine' | null>(null), [naming, setNaming] = useState<string | null>(null), menu = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (!at) return; menu.current?.querySelector<HTMLButtonElement>('button')?.focus();
    const outside = (e: PointerEvent) => { if (!menu.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setAt(null); }, esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setAt(null); button.current?.focus(); } };
    document.addEventListener('pointerdown', outside); document.addEventListener('keydown', esc, true); return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', esc, true); }; }, [!at]);
  if (!worlds) return null;
  const off = filming.busy || filming.studio.rendering, scenes = filming.studio.project.scenes ?? [], full = worlds.list.length >= worlds.limit, count = (id: string) => scenes.filter((s) => s.world === id).length;
  const tryIt = (work: () => void) => { try { work(); } catch (e) { filming.studio.setMessage(problem(e)); } }, choose = (id: string) => { setAt(null); setAsk(null); pick(id); };
  return <><button ref={button} type="button" disabled={off} aria-haspopup="menu" aria-expanded={!!at} aria-label={`${label}: ${chosen?.title ?? 'not chosen'}`} title={off ? 'Wait for the studio' : label} className={className}
      onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setNaming(null); setAt(at ? null : { x: Math.max(8, Math.min(r.left, innerWidth - 296)), y: Math.min(r.bottom + 4, innerHeight - Math.min(420, 110 + worlds.list.length * 48)) }); }}>
      <MapPin className="size-3.5 shrink-0" /><span dir="auto" className={`min-w-0 truncate ${muted ? 'text-ink/60' : ''}`}>{chosen?.title ?? 'Choose a world'}</span><ChevronDown className="size-3 shrink-0" /></button>
    {at ? createPortal(<div ref={menu} role="menu" aria-label="Worlds of this film" className="fixed z-[100] max-h-[420px] w-72 overflow-y-auto rounded-xl border border-ink/15 bg-surface p-1.5 text-ink shadow-2xl" style={{ left: at.x, top: at.y }}>
      {worlds.list.map((w) => { const n = count(w.id), detail = `${styleName(w.style)}${n ? ` · ${n} scene${n === 1 ? '' : 's'}` : ''}${w.current ? ' · open now' : ''}`; return <div key={w.id} className="group flex items-center rounded-lg hover:bg-ink/10">
        {naming === w.id ? <input autoFocus aria-label="Name of the world" className={`${field} m-1`} maxLength={120} defaultValue={w.title} onFocus={(e) => e.target.select()} onBlur={() => setNaming(null)} onKeyDown={(e) => { if (e.key === 'Enter') { const title = e.currentTarget.value.trim(); setNaming(null); if (title && title !== w.title) tryIt(() => worlds.rename(w.id, title)); } if (e.key === 'Escape') { e.stopPropagation(); setNaming(null); } }} />
          : <><button type="button" role="menuitemradio" aria-checked={w.id === chosen?.id} className={`${row} min-w-0 hover:bg-transparent`} onClick={() => choose(w.id)}><Picture style={w.style} className="h-8 w-12 rounded-md" /><span className="min-w-0 flex-1"><b dir="auto" className="block truncate text-xs">{w.title}</b><span className="block truncate text-[11px] text-ink/55">{detail}</span></span>{w.id === chosen?.id ? <Check className="size-4 shrink-0" /> : null}</button>
            {manage ? <span className="flex shrink-0 pr-1 opacity-0 focus-within:opacity-100 group-hover:opacity-100"><button type="button" className="rounded p-1.5 hover:bg-ink/10" aria-label={`Rename ${w.title}`} title="Rename" onClick={() => setNaming(w.id)}><Pencil className="size-3.5" /></button>
              {!w.current && !n ? <button type="button" className="rounded p-1.5 text-red-500 hover:bg-ink/10" aria-label={`Take ${w.title} out of the film`} title="Take out of the film" onClick={() => { if (window.confirm(`Take “${w.title}” out of this film? What was built in this copy is lost. Your games stay as they are.`)) tryIt(() => worlds.remove(w.id)); }}><Trash2 className="size-3.5" /></button> : null}</span> : null}</>}</div>; })}
      <hr className="my-1 border-ink/10" />
      <button type="button" role="menuitem" className={row} disabled={full} title={full ? `A film has at most ${worlds.limit} worlds` : undefined} onClick={() => { setAt(null); setAsk('new'); }}><Plus className="size-4" /><b className="text-xs">New world…</b></button>
      <button type="button" role="menuitem" className={row} disabled={full} title={full ? `A film has at most ${worlds.limit} worlds` : undefined} onClick={() => { setAt(null); setAsk('mine'); }}><FolderOpen className="size-4" /><b className="text-xs">From my worlds…</b></button>
    </div>, document.body) : null}
    {ask === 'new' ? <NewWorld worlds={worlds} done={choose} close={() => setAsk(null)} /> : ask === 'mine' ? <MyWorlds worlds={worlds} done={choose} close={() => setAsk(null)} /> : null}</>;
}

/** The open world's name at the top of Filming; choosing another one opens it. */
export function OpenWorld({ filming }: { filming: StudioFilming }) {
  const worlds = useFilmWorlds(), now = worlds?.list.find((w) => w.current) ?? null;
  return worlds ? <WorldButton filming={filming} manage chosen={now} label="World you film in" className="flex h-9 max-w-36 items-center gap-1.5 lg:max-w-56 rounded-lg bg-ink/10 px-3 text-xs font-bold hover:bg-ink/15 disabled:opacity-40"
    pick={(id) => { if (id !== now?.id) void worlds.open(id).catch((e) => filming.studio.setMessage(problem(e))); }} /> : null;
}

/** Which world a scene is filmed in. Without a choice it is filmed in the world that is open. */
export function SceneWorld({ filming, scene, className = '' }: { filming: StudioFilming; scene: Scene; className?: string }) {
  const worlds = useFilmWorlds(), own = worlds?.list.find((w) => w.id === scene.world) ?? null;
  return worlds ? <WorldButton filming={filming} chosen={own ?? worlds.list.find((w) => w.current) ?? null} muted={!own} label={own ? 'World of this scene' : 'World of this scene (the open one until you choose)'}
    className={`flex h-7 max-w-full items-center gap-1.5 rounded-md bg-ink/10 px-2 text-xs font-bold hover:bg-ink/15 disabled:opacity-40 ${className}`}
    pick={(id) => { const r = filming.studio.run('scene.set', { scene: scene.id, world: id }); if (!r.ok) filming.studio.setMessage(r.reason); }} /> : null;
}
