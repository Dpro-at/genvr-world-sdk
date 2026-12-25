'use client';

import { useState, type ReactNode } from 'react';
import { ArrowUp, ChevronDown, ChevronRight, MapPin, Mic, PawPrint, Plus, Star, Trash2, UserRound, Users, type LucideIcon } from 'lucide-react';
import { DEFAULT_CHARACTER_RECIPE, readCharacterRecipe } from '@genvr/contracts';
import { filmSettings, type CastGroup, type CastMember } from '@genvr/film';
import type { StudioFilming } from '../../../lib/use-studio-filming';
import { filmCast, groupSelection, peopleItems, useFilmPeople, useGroupSelection } from '../../../lib/video-studio/film-cast';
import { castMenuItems, castRowKeys, atPointer, type OpenMenu } from './cast-panel';
import { castSelection, useCastSelection } from './cast-selection';
import { ContextMenu, type MenuItem } from './context-menu';
import { actName, freeName } from './group-card';
import { Portrait } from './portrait';

const icon = 'inline-flex size-6 items-center justify-center rounded-md text-ink/60 hover:bg-ink/10 hover:text-ink disabled:opacity-35';
const row = 'flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-left text-xs hover:bg-ink/5 aria-pressed:bg-ink/15';

/** Opens the library window for a main character and saves the chosen body in its look; true when one was chosen. */
export async function chooseLook(filming: StudioFilming, member: CastMember): Promise<boolean> {
  const studio = filming.studio, host = filmCast.get();
  if (!host?.choose) { studio.setMessage('Choose its look in the Avatar tab.'); return false; }
  try {
    const body = await host.choose(member.name, member.look?.body); if (!body) return false;
    studio.setMessage(`Getting ${member.name} ready…`); await host.load(body);
    const look = readCharacterRecipe({ ...(member.look ?? DEFAULT_CHARACTER_RECIPE), name: member.name, body });
    // A character with a look of its own plays itself.
    const result = studio.run('cast.set', { cast: member.id, look, actor: member.id });
    studio.setMessage(result.ok ? `${member.name} has a look.` : result.reason); return result.ok;
  } catch (e) { studio.setMessage(e instanceof Error ? e.message : 'This character could not be used.'); return false; }
}

