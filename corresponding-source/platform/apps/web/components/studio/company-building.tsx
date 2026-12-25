'use client';

import { BUILDING_NAMES, BUILDING_SHAPES, buildingCommands, companyBuilding, type BuildingShape, type GenvrRuntime } from '@genvr/runtime';
import { Building2, Check, Undo2, X } from 'lucide-react';
import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react';

/** Pictures of the eight shapes, taken in GenVR with the same company of a hundred agents. */
const picture = (shape: BuildingShape) => `/create/building/${shape}.webp`;

interface Notice { text: string; /** The undo history right after the change: Undo is offered only while it is the last step. */ mark: number }
let notice: Notice | null = null;
const listeners = new Set<() => void>();
const show = (next: Notice | null) => { notice = next; for (const listener of listeners) listener(); };

/** Tells what the building is now; `inside` are things of the owner that now stand in it. */
export function noteBuilding(runtime: GenvrRuntime, inside = 0): void {
  const now = companyBuilding(runtime.world);
  if (now) show({ text: `The building is now ${{ round: 'round', rectangle: 'a rectangle', hexagon: 'a hexagon', pentagon: 'a pentagon', twins: 'two buildings', corner: 'an L shape', tower: 'a tower', mix: 'round and long' }[now.shape]}${inside ? ` · ${inside} of your things ${inside === 1 ? 'stands' : 'stand'} inside it now` : ''}`, mark: runtime.undoMark() });
}

/** The notice over the world after a change, with its Undo (board B2). */
export function BuildingNotice({ runtime }: { runtime: RefObject<GenvrRuntime | null> }) {
  const now = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => notice, () => null);
  useEffect(() => {
    if (!now) return;
    const end = setTimeout(() => show(null), 12000), follow = setInterval(() => { if (runtime.current?.undoMark() !== now.mark) show(null); }, 500);
    return () => { clearTimeout(end); clearInterval(follow); };
  }, [now, runtime]);
  if (!now) return null;
  return (
    <div role="status" className="pointer-events-auto absolute bottom-6 left-1/2 z-40 flex w-max max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-3 rounded-xl bg-ink px-4 py-2.5 text-sm font-bold text-surface shadow-xl">
      <Building2 className="size-4 shrink-0" aria-hidden /><span>{now.text}</span>
      <button type="button" onClick={() => { show(null); runtime.current?.undo(); }} className="ml-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1 hover:bg-surface/15"><Undo2 className="size-4" aria-hidden />Undo</button>
      <button type="button" aria-label="Close" title="Close" onClick={() => show(null)} className="rounded-md p-1 hover:bg-surface/15"><X className="size-4" aria-hidden /></button>
    </div>
  );
}

/** World › Building (boards B1–B2): one click gives the company's building another shape. */
export function BuildingPart({ runtime, busy }: { runtime: RefObject<GenvrRuntime | null>; busy: boolean }) {
  const [error, setError] = useState(''), rt = runtime.current, now = rt ? companyBuilding(rt.world) : null;
  if (!rt || !now) return <p className="text-xs text-ink/55">This place has no company building.</p>;
  const pick = (shape: BuildingShape) => {
    if (shape === now.shape) return;
    try {
      const made = buildingCommands(rt.world, shape, (x, z) => rt.terrainHeightAt(x, z));
      if (!rt.applyBatch(made.commands)) throw new Error(rt.lastCommandError ?? 'The building could not change.');
      setError('');
      noteBuilding(rt, made.inside.length);
    } catch (e) { setError(e instanceof Error ? e.message : 'The building could not change.'); }
  };
  return (
    <>
      <div role="radiogroup" aria-label="Shape of the building" className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2">
        {BUILDING_SHAPES.map((shape) => {
          const on = shape === now.shape;
          return (
            <button key={shape} type="button" role="radio" aria-checked={on} disabled={busy} onClick={() => pick(shape)} className={`overflow-hidden rounded-xl text-left disabled:opacity-50 ${on ? 'bg-ink/10 ring-2 ring-ink' : 'bg-paper ring-1 ring-ink/10 hover:ring-ink/40'}`}>
              <img src={picture(shape)} alt="" loading="lazy" className="aspect-[6/5] w-full object-cover" />
              <span className="flex min-h-9 items-center justify-between gap-1 px-2.5 py-1.5 text-xs font-bold">{BUILDING_NAMES[shape]}{on ? <Check className="size-3.5 shrink-0" aria-hidden /> : null}</span>
            </button>
          );
        })}
      </div>
      {error ? <p role="alert" className="text-xs font-bold text-coral">{error}</p> : null}
      <p className="text-[11px] text-ink/55">Desks and departments stay, with everything you put into the rooms.</p>
    </>
  );
}
