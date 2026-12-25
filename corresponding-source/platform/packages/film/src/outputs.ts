import { VIDEO_SHAPES, VideoQuality, VideoShape, videoSize, type FilmStart } from '@genvr/contracts';
import { filmLength } from './invariants.js';
import { startPlan } from './parts.js';
import { filmSettings, type FilmProject, type Framing, type CastMember } from './model.js';
import { end, floorFrame, fromSeconds, type Tick } from './time.js';

export { VIDEO_SHAPES, VideoQuality, VideoShape, videoSize };

/** The named shape a picture size belongs to (3% apart at most), or null for another size, e.g. a screen recording. */
export function shapeOf(size: { width: number; height: number }): VideoShape | null {
  const ratio = size.width / size.height;
  return VIDEO_SHAPES.map((s) => s.id).find((id) => { const s = videoSize(id); return Math.abs(ratio / (s.width / s.height) - 1) < 0.03; }) ?? null;
}
/** The quality a picture size belongs to, by its shorter side. */
export const qualityOf = (size: { width: number; height: number }): VideoQuality => {
  const side = Math.min(size.width, size.height);
  return side >= 1600 ? '4k' : side >= 1000 ? 'fullhd' : 'hd';
};

export interface OutputSize { shape: VideoShape | null; width: number; height: number; main: boolean }
/** Every size this film is exported in, the main one (the one that is edited) first. */
export function outputSizes(project: FilmProject): OutputSize[] {
  const main = shapeOf(project.size), quality = qualityOf(project.size);
  return [{ shape: main, ...project.size, main: true },
    ...(filmSettings(project).moreSizes ?? []).filter((s) => s.shape !== main).map((s) => ({ shape: s.shape, ...videoSize(s.shape, quality), main: false }))];
}

export const DEFAULT_FRAMING: Framing = { zoom: 1, x: 0, y: 0 };
/** How the main picture is placed in another size: the framing of this shot, else of the whole film. */
export function framingOf(project: FilmProject, shape: VideoShape, clip?: string): Framing {
  const size = filmSettings(project).moreSizes?.find((s) => s.shape === shape);
  return (clip ? size?.shots?.[clip] : undefined) ?? size?.framing ?? DEFAULT_FRAMING;
}

/** Where the main frame lies in another frame: its size and the offset of its middle, in pixels (y down). */
export interface FrameView { width: number; height: number; x: number; y: number }
/**
 * The main frame placed over a frame of another shape: zoom 1 fills it without bars, x and y (-1..1) choose which
 * side stays in view. Null when nothing has to be framed: the main shape, or a size the film does not list.
 */
export function frameView(project: FilmProject, frame: { width: number; height: number }, clip?: string): FrameView | null {
  const shape = shapeOf(frame);
  if (!shape || shape === shapeOf(project.size) || !filmSettings(project).moreSizes?.some((s) => s.shape === shape)) return null;
  const f = framingOf(project, shape, clip), k = Math.max(frame.width / project.size.width, frame.height / project.size.height) * f.zoom;
  const width = project.size.width * k, height = project.size.height * k;
  return { width, height, x: -f.x * Math.abs(width - frame.width) / 2, y: -f.y * Math.abs(height - frame.height) / 2 };
}

/** A picture with `fill` covers any frame by itself, also the main one; the framing chooses the part that is seen. */
export function fillView(project: FilmProject, frame: { width: number; height: number }, picture: { width: number; height: number }, clip: string): FrameView {
  const shape = shapeOf(frame), f = shape && shape !== shapeOf(project.size) ? framingOf(project, shape, clip) : DEFAULT_FRAMING;
  const k = Math.max(frame.width / picture.width, frame.height / picture.height) * f.zoom, width = picture.width * k, height = picture.height * k;
  return { width, height, x: -f.x * Math.abs(width - frame.width) / 2, y: -f.y * Math.abs(height - frame.height) / 2 };
}
/** Picture clips that show their whole recording fill the frame once the film gets another shape. */
export function fillFrame(project: FilmProject): FilmProject['tracks'] {
  return project.tracks.map((t) => t.kind !== 'picture' ? t : { ...t, clips: t.clips.map((c) => c.type === 'media' && !c.transform && !c.keys && c.fill === undefined ? { ...c, fill: true } : c) });
}

