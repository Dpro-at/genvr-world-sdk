import { platformNames } from './live-platforms.js';
import { z } from 'zod';
import { studioTransactions } from './studio-db.js';
const image = z
  .string()
  .max(6700000)
  .refine((v) => !v || /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(v));
const copy = z.record(z.string().regex(/^[A-Za-z][A-Za-z0-9]{0,40}$/), z.string().max(42));
const record = z.strictObject({
  id: z.string().uuid(),
  kit: z.string().regex(/^[a-z0-9-]{1,48}$/),
  name: z.string().trim().min(1).max(80),
  design: z.strictObject({
    template: z.boolean().optional(),
    platforms: platformNames.optional(),
    mode: z.enum(['wide', 'tall']),
    lang: z.enum(['en', 'ar']),
    scene: z.enum(['Starting', 'Live', 'Guest', 'Host', 'Game', 'Break', 'Ending', 'Privacy']),
    alignment: z.enum(['start', 'center', 'end']),
    typeSize: z.number().min(0).max(60),
    ink: z.string().regex(/^(#[0-9a-f]{6})?$/i),
    hideCamera: z.boolean(),
    hideTicker: z.boolean(),
    shape: z.enum(['Auto', 'Round', 'Portrait', 'Wide']),
    hidden: z.array(z.enum(['chat', 'goal'])).max(2),
    camera: image,
    backdrop: image,
    program: image,
    guest: image,
    sources: z.record(z.string().max(12), z.enum(['Picture', 'World', 'Avatar', ''])),
    texts: z.strictObject({ ar: copy, en: copy }),
  }),
});
export interface LiveStorage {
  manage?(id: string, action: 'rename' | 'duplicate' | 'remove' | 'restore', name?: string): Promise<unknown>;
  list(): Promise<{ id: string; name: string; kit: string; template?: boolean }[]>;
  read(id: string): Promise<unknown>;
  write(record: { id: string; name: string; kit: string; design: unknown }): Promise<void>;
  remove(id: string): Promise<void>;
}
export function readLiveRecord(value: unknown) {
  if (new TextEncoder().encode(JSON.stringify(value)).length > 16 * 1024 * 1024) throw Error('Live kit exceeds 16 MB.');
  return record.parse(value);
}
const tx = studioTransactions('genvr-local-studio-live');
export const browserLiveStorage: LiveStorage = {
  list: () => tx('readonly', (s) => s.getAll()),
  read: (id) => tx('readonly', (s) => s.get(id)),
  write: async (value) => {
    await tx('readwrite', (s) => s.put(readLiveRecord(value)));
  },
  remove: async (id) => {
    await tx('readwrite', (s) => s.delete(id));
  },
};
