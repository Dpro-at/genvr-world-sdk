import { GROUP_LIMITS, GroupFields } from '@genvr/film';
import { z } from 'zod';

const character = z.string().min(1).max(200), spot = z.number().finite().min(-100000).max(100000);
/** What an agent can do with the people and animals of the open film (the film_cast live tool); the same steps as the Avatar tab and Items › People. */
export const FilmCastArgs = z.discriminatedUnion('operation', [
  z.object({ operation: z.literal('characters') }).strict(),
  z.object({ operation: z.literal('look'), cast: z.string().min(1).max(120), character }).strict(),
  z.object({ operation: z.literal('place'), group: z.string().min(1).max(120).optional(), kind: z.enum(['people', 'animals']).optional(), name: GroupFields.shape.name.optional(),
    characters: z.array(character).min(1).max(GROUP_LIMITS.looks).optional(), count: GroupFields.shape.count.optional(), act: GroupFields.shape.act.optional(),
    x: spot.optional(), z: spot.optional(), radius: GroupFields.shape.radius.optional(), follow: z.string().min(1).max(120).nullable().optional() }).strict(),
]);