export interface StoryPart { number: number; start: Tick; end: Tick; /** The person moved the cut at the end of this part. */ moved: boolean }
/** A story part is never shorter than this. */
export const MIN_STORY_PART = fromSeconds(1);
/**
 * The parts of a film made as stories, or [] when it is not. A part ends at the cut the person set; otherwise at the
 * last shot change in the final fifth of the allowed length, so a shot is not broken when it can be avoided; otherwise
 * at the full length.
 */
export function storyParts(project: FilmProject): StoryPart[] {
  const stories = filmSettings(project).stories;
  if (!stories) return [];
  const length = filmLength(project), limit = fromSeconds(stories.seconds), parts: StoryPart[] = [];
  const changes = project.tracks.filter((t) => t.kind === 'picture' && !t.hidden).flatMap((t) => t.clips.map(end));
  for (let start = 0; start < length;) {
    const latest = start + limit;
    const inside = (at: Tick) => at >= start + MIN_STORY_PART && at <= latest && at < length;
    const mine = stories.cuts.filter(inside).sort((a, b) => a - b)[0];
    const change = length > latest ? Math.max(0, ...changes.filter((at) => inside(at) && at >= latest - limit / 5)) : 0;
    const stop = mine ?? Math.min(length, change || floorFrame(latest, project.rate));
    parts.push({ number: parts.length + 1, start, end: stop, moved: mine !== undefined });
    start = stop;
  }
  return parts;
}

/** A film with the choices of New film or New series (or of an agent) put into it. */
export function startFilm(film: FilmProject, start: FilmStart, name: string, kind: 'film' | 'series', id: () => string): FilmProject {
  const [main, ...more] = start.sizes;
  const settings = filmSettings(film);
  const made: FilmProject = {
    ...film, size: videoSize(main!, start.quality), ...(shapeOf(film.size) === main ? {} : { tracks: fillFrame(film) }),
    settings: { ...settings, kind, name: name.slice(0, 80), look: start.look, ...(start.languages ? { languages: start.languages.map((l) => ({ ...l })) } : {}),
      moreSizes: more.map((shape) => ({ shape })),
      ...(start.purpose === 'stories' ? { stories: { seconds: start.partSeconds ?? 15, cuts: [] } } : {}),
      // A short clip or a story is watched on a phone: large captions.
      ...(start.purpose === 'film' ? {} : { caption: { ...settings.caption, size: 'large' as const } }) },
    ...(film.episodes ? { episodes: film.episodes.map((e) => ({ ...e })) } : {}),
  };
  startPlan(made, start, id);
  // The characters asked for at the start wait without a look; the first one is the lead. Extras wait for looks and a place.
  const { main: people, extras } = start.cast ?? { main: 0, extras: 0 };
  if (people) made.cast = [...(film.cast ?? []), ...Array.from({ length: people }, (_, i): CastMember => { const own = id();
    return { id: own, name: `Character ${i + 1}`, actor: own, voices: {}, linesBy: { kind: 'owner' }, role: i ? 'support' : 'lead', personality: '', arc: '' }; })];
  if (extras) made.groups = [...(film.groups ?? []), { id: id(), kind: 'people', name: 'Extras', count: extras, looks: [], act: 'walk', radius: 8, seed: 101 }];
  return made;
}

/** A file name part from a title: letters and digits of any language, joined by dashes. */
export const fileTitle = (title: string): string => title.normalize('NFC').replace(/[^\p{L}\p{N}\p{M}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'film';
