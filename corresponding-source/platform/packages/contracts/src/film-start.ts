import { z } from 'zod';

/** What a saved work is: a game (a world people play in), a film or a series. */
export const WORK_KINDS = ['game', 'film', 'series'] as const;
export const WorkKind = z.enum(WORK_KINDS);
export type WorkKind = z.infer<typeof WorkKind>;

/** The video shapes a film can be made in; each one becomes its own exported file. */
export const VIDEO_SHAPES = [
  { id: 'wide', name: 'Wide', ratio: '16:9', use: 'YouTube, TV' },
  { id: 'tall', name: 'Tall', ratio: '9:16', use: 'Reels, Shorts, TikTok' },
  { id: 'square', name: 'Square', ratio: '1:1', use: 'Posts' },
  { id: 'portrait', name: 'Portrait', ratio: '4:5', use: 'Instagram feed' },
  { id: 'cinema', name: 'Cinema', ratio: '21:9', use: 'Movie look' },
] as const;
export const VideoShape = z.enum(['wide', 'tall', 'square', 'portrait', 'cinema']);
export type VideoShape = z.infer<typeof VideoShape>;
export const VideoQuality = z.enum(['hd', 'fullhd', '4k']);
export type VideoQuality = z.infer<typeof VideoQuality>;

/** The largest side of a picture: a tall 4K film is 2160 x 3840. */
export const VIDEO_SIDE = { minWidth: 320, minHeight: 240, max: 3840 } as const;
const PIXELS: Record<VideoShape, Record<VideoQuality, readonly [number, number]>> = {
  wide: { hd: [1280, 720], fullhd: [1920, 1080], '4k': [3840, 2160] },
  tall: { hd: [720, 1280], fullhd: [1080, 1920], '4k': [2160, 3840] },
  square: { hd: [720, 720], fullhd: [1080, 1080], '4k': [2160, 2160] },
  portrait: { hd: [720, 900], fullhd: [1080, 1350], '4k': [2160, 2700] },
  cinema: { hd: [1680, 720], fullhd: [2560, 1080], '4k': [3840, 1620] },
};
export const videoSize = (shape: VideoShape, quality: VideoQuality = 'fullhd'): { width: number; height: number } => {
  const [width, height] = PIXELS[shape][quality];
  return { width, height };
};

export const StoryPartSeconds = z.union([z.literal(15), z.literal(30), z.literal(60)]);
export type StoryPartSeconds = z.infer<typeof StoryPartSeconds>;

/**
 * How long a work can be. A film longer than one chapter is made in chapters, a series in seasons of episodes; every
 * chapter and episode has its own timeline, so only one of them is open at a time.
 */
export const WORK_LIMITS = { /** One chapter of a long film. */ chapterSeconds: 600, /** One timeline: an episode, or a film without chapters. */ partSeconds: 3600,
  /** A whole film. */ filmSeconds: 4 * 3600, seasons: 10, /** In one season, when it is planned. */ seasonEpisodes: 50, /** In all seasons together. */ episodes: 200 } as const;

/** The worlds one film or series can hold, all saved in its project. */
export const FILM_WORLD_LIMIT = 12;

/** Characters with a name and a voice, and people in the background, that a film can start with. */
export const CAST_START = { main: 40, extras: 60 } as const;

/** The languages a film can have captions in; `voice`: a free voice can speak it, others need a character's own voice. */
export const FILM_LANGUAGES = [
  { code: 'en', voice: true }, { code: 'ar', voice: true }, { code: 'de', voice: true }, { code: 'fr', voice: true }, { code: 'es', voice: true },
  { code: 'it', voice: false }, { code: 'ru', voice: true }, { code: 'zh', voice: false }, { code: 'nl', voice: true }, { code: 'hi', voice: false },
  { code: 'ja', voice: false }, { code: 'tr', voice: false }, { code: 'pt', voice: true }, { code: 'fa', voice: true }, { code: 'ur', voice: false },
] as const;
export const FilmLanguageCode = z.enum(FILM_LANGUAGES.map((l) => l.code) as [string, ...string[]]);

/**
 * How a new film or series starts: chosen in New film or New series (or by an agent) and kept in the project, so
 * the Studio can prepare the film the first time the project opens. Later changes are made in Film settings.
 */
export const FilmStart = z.object({
  /** A full film, one short clip, or stories: short parts that play one after another. */
  purpose: z.enum(['film', 'clip', 'stories']).default('film'),
  /** One or more shapes; the first one is the main size that is edited. */
  sizes: z.array(VideoShape).min(1).max(5).refine((list) => new Set(list).size === list.length, 'Each size only once.').default(['wide']),
  quality: VideoQuality.default('fullhd'),
  /** Stories: how long one part may be. */
  partSeconds: StoryPartSeconds.optional(),
  /** A look id of the film package; '' starts without a look. */
  look: z.string().max(40).regex(/^(?:[a-z0-9]+(?:-[a-z0-9]+)*)?$/).default(''),
  /** Series: the title of the first episode. */
  episode: z.string().trim().min(1).max(80).optional(),
  /** The planned length: of the whole film, or of one episode of a series. It is a plan and can change at any time. */
  seconds: z.number().int().min(10).max(WORK_LIMITS.filmSeconds).optional(),
  /** Series: seasons, and episodes in each season. */
  seasons: z.number().int().min(1).max(WORK_LIMITS.seasons).optional(),
  episodes: z.number().int().min(1).max(WORK_LIMITS.seasonEpisodes).optional(),
  /** The film's languages, the main one first: captions only (`text`), or captions and a voice (`text_voice`). */
  languages: z.array(z.object({ lang: FilmLanguageCode, level: z.enum(['text', 'text_voice']) }).strict()).min(1).max(FILM_LANGUAGES.length)
    .refine((rows) => new Set(rows.map((r) => r.lang)).size === rows.length, 'Each language only once.').optional(),
  /** How many main characters and how many extras; they wait in the film without a look. Both can change at any time. */
  cast: z.object({ main: z.number().int().min(0).max(CAST_START.main).default(0), extras: z.number().int().min(0).max(CAST_START.extras).default(0) }).strict().optional(),
}).strict();
export type FilmStart = z.infer<typeof FilmStart>;