function Section({ icon: Icon, title, count, add, addTitle, off, children }: { icon: LucideIcon; title: string; count: number; add: () => void; addTitle: string; off: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(true), Arrow = open ? ChevronDown : ChevronRight;
  return <section aria-label={title}><div className="flex items-center"><button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md px-1 py-1 text-left text-xs font-bold text-ink/70 hover:bg-ink/5">
    <Arrow className="size-3" /><Icon className="size-3.5" />{title}<span className="font-semibold text-ink/50">{count}</span></button>
    <button type="button" className={icon} aria-label={addTitle} title={addTitle} disabled={off} onClick={add}><Plus className="size-3.5" /></button></div>{open ? children : null}</section>;
}

/**
 * Board G25: everybody of the film in order. The same list is in the Avatar tab and in Filming › Cast. `me` is
 * there where My avatar can be chosen too.
 */
export function PeopleList({ filming, me }: { filming: StudioFilming; me?: { name: string; body: string } }) {
  const studio = filming.studio, cast = studio.project.cast ?? [], groups = studio.project.groups ?? [], languages = filmSettings(studio.project).languages, lines = studio.project.lines ?? [];
  const chosen = useCastSelection(), group = useGroupSelection(), people = useFilmPeople() ?? [], off = filming.busy || studio.rendering;
  const [menu, setMenu] = useState<OpenMenu | null>(null), [choosing, setChoosing] = useState<string | null>(null);
  const attempt = (id: string, args: object) => { const result = studio.run(id, args); if (!result.ok) studio.setMessage(result.reason); return result.ok ? result.result : undefined; };
  const choose = async (member: CastMember) => { if (choosing) return; setChoosing(member.id); try { await chooseLook(filming, member); } finally { setChoosing(null); } };
  const pick = (member: CastMember) => { groupSelection.set(null); castSelection.set(chosen === member.id && !me ? null : member.id); if (!member.look && member.actor === member.id && filmCast.get()?.choose) void choose(member); };
  const pickGroup = (id: string) => { castSelection.set(null); groupSelection.set(id); };
  const add = () => { const id = attempt('cast.add', { name: freeName(filming, 'Character') }); if (typeof id === 'string') { groupSelection.set(null); castSelection.set(id); } };
  const addGroup = (kind: 'people' | 'animals') => { castSelection.set(null); groupSelection.set(null); peopleItems.open(kind); };
  const groupMenu = (g: CastGroup): MenuItem[] => [
    { label: 'Make one a main character', icon: ArrowUp, disabled: off || !g.looks.length, why: off ? 'Wait for the studio' : 'Choose their looks first', run: () => { const id = attempt('group.promote', { group: g.id, name: freeName(filming, 'Character') }); if (typeof id === 'string') { groupSelection.set(null); castSelection.set(id); } } },
    { label: 'Show in the world', icon: MapPin, run: () => { peopleItems.open(g.kind); groupSelection.set(g.id); } }, 'divider',
    { label: 'Remove', icon: Trash2, keys: '⌫', danger: true, disabled: off, why: 'Wait for the studio', run: () => { attempt('group.remove', { group: g.id }); if (group === g.id) groupSelection.set(null); } }];
  const members = (kind: CastGroup['kind']) => groups.filter((g) => g.kind === kind), total = (kind: CastGroup['kind']) => members(kind).reduce((n, g) => n + g.count, 0);
  const groupRows = (kind: CastGroup['kind']) => <ul>{members(kind).map((g) => <li key={g.id}><button type="button" className={row} aria-pressed={group === g.id} onClick={() => pickGroup(g.id)} onContextMenu={(e) => setMenu({ at: atPointer(e), title: g.name, items: groupMenu(g) })}
    onKeyDown={(e) => { if ((e.key === 'Delete' || e.key === 'Backspace') && !off) { e.preventDefault(); e.stopPropagation(); attempt('group.remove', { group: g.id }); if (group === g.id) groupSelection.set(null); } }}>
    <Portrait people={people} body={g.looks[0]} kind={kind} /><span className="min-w-0 flex-1"><b className="block truncate">{g.name}</b><span className="block truncate text-[11px] text-ink/55">{!g.looks.length ? 'Choose their looks' : !g.at ? 'Choose the place' : actName(g)}</span></span>
    <span className="rounded-full bg-ink/10 px-1.5 text-[10.5px] font-bold">{g.count}</span></button></li>)}</ul>;
  return <div aria-label="Cast" className="space-y-0.5 border-b border-ink/10 px-2 py-2">
    <Section icon={Star} title="Main characters" count={cast.length} add={add} addTitle="Add a main character" off={off}>
      <ul>{cast.map((member) => {
        const ready = languages.length > 0 && languages.every((l) => member.voices[l.lang] || l.level === 'text'), waiting = lines.filter((l) => l.cast === member.id && l.status === 'draft').length, own = member.actor === member.id;
        return <li key={member.id}><button type="button" className={row} aria-pressed={chosen === member.id} title="Click = edit · right-click = more" onClick={() => pick(member)} onContextMenu={(e) => setMenu({ at: atPointer(e), title: member.name, items: castMenuItems(filming, member) })} onKeyDown={(e) => castRowKeys(e, filming, member)}>
          <Portrait people={people} body={own ? member.look?.body : me?.body ?? 'robot'} />
          <span className="min-w-0 flex-1"><b className="block truncate">{member.name}</b><span className="block truncate text-[11px] text-ink/55">{choosing === member.id ? 'Getting ready…' : own && !member.look ? 'Choose a look' : !own ? `Played by ${filming.sceneActors().find((a) => a.id === member.actor)?.label ?? 'an actor'}` : member.role === 'lead' ? 'Lead' : 'Supporting'}</span></span>
          {waiting ? <span title={`${waiting} lines wait for your approval`} className="rounded bg-amber-400/20 px-1 text-[10px] font-bold text-amber-500">{waiting}</span> : null}
          <Mic aria-label={ready ? 'Voice ready' : 'No voice yet'} className={`size-3.5 ${ready ? 'text-green-500' : 'text-ink/25'}`} /></button></li>; })}</ul></Section>
    <Section icon={Users} title="Extras" count={total('people')} add={() => addGroup('people')} addTitle="Add extras" off={off}>{groupRows('people')}</Section>
    <Section icon={PawPrint} title="Animals" count={total('animals')} add={() => addGroup('animals')} addTitle="Add animals" off={off}>{groupRows('animals')}</Section>
    {me ? <div className="border-t border-ink/10 pt-1.5"><button type="button" className={row} aria-pressed={!chosen && !group} onClick={() => { castSelection.set(null); groupSelection.set(null); }}>
      <Portrait people={people} body={me.body} /><span className="min-w-0 flex-1"><b className="flex items-center gap-1"><UserRound className="size-3" />My avatar</b><span className="block truncate text-[11px] text-ink/55">You, when you play the world</span></span></button></div> : null}
    {menu ? <ContextMenu at={menu.at} title={menu.title} items={menu.items} close={() => setMenu(null)} /> : null}
  </div>;
}
