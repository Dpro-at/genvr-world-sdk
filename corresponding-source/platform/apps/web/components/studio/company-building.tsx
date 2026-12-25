'use client';

import { BUILDING_NAMES, BUILDING_SHAPES, buildingCommands, companyBuilding, ROOM_STYLES, ROOM_STYLE_NAMES, type BuildingShape, type CompanyBuilding, type GenvrRuntime, type RoomStyle } from '@genvr/runtime';
import { travelFromParams } from '@genvr/contracts';
import { Building2, Check, Eye, Ghost, Globe, Heart, Leaf, Shapes, Undo2, Users, X, Zap, type LucideIcon } from 'lucide-react';
import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react';

const STYLE_ICONS: Record<RoomStyle, LucideIcon> = { mixed: Shapes, cool: Zap, cute: Heart, scary: Ghost, nature: Leaf, world: Globe };
/** Pictures of the eight shapes, taken in GenVR with the same company of a hundred agents. */
const picture = (shape: BuildingShape) => `/create/building/${shape}.webp`, roomPicture = (style: RoomStyle) => `/create/building/rooms-${style}.webp`;

interface Notice { text: string; /** The undo history right after the change: Undo is offered only while it is the last step. */ mark: number; /** New people moved in: Show goes to this place (or nowhere) instead of Undo. */ people?: { place: string | null } }
let notice: Notice | null = null;
const listeners = new Set<() => void>();
const show = (next: Notice | null) => { notice = next; for (const listener of listeners) listener(); };

const SHAPE_WORDS = { round: 'round', rectangle: 'a rectangle', hexagon: 'a hexagon', pentagon: 'a pentagon', twins: 'two buildings', corner: 'an L shape', tower: 'a tower', mix: 'round and long' };
const STYLE_WORDS = { mixed: 'mixed', cool: 'cool', cute: 'cute', scary: 'scary', nature: 'full of nature', world: 'from around the world' };
/** Tells what changed since `before`; `inside` are things of the owner that now stand in the building. */
export function noteBuilding(runtime: GenvrRuntime, before: CompanyBuilding | null, inside = 0): void {
  const now = companyBuilding(runtime.world);
  if (!now) return;
  const shape = now.shape !== before?.shape ? `The building is now ${SHAPE_WORDS[now.shape]}` : '', rooms = now.style !== before?.style && (before || now.style !== 'mixed') ? `The rooms are now ${STYLE_WORDS[now.style]}` : '';
  show({ text: `${[shape, rooms].filter(Boolean).join(' · ') || 'The building changed'}${inside ? ` · ${inside} of your things ${inside === 1 ? 'stands' : 'stand'} inside it now` : ''}`, mark: runtime.undoMark() });
}

const words = (department: string) => department.replace(/[-_]+/g, ' ').replace(/^./, (c) => c.toUpperCase());
/** The people changed: whoever is new gets a desk, with new rooms and floors when all desks are taken (board D5). */
export function moveIn(runtime: GenvrRuntime, before: Readonly<Record<string, number>>, people: Readonly<Record<string, number>>): void {
  const more = Object.entries(people).map(([name, n]) => ({ name, n: n - (before[name] ?? 0) })).filter((d) => d.n > 0), n = more.reduce((a, d) => a + d.n, 0);
  if (!n) return;
  let added: string[] = [], full = '';
  try {
    const made = buildingCommands(runtime.world, { people }, (x, z) => runtime.terrainHeightAt(x, z));
    if (made.commands.length && !runtime.applyBatch(made.commands)) throw new Error(runtime.lastCommandError ?? '');
    added = made.added;
  } catch { full = ' · The building has no room for more desks'; }
  const places = runtime.world.instances.flatMap((i) => { const travel = travelFromParams(i.params); return travel?.use === 'place' ? [{ id: i.instanceId, name: travel.name ?? '' }] : []; });
  const wanted = more.map((d) => words(d.name)), place = places.find((p) => added.includes(p.name) && wanted.some((w) => w && p.name.startsWith(w))) ?? places.filter((p) => wanted.some((w) => w && p.name.startsWith(w))).at(-1) ?? places.find((p) => p.name === 'Office');
  const names = wanted.filter(Boolean).slice(0, 3).join(', ');
  show({ text: `${n} new agent${n === 1 ? '' : 's'} moved in${names ? `: ${names}` : ''}${full}`, mark: runtime.undoMark(), people: { place: place?.id ?? null } });
}

