import { z } from 'zod';
export const platforms = {
  youtube: 'YouTube',
  twitch: 'Twitch',
  kick: 'KICK',
  facebook: 'Facebook',
  instagram: 'Instagram',
  tiktok: 'TikTok',
} as const;
export type Platform = keyof typeof platforms;
export const platformNames = z.strictObject(
  Object.fromEntries(Object.keys(platforms).map((key) => [key, z.string().trim().max(40).optional()])) as Record<
    Platform,
    z.ZodOptional<z.ZodString>
  >,
);
export type Names = Partial<Record<Platform, string>>;
export function placement(id: string, tall: boolean): [number, number, number, number] {
  return tall ? [240, 1710, 600, 48] : id === 'arabic' ? [660, 52, 600, 40] : [660, 1042, 600, 36];
}
