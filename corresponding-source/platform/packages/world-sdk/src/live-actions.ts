import { z } from 'zod';

export const LiveOperation = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('live_list') }),
  z.strictObject({ kind: z.literal('live_open'), kit: z.string().regex(/^[a-z0-9-]{1,48}$/) }),
  z.strictObject({
    kind: z.literal('live_text'),
    field: z.string().regex(/^[A-Za-z][A-Za-z0-9]{0,40}$/),
    language: z.enum(['ar', 'en']),
    text: z.string().trim().min(1).max(42),
  }),
  z.strictObject({
    kind: z.literal('live_scene'),
    scene: z.enum(['Starting', 'Live', 'Guest', 'Break', 'Ending', 'Privacy', 'Game', 'Host']),
  }),
  z.strictObject({
    kind: z.literal('live_event'),
    event: z.enum(['follow', 'question', 'poll', 'goal', 'subscribe', 'tip', 'clear']),
  }),
]);
export type LiveOperation = z.infer<typeof LiveOperation>;
export const LiveRequest = z.strictObject({
  operation: LiveOperation,
  place_id: z
    .string()
    .regex(/^exp-[0-9a-f]{16}$/)
    .optional(),
  session_id: z.string().uuid().optional(),
});
