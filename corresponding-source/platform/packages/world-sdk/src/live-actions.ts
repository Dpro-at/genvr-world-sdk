import { platformNames } from './live-platforms.js';
import { z } from 'zod';

export const LiveOperation = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('live_list'),
    search: z.string().max(80).optional(),
    group: z.string().max(40).optional(),
    shape: z.enum(['wide', 'tall']).optional(),
  }),
  z.strictObject({
    kind: z.literal('live_open'),
    kit: z
      .string()
      .regex(/^[a-z0-9-]{1,48}$/)
      .optional(),
    id: z.string().uuid().optional(),
  }),
  z.strictObject({
    kind: z.literal('live_create'),
    kit: z.string().regex(/^[a-z0-9-]{1,48}$/),
    name: z.string().trim().min(1).max(80),
    shape: z.enum(['wide', 'tall']),
    platforms: platformNames.optional(),
  }),
  z.strictObject({kind:z.literal('live_look'),kit:z.string().regex(/^[a-z0-9-]{1,48}$/).optional(),id:z.string().uuid().optional()}),
  z.strictObject({kind:z.literal('live_template'),action:z.enum(['save','list','use','remove','make']),kit:z.string().regex(/^[a-z0-9-]{1,48}$/).optional(),world:z.enum(['voxel','anime','realistic','blocky']).optional(),ink:z.string().regex(/^#[0-9a-f]{6}$/i).optional(),id:z.string().uuid().optional(),name:z.string().trim().min(1).max(80).optional()}),
  z.strictObject({ kind: z.literal('live_mine') }),
  z.strictObject({
    kind: z.literal('live_manage'),
    id: z.string().uuid(),
    action: z.enum(['rename', 'duplicate', 'remove', 'restore']),
    name: z.string().trim().min(1).max(80).optional(),
  }),
  z.strictObject({
    kind: z.literal('live_source'),
    slot: z.enum(['camera', 'backdrop', 'program', 'guest']),
    picture: z.enum(['robot', 'classic', 'human', 'anime-boy', 'blocky', 'anime', 'voxel', 'realistic', 'sample']),
  }),
  z.strictObject({ kind: z.literal('live_platforms'), platforms: platformNames }),
  z.strictObject({ kind: z.literal('live_undo'), redo: z.boolean().optional() }),
  z.strictObject({ kind: z.literal('live_film'), action: z.enum(['pause', 'resume', 'replay']) }),
  z.strictObject({ kind: z.literal('live_chat'), text: z.string().trim().min(1).max(70) }),
  z.strictObject({ kind: z.literal('live_check') }),
  z.strictObject({ kind: z.literal('live_view') }),
  z.strictObject({ kind: z.literal('live_show'), screens: z.array(z.number().int().min(1).max(6)).min(1).max(2) }),
  z.strictObject({ kind: z.literal('live_obs'), action: z.enum(['status', 'ask_apply', 'ask_remove', 'cover']) }),
  z.strictObject({
    kind: z.literal('live_style'),
    changes: z.strictObject({
      mode: z.enum(['wide', 'tall']).optional(),
      lang: z.enum(['en', 'ar']).optional(),
      alignment: z.enum(['start', 'center', 'end']).optional(),
      ink: z
        .string()
        .regex(/^#[0-9a-f]{6}$/i).or(z.literal(''))
        .optional(),
      typeSize: z.number().min(0).max(60).optional(),
      hideCamera: z.boolean().optional(),
      hideTicker: z.boolean().optional(),
      shape: z.enum(['Auto', 'Round', 'Portrait', 'Wide']).optional(),
      hidden: z
        .array(z.enum(['chat', 'goal']))
        .max(2)
        .optional(),
      tool: z
        .string()
        .regex(/^(cue\d|extra|chapter|key\d|input|auto)$/)
        .optional(),
      divider: z.number().int().min(5).max(95).optional(),
      hostTime: z
        .string()
        .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
        .optional(),
    }),
  }),
  z.strictObject({
    kind: z.literal('live_text'),
    field: z.string().regex(/^[A-Za-z][A-Za-z0-9]{0,40}$/),
    language: z.enum(['ar', 'en']),
    text: z.string().trim().min(1).max(42),
  }),
  z.strictObject({
    kind: z.literal('live_scene'),
    program: z.boolean().optional(),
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