/** The notice over the world after a change, with its Undo (board B2). */
export function BuildingNotice({ runtime }: { runtime: RefObject<GenvrRuntime | null> }) {
  const now = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => notice, () => null);
  useEffect(() => {
    if (!now) return;
    const end = setTimeout(() => show(null), 12000), follow = now.people ? undefined : setInterval(() => { if (runtime.current?.undoMark() !== now.mark) show(null); }, 500);
    return () => { clearTimeout(end); clearInterval(follow); };
  }, [now, runtime]);
  if (!now) return null;
  return (
    <div role="status" className="pointer-events-auto absolute bottom-6 left-1/2 z-40 flex w-max max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-3 rounded-xl bg-ink px-4 py-2.5 text-sm font-bold text-surface shadow-xl">
      {now.people ? <Users className="size-4 shrink-0" aria-hidden /> : <Building2 className="size-4 shrink-0" aria-hidden />}<span>{now.text}</span>
      {now.people ? now.people.place ? <button type="button" onClick={() => { show(null); runtime.current?.visitPlace(now.people!.place!); }} className="ml-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1 hover:bg-surface/15"><Eye className="size-4" aria-hidden />Show</button> : null
        : <button type="button" onClick={() => { show(null); runtime.current?.undo(); }} className="ml-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1 hover:bg-surface/15"><Undo2 className="size-4" aria-hidden />Undo</button>}
      <button type="button" aria-label="Close" title="Close" onClick={() => show(null)} className="rounded-md p-1 hover:bg-surface/15"><X className="size-4" aria-hidden /></button>
    </div>
  );
}

/** World › Building (boards B1–B2 and D5): one click gives the company's building other rooms or another shape. */
export function BuildingPart({ runtime, busy }: { runtime: RefObject<GenvrRuntime | null>; busy: boolean }) {
  const [error, setError] = useState(''), rt = runtime.current, now = rt ? companyBuilding(rt.world) : null;
  if (!rt || !now) return <p className="text-xs text-ink/55">This place has no company building.</p>;
  const pick = (wish: { shape?: BuildingShape; style?: RoomStyle }) => {
    if (wish.shape === now.shape || wish.style === now.style) return;
    try {
      const made = buildingCommands(rt.world, wish, (x, z) => rt.terrainHeightAt(x, z));
      if (!rt.applyBatch(made.commands)) throw new Error(rt.lastCommandError ?? 'The building could not change.');
      setError('');
      noteBuilding(rt, now, made.inside.length);
    } catch (e) { setError(e instanceof Error ? e.message : 'The building could not change.'); }
  };
  const tile = (id: string, name: string, src: string, on: boolean, run: () => void, Icon?: LucideIcon) => (
    <button key={id} type="button" role="radio" aria-checked={on} disabled={busy} onClick={run} className={`overflow-hidden rounded-xl text-left disabled:opacity-50 ${on ? 'bg-ink/10 ring-2 ring-ink' : 'bg-paper ring-1 ring-ink/10 hover:ring-ink/40'}`}>
      <img src={src} alt="" loading="lazy" className="aspect-[6/5] w-full object-cover" />
      <span className="flex min-h-9 items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold">{Icon ? <Icon className="size-3.5 shrink-0" aria-hidden /> : null}{name}{on ? <Check className="ml-auto size-3.5 shrink-0" aria-hidden /> : null}</span>
    </button>
  );
  const grid = 'grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2';
  return (
    <>
      <p className="text-xs font-bold">Rooms</p>
      <div role="radiogroup" aria-label="Rooms of the building" className={grid}>{ROOM_STYLES.map((style) => tile(style, ROOM_STYLE_NAMES[style], roomPicture(style), style === now.style, () => pick({ style }), STYLE_ICONS[style]))}</div>
      <p className="text-xs font-bold">Shape</p>
      <div role="radiogroup" aria-label="Shape of the building" className={grid}>{BUILDING_SHAPES.map((shape) => tile(shape, BUILDING_NAMES[shape], picture(shape), shape === now.shape, () => pick({ shape })))}</div>
      {error ? <p role="alert" className="text-xs font-bold text-coral">{error}</p> : null}
      <p className="text-[11px] text-ink/55">Desks and departments stay, with everything you put into the rooms.</p>
    </>
  );
}
