'use client';

import type { StudioFilming } from '../../../lib/use-studio-filming';
import { groupSelection, useFilmPeople, useGroupSelection } from '../../../lib/video-studio/film-cast';
import { GroupCard } from './group-card';

/** The chosen group's options beside its ring in the world. */
export function GroupOverlay({ filming }: { filming: StudioFilming }) {
  const chosen = useGroupSelection(), people = useFilmPeople(), group = filming.studio.project.groups?.find((g) => g.id === chosen);
  if (!group || !people) return null;
  return <div style={{ gridArea: 'viewport' }} className="pointer-events-none relative z-20 min-h-0 min-w-0">
    <GroupCard filming={filming} group={group} people={people} close={() => groupSelection.set(null)} className="pointer-events-auto absolute right-3 top-24 max-h-[calc(100%-7rem)] w-56 overflow-y-auto rounded-xl bg-surface/95 p-3 shadow-xl ring-1 ring-ink/10 [scrollbar-width:none]" /></div>;
}
