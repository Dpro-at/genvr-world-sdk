'use client';

import { useState } from 'react';
import { Bird, Cat, Fish, LayoutGrid, Loader, MapPin, Package, PawPrint, Store, Users, type LucideIcon } from 'lucide-react';
import type { StudioFilming } from '../../lib/use-studio-filming';
import { animalKind, filmCast, groupSelection, useFilmCast, useFilmPeople, type LibraryPerson } from '../../lib/video-studio/film-cast';
import { filmWorlds } from '../../lib/video-studio/film-worlds';
import { castSelection } from './film/cast-selection';
import { freeName, standsHere } from './film/group-card';

const ANIMALS: Array<{ id: string; label: string; icon: LucideIcon }> = [{ id: 'birds', label: 'Birds', icon: Bird }, { id: 'land', label: 'Land', icon: Cat }, { id: 'sea', label: 'Sea', icon: Fish }];
/** Extras mixed from the library; more bodies than this make a world slow to open. */
const MIXED = 6;

/** Boards G26 and G27: Items › People and Items › Animals. A card, then a click on the ground, and the group is there. */
export function PeopleLibrary({ filming, kind, text }: { filming: StudioFilming; kind: 'people' | 'animals'; text: string }) {
  const host = useFilmCast(), all = useFilmPeople(), [chip, setChip] = useState('all'), [state, setState] = useState<{ card?: string; note?: string; problem?: string }>({});
  const animals = kind === 'animals', rows = (all ?? []).filter((p) => Boolean(animalKind(p)) === animals);
  const sets = [...new Map(rows.flatMap((p) => p.set ? [[p.set.id, p.set.name] as const] : [])).entries()];
  const chips = [{ id: 'all', label: 'All', icon: LayoutGrid }, ...(animals ? ANIMALS : sets.map(([id, label]) => ({ id, label, icon: Package })))];
  const shown = rows.filter((p) => (chip === 'all' || (animals ? animalKind(p) === chip : p.set?.id === chip)) && p.name.toLowerCase().includes(text.trim().toLowerCase()));
  const busy = Boolean(state.card) || filming.busy;

  const use = async (card: string, name: string, chosen: LibraryPerson[]) => {
    if (busy || !host) return;
    setState({ card, note: 'Click the ground where they should stay (Esc cancels).' }); groupSelection.set(null); castSelection.set(null);
    try {
      const at = await filming.pickSpot(); if (!at) { setState({}); return; }
      const looks: string[] = [];
      for (const p of chosen) { setState({ card, note: `Getting ${p.name} ready…` }); looks.push(p.body ?? await filmCast.get()!.body(p.id)); }
      const studio = filming.studio, world = filmWorlds.current()?.id;
      // Extras planned on the start page get their looks and place first; after that each card is a group of its own.
      const planned = (studio.project.groups ?? []).find((g) => g.kind === kind && !g.looks.length && (!g.world || standsHere(g)));
      const place = { looks, at, ...(world ? { world } : {}) };
      const result = planned ? studio.run('group.set', { group: planned.id, ...place }) : studio.run('group.add', { kind, name: freeName(filming, name), count: chosen.length > 1 ? 12 : 1, radius: chosen.length > 1 ? 8 : 4, ...place, ...(animals && animalKind(chosen[0]!) !== 'birds' ? { act: 'wander' } : {}) });
      if (!result.ok) { setState({ problem: result.reason }); return; }
      groupSelection.set(planned ? planned.id : String(result.result)); setState({});
    } catch (e) { setState({ problem: e instanceof Error ? e.message : 'This character could not be used.' }); }
  };
  const Card = ({ id, name, picture, run }: { id: string; name: string; picture?: string | undefined; run: () => void }) => <button type="button" title={name} aria-pressed={state.card === id} disabled={busy && state.card !== id} onClick={run}
    className="flex flex-col items-center rounded-xl bg-paper px-1 pb-1.5 text-[11px] font-bold hover:bg-ink/10 disabled:opacity-50 aria-pressed:bg-ink aria-pressed:text-on-brand">
    <span className="my-1 flex size-20 items-center justify-center overflow-hidden rounded-lg">{state.card === id && !state.note?.startsWith('Click') ? <Loader className="size-5 animate-spin" /> : picture ? <img src={picture} alt="" draggable={false} className="size-full object-contain" /> : animals ? <PawPrint className="size-8" /> : <Users className="size-8" />}</span>
    <span className="w-full truncate text-center">{name}</span></button>;
  /** One of each set in turn, so a mixed group has both. */
  const mixed = () => { const by = new Map<string, LibraryPerson[]>(); for (const p of shown) by.set(p.set?.id ?? '', [...(by.get(p.set?.id ?? '') ?? []), p]); const lists = [...by.values()], out: LibraryPerson[] = []; for (let i = 0; out.length < Math.min(MIXED, shown.length); i++) for (const l of lists) if (l[i] && out.length < MIXED) out.push(l[i]!); return out; };
  return <div className="flex min-h-0 flex-1 flex-col gap-2">
    {chips.length > 2 ? <div className="flex flex-wrap gap-1">{chips.map(({ id, label, icon: Icon }) => <button key={id} type="button" aria-pressed={chip === id} onClick={() => setChip(id)}
      className="inline-flex items-center gap-1 rounded-lg bg-paper px-2 py-1 text-xs font-bold text-ink/60 hover:text-ink aria-pressed:bg-ink aria-pressed:text-on-brand"><Icon className="size-3" />{label}</button>)}</div> : null}
    <div className="grid min-h-0 flex-1 auto-rows-min grid-cols-3 gap-1.5 overflow-y-auto [scrollbar-width:none]">
      {!animals && shown.length > 1 ? <Card id="mixed" name="Mixed group" run={() => void use('mixed', 'Extras', mixed())} /> : null}
      {shown.map((p) => <Card key={p.id} id={p.id} name={p.name} picture={p.picture} run={() => void use(p.id, p.name, [p])} />)}
      {!shown.length ? <p className="col-span-full px-1 py-4 text-sm text-ink/55">{all === null ? 'Reading your characters…' : animals ? 'No animals here yet.' : 'No characters here yet.'}</p> : null}
    </div>
    {state.note ? <p role="status" className="flex items-center gap-1.5 text-xs"><MapPin className="size-3.5 shrink-0" />{state.note}</p> : null}
    {state.problem ? <p role="alert" className="text-xs text-red-500">{state.problem}</p> : null}
    {host?.store ? <button type="button" onClick={() => host.store!()} className="flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-ink/10 px-3 py-2 text-xs font-bold hover:bg-ink/15"><Store className="size-3.5" />More in the Store</button> : null}
  </div>;
}
