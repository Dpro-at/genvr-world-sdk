'use client';

import { DEFAULT_AVATAR_LOOK, isCoreBodyId, type BodyId } from '@genvr/contracts';
import { PawPrint, Plus, UserRound } from 'lucide-react';
import { AvatarSketch } from '../../avatar-sketch';
import type { LibraryPerson } from '../../../lib/video-studio/film-cast';

/** A character's small picture: from the library, drawn for a built-in body, a dashed place while it has no look. */
export function Portrait({ people, body, kind = 'people', size = 28 }: { people: LibraryPerson[]; body?: string | undefined; kind?: 'people' | 'animals'; size?: number }) {
  const picture = body ? people.find((p) => p.body === body || p.id === body)?.picture : undefined, Icon = kind === 'animals' ? PawPrint : UserRound;
  return <span aria-hidden style={{ width: size, height: size }} className={`flex shrink-0 items-center justify-center overflow-hidden rounded-lg ${body ? 'bg-ink/10' : 'border border-dashed border-ink/35'}`}>
    {!body ? <Plus className="size-3.5 text-ink/55" /> : picture ? <img src={picture} alt="" draggable={false} className="size-full object-contain" /> : isCoreBodyId(body as BodyId) ? <AvatarSketch look={{ ...DEFAULT_AVATAR_LOOK, body: body as BodyId }} className="size-full" /> : <Icon className="size-4 text-ink/55" />}</span>;
}
