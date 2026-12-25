'use client';

import { useState } from 'react';
import { ArrowUp, Bird, Eye, Footprints, Hash, MapPin, MessagesSquare, Minus, Moon, Armchair, PawPrint, Plus, Trash2, Users, X, type LucideIcon } from 'lucide-react';
import { GROUP_ACTS, GROUP_LIMITS, type CastGroup } from '@genvr/film';
import type { StudioFilming } from '../../../lib/use-studio-filming';
import { castSelection } from './cast-selection';
import { filmWorlds } from '../../../lib/video-studio/film-worlds';
import { groupSelection, type LibraryPerson } from '../../../lib/video-studio/film-cast';
import { Portrait } from './portrait';

export const ACT_ICONS: Record<CastGroup['act'], LucideIcon> = { walk: Footprints, talk: MessagesSquare, sit: Armchair, watch: Eye, fly: Bird, rest: Moon, wander: PawPrint, follow: Users };
export const actName = (group: Pick<CastGroup, 'kind' | 'act'>) => GROUP_ACTS[group.kind].find((a) => a.id === group.act)?.name ?? '';
/** The world a group stands in is the open one (a group without a world stands in the film's first). */
export const standsHere = (group: CastGroup) => { const here = filmWorlds.current(); return !here || (group.world ? group.world === here.id : filmWorlds.get()?.list[0]?.id === here.id); };
/** "Character 4", or the next number that is free. */
export const freeName = (filming: StudioFilming, word: string) => { const used = new Set([...(filming.studio.project.cast ?? []), ...(filming.studio.project.groups ?? [])].map((c) => c.name.toLowerCase())); for (let n = 1; ; n++) { const name = n === 1 && word !== 'Character' ? word : `${word} ${n}`; if (!used.has(name.toLowerCase())) return name; } };

const label = 'flex items-center gap-1.5 text-[11px] text-ink/60', step = 'inline-flex size-7 items-center justify-center rounded-md hover:bg-ink/10 disabled:opacity-35';

/** Boards G26 and G27: how many, what they do, where they stay, and one of them as a main character. */
export function GroupCard({ filming, group, people, close, className = '' }: { filming: StudioFilming; group: CastGroup; people: LibraryPerson[]; close?: () => void; className?: string }) {
  const [problem, setProblem] = useState(''), off = filming.busy || filming.studio.rendering, cast = filming.studio.project.cast ?? [];
  const run = (id: string, args: object) => { const result = filming.studio.run(id, args); setProblem(result.ok ? '' : result.reason); return result.ok ? result.result : undefined; };
  const set = (patch: object) => run('group.set', { group: group.id, ...patch }), animals = group.kind === 'animals';
  const place = async () => { setProblem(''); const at = await filming.pickSpot(); if (at) set({ at, ...(filmWorlds.current() ? { world: filmWorlds.current()!.id } : {}) }); };
  const promote = () => { const id = run('group.promote', { group: group.id, name: freeName(filming, 'Character') }); if (typeof id === 'string') { groupSelection.set(null); castSelection.set(id); filming.studio.setMessage('One of them is a main character now, with the same look. Give it a name.'); } };
  return <section aria-label={`Group ${group.name}`} className={`space-y-2.5 text-xs text-ink ${className}`}>
    <div className="flex items-center gap-2">
      <Portrait people={people} body={group.looks[0]} kind={group.kind} size={32} />
      <input key={group.id + group.name} aria-label="Group name" title="Click to rename" maxLength={60} defaultValue={group.name} disabled={off} onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== group.name) set({ name }); }} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') e.currentTarget.blur(); }}
        className="min-w-0 flex-1 rounded-md bg-transparent px-1 py-1 text-sm font-bold outline-none hover:bg-ink/5 focus:ring-1 focus:ring-ink/30" />
      <button type="button" className={step} aria-label="Remove this group" title="Remove this group (⌘Z brings it back)" disabled={off} onClick={() => { run('group.remove', { group: group.id }); groupSelection.set(null); }}><Trash2 className="size-3.5" /></button>
      {close ? <button type="button" className={step} aria-label="Close" title="Close" onClick={close}><X className="size-4" /></button> : null}
    </div>
    <div><p className={label}><Hash className="size-3.5" />How many</p>
      <div className="mt-0.5 flex items-center gap-1.5"><button type="button" className={step} aria-label="One fewer" title="One fewer" disabled={off || group.count <= 1} onClick={() => set({ count: group.count - 1 })}><Minus className="size-4" /></button>
        <input key={`${group.id}:${group.count}`} aria-label="How many" inputMode="numeric" defaultValue={group.count} disabled={off} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') e.currentTarget.blur(); }}
          onBlur={(e) => { const n = Math.max(1, Math.min(GROUP_LIMITS.count, Math.round(Number(e.target.value)) || group.count)); if (n !== group.count) set({ count: n }); else e.target.value = String(n); }} className="w-10 rounded-md bg-transparent py-1 text-center text-sm font-bold outline-none hover:bg-ink/5 focus:ring-1 focus:ring-ink/30" />
        <button type="button" className={step} aria-label="One more" title="One more" disabled={off || group.count >= GROUP_LIMITS.count} onClick={() => set({ count: group.count + 1 })}><Plus className="size-4" /></button></div></div>
    <div><p className={label}><Footprints className="size-3.5" />What they do</p>
      <div role="radiogroup" aria-label="What they do" className="mt-1 space-y-0.5">{GROUP_ACTS[group.kind].map((a) => { const Icon = ACT_ICONS[a.id]; return <button key={a.id} type="button" role="radio" aria-checked={group.act === a.id} disabled={off} onClick={() => set({ act: a.id })}
        className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left font-semibold hover:bg-ink/5 aria-checked:bg-ink aria-checked:text-paper"><Icon className="size-3.5" />{a.name}</button>; })}</div>
      {group.act === 'follow' ? <label className="mt-1.5 flex items-center gap-2 px-2"><Users className="size-3.5 text-ink/60" /><span className="text-ink/60">Whom</span><select aria-label="Whom they follow" className="min-w-0 flex-1 rounded-md border border-ink/15 bg-paper px-1.5 py-1" value={group.follow ?? ''} disabled={off} onChange={(e) => set({ follow: e.target.value || null })}>
        <option value="">My avatar</option>{cast.filter((c) => c.look && c.actor === c.id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label> : null}</div>
    {group.looks.length && group.at ? <p className="text-[11px] leading-relaxed text-ink/60">{animals ? 'Drag the ring to choose where they stay. Animals move by themselves and step away from people.' : 'Drag the ring to choose where they stay. Looks are mixed so neighbours never match.'}</p>
      : <p className="text-[11px] leading-relaxed text-ink/60">{group.looks.length ? 'They have no place yet.' : `Choose their looks in Items › ${animals ? 'Animals' : 'People'}.`}</p>}
    {close && group.looks.length ? <button type="button" className="flex w-full items-center justify-center gap-1.5 rounded-md bg-ink/10 px-2 py-1.5 font-semibold hover:bg-ink/15 disabled:opacity-35" disabled={off} onClick={() => void place()}><MapPin className="size-3.5" />{group.at ? 'Move to another place' : 'Choose the place'}</button> : null}
    <button type="button" className="flex w-full items-center justify-center gap-1.5 rounded-md bg-ink/10 px-2 py-1.5 font-semibold hover:bg-ink/15 disabled:opacity-35" disabled={off || !group.looks.length} onClick={promote}><ArrowUp className="size-3.5" />Make one a main character</button>
    {problem ? <p role="alert" className="text-red-500">{problem}</p> : null}
  </section>;
}
