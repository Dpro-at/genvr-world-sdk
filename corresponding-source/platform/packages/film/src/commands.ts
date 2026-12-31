import { z } from 'zod';
import * as edit from './edits.js';
import { EditError, findClip, transact, type EditContext } from './edits.js';
import { History } from './history.js';
import { languageStatus } from './cast.js';
import { filmLength } from './invariants.js';
import { CAST_LIMITS, CastGroup, GROUP_ACTS, GROUP_LIMITS, GroupFields, DirectorRun, DirectorStep, Episode, REVIEW_LIMITS, Suggestion, SuggestionKind, VoiceTake, CastMember, CastVoice, DEFAULT_SCENE_SOUND, DEFAULT_SUBTITLE_STYLE, NamedSpot, Framing, PlannedShot, SCENE_LIMITS, Scene, SceneSound, ShotLink, FilmSettings, LIMITS, ScriptLine, LanguageTag, Media, SceneCue, SubtitleStyle, TrackKind, filmSettings, FilmProject } from './model.js';
import { BLEND_MODES, EFFECTS, EFFECT_IDS, LOOKS, effectSeconds, isEffect, type EffectId } from './effects.js';
import { EASE_PRESETS } from './animate.js';
import { SELECTOR_SHAPES, TITLE_PRESET_IDS } from './titles.js';
import { TRANSITIONS, TRANSITION_KINDS, type TransitionKind } from './transitions.js';
import { end, frame, fromSeconds, secondsOnFrame, toSeconds, type Tick } from './time.js';
import { LESSON_LIMITS, LESSON_PART_KINDS, LOOK_PARTS, DEFAULT_LESSON_PARTS, Lesson, LessonLicence, LessonPart, LessonQuiz, PART_NAMES, SchoolTypeId, SubjectIdSchema, subjectName, type LessonPartKind } from './lesson.js';
import { DEFAULT_CHARACTER_RECIPE, StoryPartSeconds, VideoQuality, readCharacterRecipe, VideoShape, WORK_LIMITS } from '@genvr/contracts';
import { MIN_STORY_PART, fillFrame, framingOf, outputSizes, qualityOf, shapeOf, storyParts, videoSize } from './outputs.js';
import { dropPart, everyOtherPart, insertPart, isSeries, movePart, openPart, openPartOf, openTimeline, partLabel, partView, planWork, plannedSeconds, scenePreparation, sceneState,
  seasonEnd, timelineLength, timelineOf, timelines, workLength } from './parts.js';
import { DEFAULT_SCREEN, SCREEN_LIMITS, ScreenFrame, ScreenPointer, ScreenZoom, filmClicks, planZooms, stepsToScenes, type FilmScreen } from './screen.js';

/** What every command sees: the film, the selected clips and the playhead. */
export interface FilmState { project: FilmProject; selection: string[]; playhead: Tick }

export type CommandGroup = 'Edit' | 'Clip' | 'Track' | 'Caption' | 'Marker' | 'Project' | 'View';
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each spec types its own arguments; the list holds them all.
export interface CommandSpec<A = any> {
  /** Stable id used by buttons, keys, MCP and the assistant. */
  id: string;
  /** Undo label and button text. */
  label: string | ((args: A) => string);
  group: CommandGroup;
  shortcut?: string;
  /** Arguments; times are seconds and are put on the nearest frame. */
  args: z.ZodType<A>;
  /** null when the command can run now, otherwise the reason it cannot. */
  enabled?: (state: FilmState, args: A) => string | null;
  /** Changes the draft film (journal commands) or answers a question (queries). */
  run: (draft: FilmProject, args: A, context: CommandContext) => unknown;
  /** false for questions and for selection/playhead moves: no undo step, film unchanged. */
  journal: boolean;
  /** Changes only what is open, not the work: no undo step. */
  quiet?: boolean;
  /** Only the host calls it (for example a new recording carries a media file); not offered to MCP. */
  hostOnly?: boolean;
}
export interface CommandContext extends EditContext { state: FilmState }

const seconds = z.number().finite().min(0).max(3600);
const delta = z.number().finite().min(-3600).max(3600);
const ids = z.array(z.string().min(1).max(120)).max(200);
const clipId = z.string().min(1).max(120);
const at = (project: FilmProject, value: number) => secondsOnFrame(value, project.rate);
const selected = (state: FilmState, clips?: string[]) => clips?.length ? clips : state.selection;
const one = (state: FilmState, clip?: string) => clip ?? (state.selection.length === 1 ? state.selection[0] : undefined);
const needOne = (state: FilmState, clip?: string) => one(state, clip) ? null : 'Select one clip first.';
const lockedReason = (state: FilmState, clipIds: string[]) => {
  for (const x of clipIds) {
    const owner = state.project.tracks.find((t) => t.clips.some((c) => c.id === x));
    if (!owner) return `Clip ${x} not found.`;
    if (owner.locked) return `Track ${owner.name} is locked.`;
  }
  return null;
};
const effectArgs = z.record(z.string().max(60), z.union([z.number().finite(), z.string().max(200), z.boolean()]));
const effectId = z.enum(EFFECT_IDS as [EffectId, ...EffectId[]]);
/** Property paths: position, scale, rotation, opacity, volume, effects.<effect id>.<setting>, params.<setting> (adjustment layers). */
const prop = z.string().min(1).max(120);
const keyValue = z.union([z.number().finite(), z.tuple([z.number().finite(), z.number().finite()])]);
const sideArg = z.object({ interp: z.enum(['linear', 'hold', 'bezier', 'auto']), speed: z.number().finite().optional(),
  influence: z.number().finite().min(0.001).max(1).optional() }).strict();
const CueInput = SceneCue.extend({ start: seconds, end: seconds });
const toCues = (cues: z.infer<typeof CueInput>[]) => cues.map((c) => ({ ...c, start: fromSeconds(c.start), end: fromSeconds(c.end) }));


/** The film's screen settings with the defaults filled in (FL7b). */
const screenOf = (project: FilmProject): FilmScreen => ({ ...DEFAULT_SCREEN, ...project.screen, pointer: { ...DEFAULT_SCREEN.pointer, ...project.screen?.pointer } });
const editScreen = (d: FilmProject): FilmScreen => (d.screen = screenOf(d));
/** Picture clips that show a screen recording, with that recording. */
const screenClips = (d: FilmProject, mediaId?: string) => d.tracks.filter((t) => t.kind === 'picture' && !t.hidden).flatMap((t) => t.clips)
  .flatMap((c) => { if (c.type !== 'media' || (mediaId && c.media !== mediaId)) return []; const media = d.media.find((m) => m.id === c.media);
    return media?.screen ? [{ start: c.start, duration: c.duration, in: c.in, media }] : []; });
const checkZoom = (d: FilmProject, zoom: { start: Tick; end: Tick }) => {
  if (zoom.end <= zoom.start) throw new EditError('A zoom must end after it starts.');
  if (zoom.end > filmLength(d)) throw new EditError('A zoom must end inside the film.');
  if (d.screen?.zooms.some((z) => z.start < zoom.end && zoom.start < z.end && z !== zoom)) throw new EditError('Zooms cannot overlap; move or shorten the other zoom first.');
};
const unit = z.number().finite().min(0).max(1);

/** Times in a readable form for agents: seconds beside ticks. */
export function describe(whole: FilmProject, options: { episode?: string | undefined } = {}) {
  const project = options.episode ? partView(whole, options.episode) : whole;
  // A long work is read one episode or chapter at a time; the list of parts always shows them all.
  const number = Math.max(1, openPart(project)), big = (project.scenes?.length ?? 0) > 120 || (project.lines?.length ?? 0) > 400 || project.media.length > 200;
  const here = big && project.episodes?.length ? { scenes: (project.scenes ?? []).filter((x) => x.episode === number), lines: (project.lines ?? []).filter((x) => x.episode === number) } : null;
  const scenes = here?.scenes ?? project.scenes ?? [], shown = here && new Set([...scenes.flatMap((x) => x.shots), ...project.tracks.flatMap((t) => t.clips.flatMap((c) => c.type === 'media' ? [c.media] : []))]);
  const recordings = shown ? project.media.filter((m) => shown.has(m.id)) : project.media;
  const s = (t: Tick) => Math.round(toSeconds(t) * 1000) / 1000;
  return {
    seconds: s(filmLength(project)), rate: project.rate, size: project.size,
    // Everything a person can set is visible to agents too (owner N-065): languages, the shown one, the subtitle look,
    // ducking, the In/Out range and saved looks.
    languages: project.tracks.filter((t) => t.kind === 'caption' && t.lang).map((t) => ({ lang: t.lang!, track: t.id, lines: t.clips.length,
      voice: project.tracks.find((v) => v.kind === 'sound' && v.lang === t.lang)?.id ?? null })),
    shownLanguage: project.tracks.find((t) => t.kind === 'caption' && t.lang && !t.hidden)?.lang ?? null,
    subtitleStyle: { ...DEFAULT_SUBTITLE_STYLE, ...project.subtitleStyle },
    settings: filmSettings(project),
    sizes: outputSizes(project), storyParts: storyParts(project).map((p) => ({ part: p.number, start: s(p.start), end: s(p.end), moved: p.moved })),
    cast: project.cast ?? [], groups: project.groups ?? [], lines: here?.lines ?? project.lines ?? [], languageStatus: languageStatus(project),
    ...(here ? { only: `Scenes, lines and recordings of ${partLabel(project, number)}. Inspect with another episode id to read that one.` } : {}),
    // The state of a scene follows from what it holds: idea, preparing, ready, filming, filmed.
    scenes: scenes.map((x) => ({ ...x, state: sceneState(project, x), preparation: scenePreparation(project, x) })), links: project.links ?? [],
    // Episodes of a series or chapters of a film. The timeline below is the open one's.
    episodes: (project.episodes ?? []).map(({ timeline: _timeline, ...e }, i) => ({ ...e, number: i + 1, label: partLabel(project, i + 1), open: e.id === project.open,
      made: s(timelineLength(e.id === project.open ? openTimeline(project) : project.episodes![i]!.timeline)), scenes: (project.scenes ?? []).filter((x) => x.episode === i + 1).length })),
    planned: plannedSeconds(project), made: s(workLength(project)), director: project.director ?? null,
    screen: screenOf(project),
    lesson: project.lesson ?? null,
    screenRecordings: project.media.filter((m) => m.screen).map((m) => ({ media: m.id, name: m.name, device: m.screen!.device,
      clicks: m.screen!.pointer.filter((e) => e.kind === 'down').length, steps: m.screen!.steps.length })),
    requests: project.requests ?? [], suggestions: project.suggestions ?? [], takes: (project.takes ?? []).map(({ asset: _asset, ...t }) => t),
    ...(project.ducking ? { ducking: project.ducking } : {}),
    ...(project.range ? { range: { in: s(project.range.in), out: s(project.range.out) } } : {}),
    ...(project.looks ? { looks: Object.keys(project.looks) } : {}),
    tracks: project.tracks.map((t) => ({ id: t.id, kind: t.kind, name: t.name, ...(t.lang ? { lang: t.lang } : {}), locked: t.locked, muted: t.muted, solo: t.solo, hidden: t.hidden,
      clips: t.clips.map((c) => ({ ...c, startSeconds: s(c.start), endSeconds: s(end(c)), ...(c.type === 'media' ? { inSeconds: s(c.in) } : {}) })) })),
    media: recordings.map((m) => ({ id: m.id, kind: m.kind, ...(m.takes?.length ? { take: m.take ?? 1, takes: m.takes.map((t) => t.take) } : {}), name: m.name, seconds: s(m.duration), camera: m.camera?.preset ?? null, hasSound: m.hasSound ?? false, ...(m.picture ? { picture: m.picture.move } : {}),
      cues: m.cues.map((c) => ({ ...c, start: s(c.start), end: s(c.end) })) })),
    markers: project.markers.map((m) => ({ ...m, seconds: s(m.at) })),
    draft: project.draft.map((c) => ({ ...c, start: s(c.start), end: s(c.end) })),
  };
}

/** Why no more scenes fit into this part, or null. */
function sceneRoom(d: FilmProject, part: number, more: number): string | null {
  const all = d.scenes ?? [];
  return all.filter((s) => s.episode === part).length + more > SCENE_LIMITS.scenes ? `${d.episodes?.length ? `${partLabel(d, part) || 'A part'} has` : 'A film without chapters has'} at most ${SCENE_LIMITS.scenes} scenes.`
    : all.length + more > SCENE_LIMITS.all ? `A work has at most ${SCENE_LIMITS.all} scenes.` : null;
}
type Take = NonNullable<Media['takes']>[number];
const takeOf = (m: Media): Take => ({ take: m.take ?? 1, asset: m.asset, duration: m.duration, camera: m.camera, cues: m.cues, ...(m.hasSound === undefined ? {} : { hasSound: m.hasSound }) });
/** Puts another recording into a shot, on the timelines of all parts. */
function swapTake(d: FilmProject, media: string, next: Parameters<typeof edit.replaceMedia>[2]) {
  edit.replaceMedia(d, media, next);
  everyOtherPart(d, (t) => t.tracks.some((x) => x.clips.some((c) => c.type === 'media' && c.media === media)), (view) => edit.replaceMedia(view, media, next));
}

/** Characters named by an episode must be in the cast. */
function checkCast(d: FilmProject, cast: string[]) { for (const c of cast) if (!d.cast?.some((m) => m.id === c)) throw new EditError('Add the character to the cast first.'); }

/** Editing commands a suggestion may carry (FILM-D1): looks, transitions and effects of one shot, nothing else. */
const SUGGESTION_STEPS = new Set(['transition.add', 'transition.set', 'transition.remove', 'look.apply', 'effect.add', 'effect.set', 'effect.remove', 'property.set', 'property.clear', 'clip.blend']);

/** A scene may name only characters and recordings of this film; spots have different names. */
function checkSceneRefs(d: FilmProject, scene: z.infer<typeof Scene>) {
  for (const w of scene.who) if (!d.cast?.some((c) => c.id === w.cast)) throw new EditError('Add the character to the cast first.');
  for (const m of scene.shots) if (!d.media.some((x) => x.id === m)) throw new EditError('That recording is not in this film.');
  for (const g of scene.groups ?? []) if (!d.groups?.some((x) => x.id === g.group)) throw new EditError('That group is not in this film.');
  if (new Set((scene.groups ?? []).map((g) => g.group)).size !== (scene.groups ?? []).length) throw new EditError('Each group only once in a scene.');
  if (new Set(scene.spots.map((s) => s.name.toLowerCase())).size !== scene.spots.length) throw new EditError('Each spot of a scene needs its own name.');
  NamedSpot.array().parse(scene.spots);
}
/** Takes a group out of the film and out of every scene. */
function dropGroup(d: FilmProject, id: string) {
  d.groups = (d.groups ?? []).filter((g) => g.id !== id);
  for (const scene of d.scenes ?? []) if (scene.groups) scene.groups = scene.groups.filter((g) => g.group !== id);
}
/** A changed or new group must fit its world, and what it follows must be in the cast. */
function checkGroup(d: FilmProject, group: CastGroup) {
  if (group.follow && !d.cast?.some((c) => c.id === group.follow)) throw new EditError('Add the character to the cast first.');
  const others = (d.groups ?? []).filter((g) => g.id !== group.id && g.at && (g.world ?? '') === (group.world ?? ''));
  if (group.at && others.reduce((n, g) => n + g.count, group.count) > GROUP_LIMITS.world) throw new EditError(`One world has at most ${GROUP_LIMITS.world} extras and animals together.`);
}
/** A planned shot of a scene; its recording, when set, must be a video of this film. */
function plannedShot(d: FilmProject, sceneId: string, planId: string) {
  const scene = d.scenes?.find((s) => s.id === sceneId);
  if (!scene) throw new EditError('Scene not found.');
  const item = scene.plan?.find((p) => p.id === planId);
  if (!item) throw new EditError('Planned shot not found.');
  return item;
}
function checkPlannedShot(d: FilmProject, item: z.infer<typeof PlannedShot>) {
  if (item.shot && !d.media.some((m) => m.id === item.shot && m.kind === 'video')) throw new EditError('That recording is not in this film.');
}
/** Links join two recordings of this film at times inside them; a flashback returns inside the first shot. */
function checkLink(d: FilmProject, link: z.infer<typeof ShotLink>) {
  const from = d.media.find((m) => m.id === link.from.media), to = d.media.find((m) => m.id === link.to.media);
  if (!from || !to) throw new EditError('Both ends of a link must be recordings of this film.');
  if (link.from.at > toSeconds(from.duration) + 0.001 || link.to.at > toSeconds(to.duration) + 0.001) throw new EditError('A link time must be inside its shot.');
  if (link.kind === 'flashback' && link.returnAt === undefined) throw new EditError('A flashback needs the time it returns to (returnAt).');
  if (link.returnAt !== undefined && link.returnAt > toSeconds(from.duration) + 0.001) throw new EditError('The return time must be inside the first shot.');
}

/* ---------------------------------------------------------------- E-Learning lessons (EL2, EL3) */
const lessonOf = (d: FilmProject) => { if (!d.lesson) throw new EditError('This film has no lesson yet; start one with lesson.new.'); return d.lesson; };
const lessonPart = (d: FilmProject, partId: string) => {
  const part = lessonOf(d).parts.find((p) => p.id === partId);
  if (!part) throw new EditError('Lesson part not found.');
  return part;
};
/** What a part's scene tells whoever makes it: the part's text, and for a quiz the question, pause and answer. */
const partInstructions = (part: LessonPart) => [
  part.text,
  ...(part.kind === 'quiz' && part.quiz ? [`Question: ${part.quiz.question}`, `Pause: ${part.quiz.pause} s`, `Answer: ${part.quiz.answer}`] : []),
  ...(part.terms?.length ? [`Shown terms: ${part.terms.join(', ')}`] : []),
  ...(part.sources?.length ? [`Sources: ${part.sources.join('; ')}`] : []),
].filter(Boolean).join('\n').slice(0, 2000);
const partScene = (part: LessonPart, id: string) => Scene.parse({ id, name: part.title, place: '', when: '', instructions: partInstructions(part), who: [], shots: [], spots: [], sound: DEFAULT_SCENE_SOUND, episode: 1 });
const syncPartScene = (d: FilmProject, part: LessonPart) => {
  const scene = d.scenes?.find((sc) => sc.id === part.scene);
  if (scene) { scene.name = part.title; scene.instructions = partInstructions(part); }
};
/** Keeps the lesson's scenes in the order of its parts, in the places where lesson scenes already sit. */
const orderPartScenes = (d: FilmProject) => {
  const scenes = d.scenes ?? [], ids = new Set(lessonOf(d).parts.map((p) => p.scene).filter(Boolean));
  const slots = scenes.flatMap((sc, i) => ids.has(sc.id) ? [i] : []);
  const ordered = lessonOf(d).parts.flatMap((p) => scenes.filter((sc) => sc.id === p.scene));
  slots.forEach((slot, i) => { scenes[slot] = ordered[i]!; });
};
const partTitle = (kind: LessonPartKind, lang: 'de' | 'en', taken: readonly LessonPart[]) => {
  const name = PART_NAMES[kind][lang], same = taken.filter((p) => p.kind === kind).length;
  return (['quiz', 'word', 'step', 'task', 'example'].includes(kind) ? `${name} ${same + 1}` : same ? `${name} ${same + 1}` : name).slice(0, 60);
};
const newPart = (kind: LessonPartKind, lang: 'de' | 'en', taken: readonly LessonPart[], id: string, title?: string, text = ''): LessonPart => LessonPart.parse({
  id, kind, title: title?.trim() || partTitle(kind, lang, taken), text, checked: false,
  ...(kind === 'quiz' ? { quiz: { question: '', answer: '', pause: 5 } } : {}),
});
const LessonLang = z.enum(['de', 'en']).default('de');
const lessonFields = {
  subject: SubjectIdSchema, subjectName: z.string().min(1).max(80).optional(), school: SchoolTypeId, grade: z.number().int().min(1).max(13),
  topic: z.string().min(1).max(120), goals: z.array(z.string().min(1).max(300)).max(LESSON_LIMITS.goals),
  minutes: z.number().int().min(1).max(30), course: z.string().max(80).optional(), licence: LessonLicence, author: z.string().max(80),
};

export const COMMANDS: CommandSpec[] = [
  { id: 'edit.undo', label: 'Undo', group: 'Edit', shortcut: 'Ctrl+Z', args: z.object({}).strict(), journal: false, run: () => undefined },
  { id: 'edit.redo', label: 'Redo', group: 'Edit', shortcut: 'Ctrl+Shift+Z', args: z.object({}).strict(), journal: false, run: () => undefined },
  {
    id: 'history.goto', label: 'Go to history step', group: 'Edit', journal: false, run: () => undefined,
    /** `done` = how many steps stay done (0 = before the first edit); later steps can be redone. */
    args: z.object({ done: z.number().int().min(0).max(400) }).strict(),
  },
  {
    id: 'clip.split', label: 'Split', group: 'Clip', shortcut: 'Ctrl+K', journal: true,
    args: z.object({ at: seconds.optional(), clips: ids.optional(), tracks: ids.optional() }).strict(),
    enabled: (state, args) => {
      const time = args.at === undefined ? state.playhead : at(state.project, args.at);
      const tracks = state.project.tracks.filter((t) => !t.locked && (!args.tracks?.length || args.tracks.includes(t.id)));
      return tracks.some((t) => t.clips.some((c) => (!args.clips?.length || args.clips.includes(c.id)) && c.start < time && end(c) > time))
        ? null : 'No clip under the playhead.';
    },
    run: (d, a, x) => edit.split(d, { at: a.at === undefined ? x.state.playhead : at(d, a.at), ...(a.clips ? { clips: a.clips } : {}), ...(a.tracks ? { tracks: a.tracks } : {}) }, x),
  },
  {
    id: 'clip.remove', label: (a) => a.ripple ? 'Ripple delete' : 'Delete', group: 'Clip', shortcut: 'Delete', journal: true,
    // `sync` (FILM-15): a ripple also moves what comes after on the other tracks (default).
    args: z.object({ clips: ids.optional(), ripple: z.boolean().default(false), sync: z.boolean().default(true) }).strict(),
    enabled: (s, a) => selected(s, a.clips).length ? lockedReason(s, selected(s, a.clips)) : 'Select a clip first.',
    run: (d, a, x) => edit.remove(d, { clips: selected(x.state, a.clips), ripple: a.ripple, sync: a.sync }),
  },
  {
    id: 'clip.trim', label: (a) => a.ripple ? 'Ripple trim' : 'Trim', group: 'Clip', journal: true,
    args: z.object({ clip: clipId.optional(), edge: z.enum(['start', 'end']), by: delta.optional(), to: seconds.optional(), ripple: z.boolean().default(false), sync: z.boolean().default(true) }).strict()
      .refine((a) => (a.by === undefined) !== (a.to === undefined), 'Give either by (seconds to move the edge) or to (the edge time in seconds).'),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => {
      const clip = one(x.state, a.clip)!, found = findClip(d, clip).clip;
      const edgeAt = a.edge === 'start' ? found.start : end(found);
      const moveBy = a.to !== undefined ? at(d, a.to) - edgeAt : secondsOnFrame(a.by!, d.rate);
      edit.trim(d, { clip, edge: a.edge, delta: moveBy, ripple: a.ripple, sync: a.sync });
    },
  },
  {
    id: 'clip.move', label: 'Move clip', group: 'Clip', journal: true,
    args: z.object({ clip: clipId.optional(), start: seconds, track: clipId.optional(), mode: z.enum(['overwrite', 'insert']).default('overwrite') }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.move(d, { clip: one(x.state, a.clip)!, start: at(d, a.start), mode: a.mode, ...(a.track ? { track: a.track } : {}) }, x),
  },
  {
    id: 'clip.slip', label: 'Slip', group: 'Clip', journal: true,
    args: z.object({ clip: clipId.optional(), by: delta }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.slip(d, { clip: one(x.state, a.clip)!, delta: secondsOnFrame(a.by, d.rate) }),
  },
  {
    id: 'clip.roll', label: 'Rolling edit', group: 'Clip', journal: true,
    args: z.object({ clip: clipId.optional(), by: delta }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.roll(d, { clip: one(x.state, a.clip)!, delta: secondsOnFrame(a.by, d.rate) }),
  },
  {
    id: 'clip.slide', label: 'Slide', group: 'Clip', journal: true,
    args: z.object({ clip: clipId.optional(), by: delta }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.slide(d, { clip: one(x.state, a.clip)!, delta: secondsOnFrame(a.by, d.rate) }),
  },
  {
    id: 'clip.set', label: 'Clip settings', group: 'Clip', journal: true,
    args: z.object({ clip: clipId.optional(), volume: z.number().finite().min(0).max(2).optional(), name: z.string().max(120).optional(),
      text: z.string().max(500).optional(), style: z.enum(['subtitle', 'title', 'name']).optional() }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.setClip(d, { ...a, clip: one(x.state, a.clip)! }),
  },
  {
    id: 'clip.place', label: 'Place recording', group: 'Clip', journal: true,
    args: z.object({ media: clipId, track: clipId.optional(), start: seconds.optional(), in: seconds.optional(), duration: seconds.optional(),
      mode: z.enum(['overwrite', 'insert']).default('overwrite') }).strict(),
    enabled: (s, a) => s.project.media.some((m) => m.id === a.media) ? null : 'That recording is not in this film.',
    run: (d, a, x) => {
      const media = d.media.find((m) => m.id === a.media)!;
      const kind = media.kind === 'audio' ? 'sound' : 'picture';
      const trackId = a.track ?? d.tracks.find((t) => t.kind === kind && !t.locked)?.id;
      if (!trackId) throw new EditError(`Add an unlocked ${kind} track first.`);
      return edit.place(d, { media: a.media, track: trackId, start: a.start === undefined ? x.state.playhead : at(d, a.start), mode: a.mode,
        ...(a.in !== undefined ? { in: at(d, a.in) } : {}), ...(a.duration !== undefined ? { duration: at(d, a.duration) } : {}) }, x);
    },
  },
  {
    id: 'layer.place', label: 'Place layer', group: 'Clip', journal: true,
    args: z.object({ media: clipId, track: clipId.optional(), start: seconds.optional(), duration: seconds.optional() }).strict(),
    enabled: (s, a) => s.project.media.some((m) => m.id === a.media) ? null : 'That picture is not in this film.',
    run: (d, a, x) => edit.placeLayer(d, { media: a.media, start: a.start === undefined ? x.state.playhead : at(d, a.start),
      duration: at(d, a.duration ?? toSeconds(d.media.find((m) => m.id === a.media)!.duration)), ...(a.track ? { track: a.track } : {}) }, x),
  },
  {
    id: 'clip.fill', label: 'Fill the frame', group: 'Clip', journal: true,
    args: z.object({ clip: clipId, on: z.boolean() }).strict(),
    enabled: (st, a) => lockedReason(st, [a.clip]),
    run: (d, a) => { const clip = findClip(d, a.clip).clip; if (clip.type !== 'media') throw new EditError('Only a picture can fill the frame.'); clip.fill = a.on; },
  },
  {
    id: 'clip.transform', label: 'Transform', group: 'Clip', journal: true,
    args: z.object({ clip: clipId.optional(), x: z.number().finite().min(-4).max(4).optional(), y: z.number().finite().min(-4).max(4).optional(),
      scale: z.number().finite().min(0.01).max(10).optional(), rotation: z.number().finite().min(-3600).max(3600).optional(),
      opacity: z.number().finite().min(0).max(1).optional() }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.setTransform(d, { ...a, clip: one(x.state, a.clip)! }),
  },
  {
    id: 'clip.blend', label: 'Blend mode', group: 'Clip', journal: true,
    args: z.object({ clip: clipId.optional(), mode: z.enum(BLEND_MODES) }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.setBlend(d, { clip: one(x.state, a.clip)!, mode: a.mode }),
  },
  {
    id: 'effect.add', label: (a: { effect: string }) => `Add ${isEffect(a.effect) ? EFFECTS[a.effect].label.toLowerCase() : 'effect'}`, group: 'Clip', journal: true,
    args: z.object({ clip: clipId.optional(), effect: effectId, params: effectArgs.optional() }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.addEffect(d, { clip: one(x.state, a.clip)!, effect: a.effect, ...(a.params ? { params: a.params } : {}) }, x),
  },
  {
    id: 'effect.set', label: 'Effect settings', group: 'Clip', journal: true,
    args: z.object({ clip: clipId.optional(), effect: clipId.optional(), params: effectArgs.optional(), enabled: z.boolean().optional() }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.setEffect(d, { clip: one(x.state, a.clip)!, ...(a.effect ? { effect: a.effect } : {}), ...(a.params ? { params: a.params } : {}),
      ...(a.enabled !== undefined ? { enabled: a.enabled } : {}) }),
  },
  {
    id: 'effect.remove', label: 'Remove effect', group: 'Clip', journal: true,
    args: z.object({ clip: clipId.optional(), effect: clipId }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.removeEffect(d, { clip: one(x.state, a.clip)!, effect: a.effect }),
  },
  {
    id: 'adjustment.add', label: 'Add adjustment layer', group: 'Clip', journal: true,
    args: z.object({ effect: effectId, params: effectArgs.optional(), start: seconds.optional(), duration: seconds.optional(), track: clipId.optional() }).strict(),
    run: (d, a, x) => edit.addAdjustment(d, { effect: a.effect, start: a.start === undefined ? x.state.playhead : at(d, a.start), duration: at(d, a.duration ?? effectSeconds(a.effect)),
      ...(a.params ? { params: a.params } : {}), ...(a.track ? { track: a.track } : {}) }, x),
  },
  {
    id: 'key.add', label: 'Add key', group: 'Clip', shortcut: 'K', journal: true,
    args: z.object({ clip: clipId.optional(), property: prop, at: seconds.optional(), value: keyValue.optional() }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.addKey(d, { clip: one(x.state, a.clip)!, property: a.property, at: a.at === undefined ? x.state.playhead : at(d, a.at),
      ...(a.value !== undefined ? { value: a.value } : {}) }, x),
  },
  {
    id: 'key.set', label: 'Change key', group: 'Clip', journal: true,
    args: z.object({ clip: clipId.optional(), property: prop, key: clipId, value: keyValue.optional(), at: seconds.optional(),
      in: sideArg.optional(), out: sideArg.optional() }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.setKey(d, { clip: one(x.state, a.clip)!, property: a.property, key: a.key, ...(a.value !== undefined ? { value: a.value } : {}),
      ...(a.at !== undefined ? { at: at(d, a.at) } : {}), ...(a.in ? { in: a.in } : {}), ...(a.out ? { out: a.out } : {}) }),
  },
  {
    id: 'key.remove', label: 'Remove key', group: 'Clip', journal: true,
    args: z.object({ clip: clipId.optional(), property: prop, key: clipId }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.removeKey(d, { clip: one(x.state, a.clip)!, property: a.property, key: a.key }),
  },
  {
    id: 'key.ease', label: (a: { preset: string }) => a.preset === 'easy' ? 'Easy ease' : a.preset === 'in' ? 'Ease in' : a.preset === 'out' ? 'Ease out' : a.preset === 'hold' ? 'Hold keys' : 'Linear keys',
    group: 'Clip', shortcut: 'F9 (easy)', journal: true,
    args: z.object({ clip: clipId.optional(), property: prop, keys: ids.optional(), preset: z.enum(EASE_PRESETS) }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.easeKeys(d, { clip: one(x.state, a.clip)!, property: a.property, preset: a.preset, ...(a.keys ? { keys: a.keys } : {}) }),
  },
  {
    id: 'property.set', label: (a: { property: string }) => `Set ${a.property}`, group: 'Clip', journal: true,
    args: z.object({ clip: clipId.optional(), property: prop, value: keyValue, at: seconds.optional() }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.setProperty(d, { clip: one(x.state, a.clip)!, property: a.property, value: a.value, at: a.at === undefined ? x.state.playhead : at(d, a.at) }, x),
  },
  {
    id: 'property.clear', label: 'Stop animating', group: 'Clip', journal: true,
    args: z.object({ clip: clipId.optional(), property: prop, at: seconds.optional() }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.clearKeys(d, { clip: one(x.state, a.clip)!, property: a.property, at: a.at === undefined ? x.state.playhead : at(d, a.at) }),
  },
  {
    id: 'title.add', label: (a: { template?: string }) => `Add ${a.template === 'strip' ? 'name strip' : a.template === 'credits' ? 'end credits' : 'title card'}`,
    group: 'Caption', journal: true,
    args: z.object({ template: z.enum(['card', 'strip', 'credits']).default('card'), text: z.string().min(1).max(2000), subtitle: z.string().max(500).optional(),
      start: seconds.optional(), duration: seconds.default(4) }).strict(),
    run: (d, a, x) => edit.addTitle(d, { template: a.template, text: a.text, start: a.start === undefined ? x.state.playhead : at(d, a.start), duration: at(d, a.duration),
      ...(a.subtitle ? { subtitle: a.subtitle } : {}) }, x),
  },
  {
    id: 'title.style', label: 'Title style', group: 'Caption', journal: true,
    args: z.object({ clip: clipId.optional(), text: z.string().max(2000).optional(), subtitle: z.string().max(500).optional(),
      font: z.enum(['nunito', 'serif', 'mono', 'display']).optional(), size: z.number().finite().min(8).max(400).optional(),
      color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(), weight: z.union([z.literal(400), z.literal(700), z.literal(900)]).optional(),
      align: z.enum(['left', 'center', 'right']).optional(), shadow: z.boolean().optional(),
      /** null removes the outline / box. */
      outline: z.object({ color: z.string().regex(/^#[0-9a-fA-F]{6}$/), width: z.number().finite().min(0).max(20) }).strict().nullable().optional(),
      box: z.object({ color: z.string().regex(/^#[0-9a-fA-F]{6}$/), opacity: z.number().finite().min(0).max(1) }).strict().nullable().optional() }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.styleTitle(d, { ...a, clip: one(x.state, a.clip)! } as Parameters<typeof edit.styleTitle>[1]),
  },
  {
    id: 'title.animate', label: (a: { preset?: string; edge?: string }) => `Animate title (${a.preset ?? 'preset'} ${a.edge ?? 'in'})`, group: 'Caption', journal: true,
    args: z.object({ clip: clipId.optional(), preset: z.enum(TITLE_PRESET_IDS as [string, ...string[]]), edge: z.enum(['in', 'out']).default('in') }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.animateTitle(d, { clip: one(x.state, a.clip)!, preset: a.preset, edge: a.edge }, x),
  },
  {
    id: 'animator.set', label: 'Change animator', group: 'Caption', journal: true,
    args: z.object({ clip: clipId.optional(), animator: clipId,
      props: z.object({ opacity: z.number().finite().min(-1).max(1).optional(), x: z.number().finite().optional(), y: z.number().finite().optional(),
        scale: z.number().finite().min(-1).max(10).optional(), rotation: z.number().finite().optional(), tracking: z.number().finite().optional() }).strict().optional(),
      selector: z.object({ based: z.enum(['chars', 'words', 'lines']).optional(), shape: z.enum(SELECTOR_SHAPES).optional(),
        random: z.boolean().optional(), seed: z.number().int().min(0).max(1_000_000).optional() }).strict().optional() }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.setAnimator(d, { clip: one(x.state, a.clip)!, animator: a.animator, ...(a.props ? { props: a.props } : {}),
      ...(a.selector ? { selector: a.selector as Partial<import('./titles.js').Selector> } : {}) }),
  },
  {
    id: 'animator.remove', label: 'Remove animator', group: 'Caption', journal: true,
    args: z.object({ clip: clipId.optional(), animator: clipId }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.removeAnimator(d, { clip: one(x.state, a.clip)!, animator: a.animator }),
  },
  {
    id: 'transition.add', label: (a: { kind?: string }) => `Add ${a.kind && Object.hasOwn(TRANSITIONS, a.kind) ? TRANSITIONS[a.kind as TransitionKind].label.toLowerCase() : 'transition'}`,
    group: 'Clip', shortcut: 'Ctrl+D (dissolve)', journal: true,
    args: z.object({ clip: clipId.optional(), kind: z.enum(TRANSITION_KINDS as [TransitionKind, ...TransitionKind[]]).default('dissolve'),
      duration: z.number().finite().min(0.04).max(10).default(1), align: z.enum(['centre', 'start', 'end']).default('centre'),
      params: z.record(z.string().max(40), z.union([z.number().finite(), z.string().max(40)])).optional() }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.addTransition(d, { clip: one(x.state, a.clip)!, kind: a.kind, duration: at(d, a.duration), align: a.align, ...(a.params ? { params: a.params } : {}) }),
  },
  {
    id: 'transition.set', label: 'Change transition', group: 'Clip', journal: true,
    args: z.object({ clip: clipId.optional(), kind: z.enum(TRANSITION_KINDS as [TransitionKind, ...TransitionKind[]]).optional(),
      duration: z.number().finite().min(0.04).max(10).optional(), align: z.enum(['centre', 'start', 'end']).optional(),
      params: z.record(z.string().max(40), z.union([z.number().finite(), z.string().max(40)])).optional() }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.setTransition(d, { clip: one(x.state, a.clip)!, ...(a.kind ? { kind: a.kind } : {}), ...(a.duration !== undefined ? { duration: at(d, a.duration) } : {}),
      ...(a.align ? { align: a.align } : {}), ...(a.params ? { params: a.params } : {}) }),
  },
  {
    id: 'transition.remove', label: 'Remove transition', group: 'Clip', journal: true,
    args: z.object({ clip: clipId.optional() }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.removeTransition(d, one(x.state, a.clip)!),
  },
  {
    id: 'look.apply', label: (a: { look?: string }) => `Look: ${a.look && LOOKS[a.look] ? LOOKS[a.look]!.label : a.look ?? ''}`, group: 'Clip', journal: true,
    args: z.object({ clip: clipId.optional(), look: z.string().min(1).max(60) }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.applyLook(d, { clip: one(x.state, a.clip)!, look: a.look }, x),
  },
  {
    id: 'look.save', label: 'Save look', group: 'Clip', journal: true,
    args: z.object({ clip: clipId.optional(), name: z.string().min(1).max(60) }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.saveLook(d, { clip: one(x.state, a.clip)!, name: a.name }),
  },
  {
    id: 'clip.fade', label: 'Sound fade', group: 'Clip', journal: true,
    args: z.object({ clip: clipId.optional(), in: seconds.optional(), out: seconds.optional() }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.setFade(d, { clip: one(x.state, a.clip)!, ...(a.in !== undefined ? { in: at(d, a.in) } : {}), ...(a.out !== undefined ? { out: at(d, a.out) } : {}) }),
  },
  {
    id: 'clip.soundType', label: (a: { type?: string }) => `Sound type: ${a.type ?? ''}`, group: 'Clip', journal: true,
    args: z.object({ clip: clipId.optional(), type: z.enum(['dialogue', 'music', 'effects', 'ambience']) }).strict(),
    enabled: (s, a) => needOne(s, a.clip) ?? lockedReason(s, [one(s, a.clip)!]),
    run: (d, a, x) => edit.setSoundType(d, { clip: one(x.state, a.clip)!, type: a.type }),
  },
  {
    id: 'sound.duck', label: 'Ducking', group: 'Project', journal: true,
    args: z.object({ on: z.boolean().optional(), amount: z.number().finite().min(0).max(40).optional(), fade: z.number().finite().min(0).max(3).optional() }).strict(),
    run: (d, a) => edit.setDucking(d, a),
  },
  {
    id: 'gap.close', label: 'Close gap', group: 'Clip', journal: true,
    args: z.object({ track: clipId, at: seconds.optional() }).strict(),
    run: (d, a, x) => edit.closeGap(d, { track: a.track, at: a.at === undefined ? x.state.playhead : at(d, a.at) }),
  },
  {
    id: 'track.add', label: (a) => `Add ${a.kind} track`, group: 'Track', journal: true,
    args: z.object({ kind: TrackKind }).strict(), run: (d, a, x) => edit.addTrack(d, a.kind, x),
  },
  { id: 'track.remove', label: 'Remove track', group: 'Track', journal: true, args: z.object({ track: clipId }).strict(), run: (d, a) => edit.removeTrack(d, a.track) },
  {
    id: 'track.set', label: (a) => a.locked !== undefined ? (a.locked ? 'Lock track' : 'Unlock track') : a.muted !== undefined ? (a.muted ? 'Mute track' : 'Unmute track')
      : a.solo !== undefined ? 'Solo track' : a.hidden !== undefined ? (a.hidden ? 'Hide track' : 'Show track') : 'Rename track',
    group: 'Track', journal: true,
    args: z.object({ track: clipId, name: z.string().min(1).max(40).optional(), locked: z.boolean().optional(), muted: z.boolean().optional(),
      solo: z.boolean().optional(), hidden: z.boolean().optional() }).strict(),
    run: (d, a) => edit.setTrack(d, a),
  },
  { id: 'track.move', label: 'Reorder track', group: 'Track', journal: true, args: z.object({ track: clipId, index: z.number().int().min(0).max(40) }).strict(), run: (d, a) => edit.moveTrack(d, a) },
  {
    id: 'caption.add', label: 'Add caption', group: 'Caption', shortcut: 'Ctrl+T', journal: true,
    args: z.object({ text: z.string().min(1).max(500), start: seconds.optional(), duration: seconds.default(3), style: z.enum(['subtitle', 'title', 'name']).default('subtitle'),
      track: clipId.optional(), mode: z.enum(['overwrite', 'insert']).default('overwrite') }).strict(),
    run: (d, a, x) => edit.addCaption(d, { text: a.text, style: a.style, mode: a.mode, start: a.start === undefined ? x.state.playhead : at(d, a.start),
      duration: at(d, a.duration), ...(a.track ? { track: a.track } : {}) }, x),
  },
  {
    id: 'subtitles.set', label: (a: { name?: string }) => `Subtitles: ${a.name ?? 'language'}`, group: 'Caption', journal: true,
    args: z.object({ lang: LanguageTag, name: z.string().min(1).max(40), show: z.boolean().default(true),
      lines: z.array(z.object({ start: seconds, end: seconds, text: z.string().max(500) }).strict()).max(LIMITS.clipsPerTrack) }).strict(),
    run: (d, a, x) => edit.setSubtitles(d, { lang: a.lang, name: a.name, show: a.show,
      lines: a.lines.map((l: { start: number; end: number; text: string }) => ({ start: at(d, l.start), end: at(d, l.end), text: l.text })) }, x),
  },
  {
    id: 'voice.set', label: (a: { name?: string }) => `Voice: ${a.name ?? 'language'}`, group: 'Caption', journal: true,
    args: z.object({ lang: LanguageTag, name: z.string().min(1).max(40), media: clipId, append: z.boolean().default(false), start: seconds.default(0) }).strict(),
    run: (d, a, x) => edit.setVoice(d, { ...a, start: at(d, a.start) }, x),
  },
  {
    id: 'subtitles.style', label: 'Subtitle look', group: 'Caption', journal: true,
    args: SubtitleStyle.partial().strict(),
    run: (d, a) => { d.subtitleStyle = SubtitleStyle.parse({ ...DEFAULT_SUBTITLE_STYLE, ...d.subtitleStyle, ...a }); },
  },
  {
    id: 'actor.voice', label: (a: { name?: string }) => `Voice of ${a.name ?? 'an actor'}`, group: 'Clip', journal: true,
    args: z.object({ media: clipId, name: z.string().min(1).max(40), start: seconds }).strict(),
    run: (d, a, x) => edit.placeActorVoice(d, { media: a.media, name: a.name, start: at(d, a.start) }, x),
  },
  {
    id: 'subtitles.show', label: 'Show subtitle language', group: 'Caption', journal: true,
    args: z.object({ lang: LanguageTag.nullable() }).strict(), run: (d, a) => edit.showSubtitles(d, a.lang),
  },
  {
    id: 'cues.set', label: (a) => a.media ? 'Set shot cues' : 'Set draft cues', group: 'Clip', journal: true,
    args: z.object({ media: clipId.optional(), cues: z.array(CueInput).max(30) }).strict(),
    run: (d, a) => edit.setCues(d, { cues: toCues(a.cues), ...(a.media ? { media: a.media } : {}) }),
  },
  {
    id: 'range.set', label: (a) => { const marksIn = a.in !== undefined || a.here === 'in', marksOut = a.out !== undefined || a.here === 'out'; return marksIn && marksOut ? 'Mark In and Out' : marksIn ? 'Mark In' : 'Mark Out'; }, group: 'Marker', journal: true,
    args: z.object({ in: seconds.optional(), out: seconds.optional(), here: z.enum(['in', 'out']).optional() }).strict()
      .refine((a) => a.in !== undefined || a.out !== undefined || a.here !== undefined, 'Give in, out (seconds) or here ("in" / "out" at the playhead).'),
    run: (d, a, x) => edit.setRange(d, {
      ...(a.in !== undefined ? { in: at(d, a.in) } : a.here === 'in' ? { in: x.state.playhead } : {}),
      ...(a.out !== undefined ? { out: at(d, a.out) } : a.here === 'out' ? { out: x.state.playhead } : {}),
    }),
  },
  { id: 'range.clear', label: 'Clear In and Out', group: 'Marker', journal: true, args: z.object({}).strict(),
    enabled: (s) => s.project.range ? null : 'No In / Out is marked.', run: (d) => edit.clearInOut(d) },
  {
    id: 'marker.add', label: 'Add marker', group: 'Marker', shortcut: 'M', journal: true,
    args: z.object({ at: seconds.optional(), label: z.string().max(120).default(''), color: z.enum(['red', 'orange', 'yellow', 'green', 'blue', 'violet']).default('blue') }).strict(),
    run: (d, a, x) => edit.addMarker(d, { at: a.at === undefined ? x.state.playhead : at(d, a.at), label: a.label, color: a.color }, x),
  },
  {
    id: 'marker.set', label: 'Change marker', group: 'Marker', journal: true,
    args: z.object({ marker: clipId, at: seconds.optional(), label: z.string().max(120).optional(), color: z.enum(['red', 'orange', 'yellow', 'green', 'blue', 'violet']).optional() }).strict(),
    run: (d, a) => edit.setMarker(d, { marker: a.marker, ...(a.at !== undefined ? { at: at(d, a.at) } : {}), ...(a.label !== undefined ? { label: a.label } : {}), ...(a.color ? { color: a.color } : {}) }),
  },
  { id: 'marker.remove', label: 'Remove marker', group: 'Marker', journal: true, args: z.object({ marker: clipId }).strict(), run: (d, a) => edit.removeMarker(d, a.marker) },
  // Cast and script (FILM-B1/B2). Agents add and change characters and write lines; only the owner approves a
  // line (line.approve is host-only, so MCP refuses it), and an agent's change sends a line back to draft.
  {
    id: 'cast.add', label: (a: { name?: string }) => `Add ${a.name ?? 'character'}`, group: 'Project', journal: true,
    args: CastMember.omit({ id: true }).partial({ actor: true, voices: true, linesBy: true, role: true, personality: true, arc: true }).strict(),
    enabled: (st) => (st.project.cast?.length ?? 0) >= CAST_LIMITS.cast ? `A film has at most ${CAST_LIMITS.cast} characters.` : null,
    run: (d, a, x) => {
      // Without an actor the character plays itself: it stands in the world with its own look.
      const id = x.id(), member = CastMember.parse({ actor: id, voices: {}, linesBy: { kind: 'owner' }, role: 'support', personality: '', arc: '', ...a, id });
      if (d.cast?.some((c) => c.name.toLowerCase() === member.name.toLowerCase())) throw new EditError(`There is already a character called ${member.name}.`);
      d.cast = [...(d.cast ?? []), member]; return member.id;
    },
  },
  {
    id: 'cast.set', label: (a: { name?: string }) => a.name ? `Rename to ${a.name}` : 'Character settings', group: 'Project', journal: true,
    args: CastMember.omit({ id: true, voices: true }).partial().extend({ cast: clipId, by: z.enum(['owner', 'agent']).default('owner') }).strict(),
    run: (d, a) => {
      const { cast, by, ...patch } = a, member = d.cast?.find((c) => c.id === cast);
      if (!member) throw new EditError('Character not found.');
      // Who writes a character's lines is the owner's choice: an agent cannot give itself that right.
      if (by === 'agent' && patch.linesBy && JSON.stringify(patch.linesBy) !== JSON.stringify(member.linesBy)) throw new EditError('Only the owner chooses who writes a character\'s lines.');
      if (patch.name && d.cast!.some((c) => c.id !== cast && c.name.toLowerCase() === patch.name!.toLowerCase())) throw new EditError(`There is already a character called ${patch.name}.`);
      Object.assign(member, CastMember.parse({ ...member, ...patch }));
    },
  },
  {
    id: 'cast.voice', label: (a: { lang?: string }) => `Voice ${a.lang?.toUpperCase() ?? ''}`, group: 'Project', journal: true,
    args: z.object({ cast: clipId, lang: LanguageTag, voice: CastVoice.nullable() }).strict(),
    run: (d, a) => {
      const member = d.cast?.find((c) => c.id === a.cast);
      if (!member) throw new EditError('Character not found.');
      if (a.voice) member.voices[a.lang] = a.voice; else delete member.voices[a.lang];
    },
  },
  {
    id: 'cast.remove', label: 'Remove character', group: 'Project', journal: true,
    // Removing a character with lines needs confirm: true (the UI asks first); its lines go too.
    args: z.object({ cast: clipId, confirm: z.boolean().default(false), by: z.enum(['owner', 'agent']).default('owner') }).strict(),
    enabled: (st, a) => !st.project.cast?.some((c) => c.id === a.cast) ? 'Character not found.'
      : !a.confirm && st.project.lines?.some((l) => l.cast === a.cast) ? 'This character has lines; send confirm: true to remove it and its lines.' : null,
    run: (d, a) => {
      const member = d.cast!.find((c) => c.id === a.cast)!;
      if (a.by === 'agent' && (member.linesBy.kind !== 'agent' || d.lines?.some((l) => l.cast === a.cast && (l.status === 'approved' || l.approvedOnce))))
        throw new EditError(`Only the owner can remove ${member.name}.`);
      d.cast = d.cast!.filter((c) => c.id !== a.cast); d.lines = (d.lines ?? []).filter((l) => l.cast !== a.cast);
      for (const scene of d.scenes ?? []) scene.who = scene.who.filter((w) => w.cast !== a.cast);
      for (const episode of d.episodes ?? []) episode.cast = episode.cast.filter((c) => c !== a.cast);
      for (const group of d.groups ?? []) if (group.follow === a.cast) delete group.follow;
    },
  },
  // Extras and animals: groups that move by themselves in one world.
  {
    id: 'group.add', label: (a: { name?: string }) => `Add ${a.name ?? 'group'}`, group: 'Project', journal: true,
    args: GroupFields.partial({ count: true, looks: true, act: true, radius: true, seed: true }).strict(),
    enabled: (st) => (st.project.groups?.length ?? 0) >= GROUP_LIMITS.groups ? `A film has at most ${GROUP_LIMITS.groups} groups.` : null,
    run: (d, a, x) => {
      const group = CastGroup.parse({ count: a.kind === 'people' ? 12 : 6, looks: [], act: GROUP_ACTS[a.kind as CastGroup['kind']][0].id, radius: 8, seed: ((d.groups?.length ?? 0) * 7919 + 101) % 65536, ...a, id: x.id() });
      checkGroup(d, group); d.groups = [...(d.groups ?? []), group]; return group.id;
    },
  },
  {
    id: 'group.set', label: (a: { name?: string }) => a.name ? `Rename to ${a.name}` : 'Group settings', group: 'Project', journal: true,
    args: GroupFields.partial().extend({ group: clipId, follow: clipId.nullable().optional() }).strict(),
    run: (d, a) => {
      const { group: id, follow, ...patch } = a, group = d.groups?.find((g) => g.id === id);
      if (!group) throw new EditError('Group not found.');
      const next = CastGroup.parse({ ...group, ...patch, ...(patch.kind && patch.kind !== group.kind && !patch.act ? { act: GROUP_ACTS[patch.kind as CastGroup['kind']][0].id } : {}), ...(follow ? { follow } : follow === null ? { follow: undefined } : {}) });
      if (next.follow === undefined) delete next.follow;
      checkGroup(d, next); d.groups = d.groups!.map((g) => g.id === id ? next : g);
    },
  },
  {
    id: 'group.remove', label: 'Remove group', group: 'Project', journal: true,
    args: z.object({ group: clipId }).strict(),
    enabled: (st, a) => st.project.groups?.some((g) => g.id === a.group) ? null : 'Group not found.',
    run: (d, a) => dropGroup(d, a.group),
  },
  {
    // One of the group becomes a main character: it keeps its look and gets a name; the group has one fewer.
    id: 'group.promote', label: (a: { name?: string }) => `Make ${a.name ?? 'one'} a main character`, group: 'Project', journal: true,
    args: z.object({ group: clipId, name: z.string().trim().min(1).max(60), /** Which of its looks; absent: the first. */ look: z.string().max(200).optional() }).strict(),
    enabled: (st, a) => { const group = st.project.groups?.find((g) => g.id === a.group);
      return !group ? 'Group not found.' : !group.looks.length ? 'Choose looks for this group first.' : (st.project.cast?.length ?? 0) >= CAST_LIMITS.cast ? `A film has at most ${CAST_LIMITS.cast} characters.` : null; },
    run: (d, a, x) => {
      const group = d.groups!.find((g) => g.id === a.group)!, body = a.look ?? group.looks[0]!;
      if (!group.looks.includes(body)) throw new EditError('That look is not in this group.');
      if (d.cast?.some((c) => c.name.toLowerCase() === a.name.toLowerCase())) throw new EditError(`There is already a character called ${a.name}.`);
      const id = x.id(), look = readCharacterRecipe({ ...DEFAULT_CHARACTER_RECIPE, name: a.name, body: body.replace(/^builtin:/, '') });
      d.cast = [...(d.cast ?? []), CastMember.parse({ id, name: a.name, actor: id, voices: {}, linesBy: { kind: 'owner' }, role: 'support', personality: '', arc: '', look })];
      if (group.count > 1) group.count -= 1; else dropGroup(d, group.id);
      return id;
    },
  },
  {
    id: 'line.write', label: 'Write line', group: 'Caption', journal: true,
    args: z.object({ cast: clipId, text: z.record(LanguageTag, z.string().max(500)), episode: z.number().int().min(1).max(200).default(1), scene: clipId.optional(), by: z.enum(['owner', 'agent']).default('owner') }).strict(),
    enabled: (st, a) => !st.project.cast?.some((c) => c.id === a.cast) ? 'Character not found.' : a.scene && !st.project.scenes?.some((s) => s.id === a.scene) ? 'Scene not found.'
      : (st.project.lines?.length ?? 0) >= CAST_LIMITS.lines ? `A film has at most ${CAST_LIMITS.lines} lines.` : null,
    run: (d, a, x) => {
      const member = d.cast!.find((c) => c.id === a.cast)!;
      if (a.by === 'agent' && member.linesBy.kind !== 'agent') throw new EditError(`${member.name}'s lines are written by the owner.`);
      const line = ScriptLine.parse({ id: x.id(), cast: a.cast, episode: d.scenes?.find((s) => s.id === a.scene)?.episode ?? a.episode, ...(a.scene ? { scene: a.scene } : {}), text: a.text, status: 'draft', by: a.by });
      d.lines = [...(d.lines ?? []), line]; return line.id;
    },
  },
  {
    id: 'line.set', label: 'Change line', group: 'Caption', journal: true,
    args: z.object({ line: clipId, text: z.record(LanguageTag, z.string().max(500)).optional(), episode: z.number().int().min(1).max(200).optional(), scene: clipId.nullable().optional(), by: z.enum(['owner', 'agent']).default('owner') }).strict(),
    run: (d, a) => {
      const line = d.lines?.find((l) => l.id === a.line);
      if (!line) throw new EditError('Line not found.');
      const member = d.cast?.find((c) => c.id === line.cast);
      if (a.by === 'agent' && member?.linesBy.kind !== 'agent') throw new EditError(`${member?.name ?? 'This character'}'s lines are written by the owner.`);
      if (a.text) line.text = { ...line.text, ...a.text };
      if (a.episode) { line.episode = a.episode; if (d.scenes?.find((s) => s.id === line.scene)?.episode !== a.episode) delete line.scene; }
      if (a.scene === null) delete line.scene;
      else if (a.scene) {
        const scene = d.scenes?.find((s) => s.id === a.scene);
        if (!scene) throw new EditError('Scene not found.');
        line.scene = scene.id; line.episode = scene.episode;
      }
      // An agent's change needs the owner's approval again; the owner's own edit keeps the status.
      if (a.by === 'agent') { line.status = 'draft'; line.by = 'agent'; }
    },
  },
  {
    id: 'line.approve', label: (a: { approved?: boolean }) => a.approved === false ? 'Back to draft' : 'Approve line', group: 'Caption', journal: true, hostOnly: true,
    args: z.object({ line: clipId, approved: z.boolean().default(true) }).strict(),
    run: (d, a) => { const line = d.lines?.find((l) => l.id === a.line); if (!line) throw new EditError('Line not found.'); line.status = a.approved ? 'approved' : 'draft'; if (a.approved) line.approvedOnce = true; },
  },
  {
    id: 'line.remove', label: 'Delete line', group: 'Caption', journal: true,
    args: z.object({ line: clipId, by: z.enum(['owner', 'agent']).default('owner') }).strict(),
    run: (d, a) => {
      const line = d.lines?.find((l) => l.id === a.line);
      if (!line) throw new EditError('Line not found.');
      const member = d.cast?.find((c) => c.id === line.cast);
      // Agents delete only drafts of characters they write; approved lines and the owner's characters stay.
      if (a.by === 'agent' && (line.status === 'approved' || line.approvedOnce || member?.linesBy.kind !== 'agent')) throw new EditError('Only the owner can delete this line.');
      d.lines = d.lines!.filter((l) => l.id !== a.line);
    },
  },
  {
    // An approved line becomes a draft cue of the next take: its character's actor says it in `lang`.
    id: 'line.place', label: 'Use line in the next take', group: 'Caption', journal: true,
    args: z.object({ line: clipId, lang: LanguageTag, start: seconds.default(0), seconds: z.number().finite().min(0.5).max(30).default(3) }).strict(),
    enabled: (st, a) => { const line = st.project.lines?.find((l) => l.id === a.line);
      return !line ? 'Line not found.' : line.status !== 'approved' ? 'Approve the line first.' : !line.text[a.lang]?.trim() ? `The line has no words in ${a.lang.toUpperCase()}.`
        : st.project.draft.length >= LIMITS.cues ? `A take has at most ${LIMITS.cues} cues.` : null; },
    run: (d, a, x) => {
      const line = d.lines!.find((l) => l.id === a.line)!, member = d.cast?.find((c) => c.id === line.cast);
      if (!member) throw new EditError('Character not found.');
      const cue = { id: x.id(), actor: member.actor, label: member.name, action: 'none', start: at(d, a.start), end: at(d, a.start + a.seconds), text: line.text[a.lang]!, volume: 1 };
      d.draft = [...d.draft, SceneCue.parse(cue)]; line.cue = cue.id; return cue.id;
    },
  },
  // Scenes, spots, scene sound and timed links (FILM-C1/C2/C3). Agents may make and change them all; deleting a
  // scene that holds shots needs confirm (its recordings stay in Shots).
  {
    id: 'scene.add', label: (a: { name?: string }) => `Add scene ${a.name ?? ''}`.trim(), group: 'Project', journal: true,
    args: Scene.omit({ id: true }).partial({ place: true, when: true, instructions: true, who: true, shots: true, spots: true, sound: true, episode: true }).strict(),
    enabled: (st, a) => sceneRoom(st.project, a.episode ?? 1, 1),
    run: (d, a, x) => {
      const scene = Scene.parse({ place: '', when: '', instructions: '', who: [], shots: [], spots: [], sound: DEFAULT_SCENE_SOUND, ...a, id: x.id() });
      checkSceneRefs(d, scene); d.scenes = [...(d.scenes ?? []), scene]; return scene.id;
    },
  },
  {
    id: 'scene.set', label: 'Scene settings', group: 'Project', journal: true,
    args: Scene.omit({ id: true, sound: true }).partial().extend({ scene: clipId, sound: SceneSound.partial().strict().optional() }).strict(),
    run: (d, a) => {
      const { scene: sceneId, sound, ...patch } = a, scene = d.scenes?.find((s) => s.id === sceneId);
      if (!scene) throw new EditError('Scene not found.');
      const next = Scene.parse({ ...scene, ...patch, sound: { ...scene.sound, ...sound } });
      checkSceneRefs(d, next);
      if (next.episode !== scene.episode) {
        const why = sceneRoom(d, next.episode, 1); if (why) throw new EditError(why);
        for (const line of d.lines ?? []) if (line.scene === scene.id) line.episode = next.episode;
      }
      Object.assign(scene, next);
    },
  },
  {
    id: 'scene.move', label: 'Reorder scene', group: 'Project', journal: true,
    args: z.object({ scene: clipId, index: z.number().int().min(0).max(SCENE_LIMITS.all) }).strict(),
    run: (d, a) => { const list = d.scenes ?? [], at = list.findIndex((s) => s.id === a.scene); if (at < 0) throw new EditError('Scene not found.');
      const [scene] = list.splice(at, 1); list.splice(Math.min(a.index, list.length), 0, scene!); },
  },
  {
    id: 'scene.remove', label: 'Delete scene', group: 'Project', journal: true,
    args: z.object({ scene: clipId, confirm: z.boolean().default(false) }).strict(),
    enabled: (st, a) => { const scene = st.project.scenes?.find((s) => s.id === a.scene);
      return !scene ? 'Scene not found.' : scene.shots.length && !a.confirm ? 'This scene holds shots; send confirm: true (the recordings stay in Shots).' : null; },
    run: (d, a) => { d.scenes = d.scenes!.filter((s) => s.id !== a.scene); for (const line of d.lines ?? []) if (line.scene === a.scene) delete line.scene; },
  },
  // Planned shots (board FL4): the written plan of a scene's shots, made before recording or generating.
  {
    id: 'scene.plan.add', label: (a: { name?: string }) => `Plan shot ${a.name ?? ''}`.trim(), group: 'Project', journal: true,
    args: PlannedShot.omit({ id: true }).partial({ action: true, camera: true, shot: true }).extend({ scene: clipId, index: z.number().int().min(0).max(50).optional() }).strict(),
    run: (d, a, x) => {
      const { scene: sceneId, index, ...rest } = a, scene = d.scenes?.find((s) => s.id === sceneId);
      if (!scene) throw new EditError('Scene not found.');
      const plan = scene.plan ?? [];
      if (plan.length >= 50) throw new EditError('A scene plans at most 50 shots.');
      const item = PlannedShot.parse({ action: '', ...rest, id: x.id() });
      checkPlannedShot(d, item); plan.splice(Math.min(index ?? plan.length, plan.length), 0, item); scene.plan = plan; return item.id;
    },
  },
  {
    id: 'scene.plan.set', label: 'Planned shot', group: 'Project', journal: true,
    args: PlannedShot.omit({ id: true, shot: true }).partial().extend({ scene: clipId, plan: clipId, shot: clipId.nullable().optional() }).strict(),
    run: (d, a) => {
      const { scene: sceneId, plan: planId, shot, ...patch } = a, item = plannedShot(d, sceneId, planId);
      const next = PlannedShot.parse({ ...item, ...patch, ...(shot === undefined ? {} : { shot: shot ?? undefined }) });
      checkPlannedShot(d, next); Object.assign(item, next); if (shot === null) delete item.shot;
    },
  },
  {
    id: 'scene.plan.move', label: 'Reorder planned shot', group: 'Project', journal: true,
    args: z.object({ scene: clipId, plan: clipId, index: z.number().int().min(0).max(50) }).strict(),
    run: (d, a) => { const scene = d.scenes!.find((s) => s.id === a.scene)!, list = scene.plan!, item = plannedShot(d, a.scene, a.plan);
      list.splice(list.indexOf(item), 1); list.splice(Math.min(a.index, list.length), 0, item); },
  },
  {
    id: 'scene.plan.remove', label: 'Delete planned shot', group: 'Project', journal: true,
    args: z.object({ scene: clipId, plan: clipId }).strict(),
    run: (d, a) => { const scene = d.scenes!.find((s) => s.id === a.scene), item = plannedShot(d, a.scene, a.plan);
      scene!.plan = scene!.plan!.filter((p) => p !== item); },
  },
  {
    // One recording belongs to one scene: adding it here takes it out of any other scene.
    id: 'scene.shot', label: (a: { remove?: boolean }) => a.remove ? 'Take shot out of scene' : 'Put shot in scene', group: 'Project', journal: true,
    args: z.object({ scene: clipId, media: clipId, remove: z.boolean().default(false), index: z.number().int().min(0).max(50).optional() }).strict(),
    run: (d, a) => {
      const scene = d.scenes?.find((s) => s.id === a.scene);
      if (!scene) throw new EditError('Scene not found.');
      if (!d.media.some((m) => m.id === a.media && m.kind === 'video')) throw new EditError('That recording is not in this film.');
      for (const other of d.scenes!) other.shots = other.shots.filter((m) => m !== a.media);
      if (!a.remove) { if (scene.shots.length >= 50) throw new EditError('A scene holds at most 50 shots.'); scene.shots.splice(a.index ?? scene.shots.length, 0, a.media); }
    },
  },
  {
    id: 'link.add', label: (a: { kind?: string }) => `Add ${a.kind ?? 'link'}`, group: 'Project', journal: true,
    args: ShotLink.omit({ id: true }).partial({ look: true }).strict(),
    enabled: (st) => (st.project.links?.length ?? 0) >= SCENE_LIMITS.links ? `A film has at most ${SCENE_LIMITS.links} links.` : null,
    run: (d, a, x) => { const link = ShotLink.parse({ look: 'cut', ...a, id: x.id() }); checkLink(d, link); d.links = [...(d.links ?? []), link]; return link.id; },
  },
  {
    id: 'link.set', label: 'Change link', group: 'Project', journal: true,
    args: ShotLink.omit({ id: true }).partial().extend({ link: clipId, returnAt: z.number().finite().min(0).max(180).nullable().optional() }).strict(),
    run: (d, a) => {
      const { link: linkId, returnAt, ...patch } = a, link = d.links?.find((l) => l.id === linkId);
      if (!link) throw new EditError('Link not found.');
      const next = ShotLink.parse({ ...link, ...patch, ...(returnAt === null ? { returnAt: undefined } : returnAt !== undefined ? { returnAt } : {}) });
      if (returnAt === null) delete (next as { returnAt?: number }).returnAt;
      checkLink(d, next); Object.assign(link, next); if (returnAt === null) delete link.returnAt;
    },
  },
  {
    id: 'link.remove', label: 'Delete link', group: 'Project', journal: true,
    args: z.object({ link: clipId }).strict(),
    run: (d, a) => { if (!d.links?.some((l) => l.id === a.link)) throw new EditError('Link not found.'); d.links = d.links.filter((l) => l.id !== a.link); },
  },
  // AI suggests / by hand (FILM-D1). The owner asks; an agent answers with steps; only the owner keeps (the keep
  // runs the steps and suggestion.mark in one batch) or drops it. Suggestions may only edit their own shot.
  {
    id: 'suggestion.ask', label: 'Ask for a suggestion', group: 'Clip', journal: true,
    args: z.object({ kind: SuggestionKind, clip: clipId, prompt: z.string().min(1).max(300) }).strict(),
    enabled: (st, a) => !st.project.tracks.some((t) => t.kind === 'picture' && t.clips.some((c) => c.id === a.clip && c.type === 'media')) ? 'Choose a shot on the picture track.'
      : (st.project.requests?.length ?? 0) >= REVIEW_LIMITS.requests ? 'Too many open requests; answer or delete some first.' : null,
    run: (d, a, x) => { const request = { id: x.id(), ...a, status: 'open' as const }; d.requests = [...(d.requests ?? []), request]; return request.id; },
  },
  {
    id: 'suggestion.add', label: (a: { label?: string }) => `Suggestion: ${a.label ?? ''}`, group: 'Clip', journal: true,
    args: Suggestion.omit({ id: true, status: true }).strict(),
    enabled: (st, a) => {
      if (!st.project.tracks.some((t) => t.clips.some((c) => c.id === a.clip && c.type === 'media'))) return 'Clip not found.';
      if (a.request && !st.project.requests?.some((r) => r.id === a.request)) return 'Request not found.';
      const bad = a.steps.find((step: { id: string; args: Record<string, unknown> }) => !SUGGESTION_STEPS.has(step.id) || (step.args as { clip?: unknown }).clip !== a.clip);
      if (bad) return `A suggestion may only use ${[...SUGGESTION_STEPS].join(', ')} on its own shot (${bad.id}).`;
      return (st.project.suggestions?.length ?? 0) >= REVIEW_LIMITS.suggestions ? 'Too many suggestions; keep or drop some first.' : null;
    },
    run: (d, a, x) => {
      const suggestion = Suggestion.parse({ ...a, id: x.id(), status: 'pending' });
      d.suggestions = [...(d.suggestions ?? []), suggestion];
      const request = d.requests?.find((r) => r.id === a.request); if (request) request.status = 'answered';
      return suggestion.id;
    },
  },
  {
    id: 'suggestion.mark', label: (a: { status?: string }) => a.status === 'kept' ? 'Keep suggestion' : 'Drop suggestion', group: 'Clip', journal: true, hostOnly: true,
    args: z.object({ suggestion: clipId, status: z.enum(['kept', 'dropped']) }).strict(),
    run: (d, a) => { const s = d.suggestions?.find((x) => x.id === a.suggestion); if (!s) throw new EditError('Suggestion not found.');
      if (s.status !== 'pending') throw new EditError('This suggestion was already decided.'); s.status = a.status; },
  },
  {
    id: 'suggestion.forget', label: 'Delete request', group: 'Clip', journal: true,
    args: z.object({ request: clipId }).strict(),
    run: (d, a) => { if (!d.requests?.some((r) => r.id === a.request)) throw new EditError('Request not found.'); d.requests = d.requests.filter((r) => r.id !== a.request); },
  },
  // A person's voice takes (FILM-D3). Recording carries audio, so adding, keeping and deleting is the Studio's
  // (host-only); agents read the takes with project.inspect.
  {
    id: 'take.add', label: 'Voice take', group: 'Caption', journal: true, hostOnly: true,
    args: VoiceTake.omit({ id: true, kept: true }).strict(),
    enabled: (st, a) => !st.project.lines?.some((l) => l.id === a.line) ? 'Line not found.' : (st.project.takes?.length ?? 0) >= REVIEW_LIMITS.takes ? 'Too many takes; delete some first.' : null,
    run: (d, a, x) => { const take = VoiceTake.parse({ ...a, id: x.id(), kept: false }); d.takes = [...(d.takes ?? []), take]; return take.id; },
  },
  {
    id: 'take.keep', label: 'Keep take', group: 'Caption', journal: true, hostOnly: true,
    args: z.object({ take: clipId }).strict(),
    run: (d, a) => {
      const take = d.takes?.find((t) => t.id === a.take); if (!take) throw new EditError('Take not found.');
      for (const t of d.takes!) if (t.line === take.line && t.lang === take.lang) t.kept = t.id === take.id;
      // The kept take becomes the voice of the line's cue in the next take, when the line is placed.
      const line = d.lines?.find((l) => l.id === take.line), cue = line?.cue ? d.draft.find((c) => c.id === line.cue) : undefined;
      if (cue) cue.audio = take.asset;
    },
  },
  {
    id: 'take.remove', label: 'Delete take', group: 'Caption', journal: true, hostOnly: true,
    args: z.object({ take: clipId }).strict(),
    run: (d, a) => { const take = d.takes?.find((t) => t.id === a.take); if (!take) throw new EditError('Take not found.');
      d.takes = d.takes!.filter((t) => t.id !== a.take);
      for (const cue of d.draft) if (cue.audio === take.asset) delete cue.audio; },
  },
  // Episodes of a series (FILM-E1) and chapters of a long film. Scenes carry the number of their part
  // (scene.episode = place in this list, from 1). Each part has its own timeline; episode.open puts one on the table.
  {
    id: 'episode.add', label: (a: { title?: string }) => `Add episode ${a.title ?? ''}`.trim(), group: 'Project', journal: true,
    args: Episode.omit({ id: true, timeline: true }).partial({ outline: true, cast: true }).strict(),
    enabled: (st) => (st.project.episodes?.length ?? 0) >= WORK_LIMITS.episodes ? `A work has at most ${WORK_LIMITS.episodes} episodes or chapters.` : null,
    run: (d, a, x) => { const ep = Episode.parse({ outline: '', cast: [], ...a, id: x.id() }); checkCast(d, ep.cast);
      insertPart(d, ep, seasonEnd(d, ep.season ?? 1)); if (d.episodes!.length === 1) d.open = ep.id; return ep.id; },
  },
  {
    id: 'episode.set', label: 'Episode settings', group: 'Project', journal: true,
    args: Episode.omit({ id: true, timeline: true }).partial().extend({ episode: clipId }).strict(),
    run: (d, a) => { const { episode, ...patch } = a, ep = d.episodes?.find((e) => e.id === episode); if (!ep) throw new EditError('Episode not found.');
      const { timeline, ...plain } = ep, next = Episode.parse({ ...plain, ...patch }); checkCast(d, next.cast);
      const moved = (next.season ?? 1) !== (ep.season ?? 1);
      if (moved) movePart(d, ep.id, seasonEnd({ ...d, episodes: d.episodes!.filter((e) => e !== ep) }, next.season ?? 1));
      Object.assign(ep, next, timeline ? { timeline } : {}); },
  },
  {
    id: 'episode.open', label: 'Open episode', group: 'Project', journal: true, quiet: true,
    args: z.object({ episode: clipId }).strict(),
    enabled: (st, a) => st.project.episodes?.some((e) => e.id === a.episode) ? null : 'Episode not found.',
    run: (d, a) => openPartOf(d, a.episode),
  },
  {
    id: 'episode.move', label: 'Reorder episode', group: 'Project', journal: true,
    // `index` is the place among the episodes of the season it goes to, from 0.
    args: z.object({ episode: clipId, index: z.number().int().min(0).max(WORK_LIMITS.episodes), season: Episode.shape.season }).strict(),
    enabled: (st, a) => st.project.episodes?.some((e) => e.id === a.episode) ? null : 'Episode not found.',
    run: (d, a) => {
      const ep = d.episodes!.find((e) => e.id === a.episode)!, season = a.season ?? ep.season ?? 1;
      const rest = d.episodes!.filter((e) => e !== ep), last = seasonEnd({ ...d, episodes: rest }, season), own = rest.filter((e) => (e.season ?? 1) === season).length;
      movePart(d, ep.id, last - own + Math.min(a.index, own));
      if (season !== (ep.season ?? 1)) ep.season = season;
    },
  },
  {
    // The length of a film (made in chapters when it is long), or the seasons, episodes and minutes of a series.
    id: 'work.plan', label: 'Length and episodes', group: 'Project', journal: true,
    args: z.object({ seconds: z.number().int().min(10).max(WORK_LIMITS.filmSeconds).optional(), seasons: z.number().int().min(1).max(WORK_LIMITS.seasons).optional(),
      episodes: z.number().int().min(1).max(WORK_LIMITS.seasonEpisodes).optional() }).strict(),
    enabled: (st, a) => !isSeries(st.project) ? (a.seasons || a.episodes ? 'Only a series has seasons and episodes.' : null)
      : (a.seconds ?? 0) > WORK_LIMITS.partSeconds ? `An episode can last ${WORK_LIMITS.partSeconds / 60} minutes at most.` : null,
    run: (d, a, x) => planWork(d, a, x.id),
  },
  {
    id: 'episode.remove', label: 'Delete episode', group: 'Project', journal: true,
    args: z.object({ episode: clipId, confirm: z.boolean().default(false) }).strict(),
    enabled: (st, a) => { const at = st.project.episodes?.findIndex((e) => e.id === a.episode) ?? -1;
      return at < 0 ? 'Episode not found.' : !a.confirm && st.project.scenes?.some((s) => s.episode === at + 1) ? 'This episode has scenes; send confirm: true (its scenes move to episode 1).'
        : !a.confirm && timelineLength(timelineOf(st.project, st.project.episodes![at]!)) && st.project.episodes!.length > 1 ? 'This episode has a timeline; send confirm: true (its recordings stay in Shots).' : null; },
    run: (d, a) => dropPart(d, a.episode),
  },
  // AI director (FILM-E3). The owner starts a run in the Studio or an agent starts it through MCP; an agent claims
  // it and reports its steps. Approving a waiting step is the owner's (host-only); pause and stop are for both.
  {
    id: 'director.start', label: 'Start AI director', group: 'Project', journal: true,
    args: DirectorRun.pick({ idea: true, kind: true, seasons: true, episodes: true, minutes: true, autonomy: true, category: true, world: true, look: true, skill: true }).strict(),
    enabled: (st) => st.project.director && ['running', 'waiting_for_agent', 'paused'].includes(st.project.director.status) ? 'A director run is already going; stop it first.' : null,
    run: (d, a, x) => { d.director = DirectorRun.parse({ ...a, id: x.id(), status: 'waiting_for_agent', steps: [], started: Date.now() }); return d.director.id; },
  },
  {
    id: 'director.claim', label: (a: { agent?: string }) => `${a.agent ?? 'An agent'} directs`, group: 'Project', journal: true,
    args: z.object({ agent: z.string().min(1).max(80) }).strict(),
    enabled: (st) => st.project.director?.status === 'waiting_for_agent' ? null : 'No director run is waiting for an agent.',
    run: (d, a) => { d.director!.by = a.agent; d.director!.status = 'running'; },
  },
  {
    id: 'director.step', label: (a: { label?: string }) => `Director: ${a.label ?? 'step'}`, group: 'Project', journal: true,
    args: z.object({ label: z.string().min(1).max(120), op: z.string().max(60), state: z.enum(['running', 'done', 'failed']), note: z.string().max(500).optional(), step: clipId.optional() }).strict(),
    enabled: (st) => st.project.director?.status === 'running' ? null : st.project.director?.status === 'paused' ? 'The director is paused by the owner.' : 'No director run is going.',
    run: (d, a, x) => {
      const run = d.director!, last = run.steps.length >= 99;
      const existing = a.step ? run.steps.find((s) => s.id === a.step) : undefined;
      // A step that waits for the owner or that the owner approved is the owner's; report a new step instead.
      if (existing && (existing.state === 'waiting' || existing.approved)) throw new EditError('That step waits for or has the owner\'s approval; report a new step.');
      // Autonomy: 'each' waits after every finished step; 'end' waits only when the agent says it is the last one (op 'finish').
      // 'before_filming' waits when the scenes are written (op 'prepared') and at the end.
      const wait = a.state === 'done' && (run.autonomy === 'each' || (run.autonomy !== 'auto' && a.op === 'finish') || (run.autonomy === 'before_filming' && a.op === 'prepared'));
      const state = wait ? 'waiting' as const : a.state;
      if (existing) Object.assign(existing, DirectorStep.parse({ ...existing, label: a.label, op: a.op, state, ...(a.note ? { note: a.note } : {}) }));
      else { if (last) throw new EditError('A director run has at most 100 steps.'); run.steps.push(DirectorStep.parse({ id: x.id(), label: a.label, op: a.op, state, ...(a.note ? { note: a.note } : {}) })); }
      if (wait) run.status = 'paused';
      if (a.op === 'finish' && !wait && a.state === 'done') run.status = 'done';
      return existing?.id ?? run.steps.at(-1)!.id;
    },
  },
  {
    id: 'director.approve', label: 'Approve director step', group: 'Project', journal: true, hostOnly: true,
    args: z.object({ step: clipId }).strict(),
    run: (d, a) => { const run = d.director, step = run?.steps.find((s) => s.id === a.step); if (!run || !step || step.state !== 'waiting') throw new EditError('That step is not waiting for you.');
      step.state = 'done'; step.approved = true; run.status = step.op === 'finish' ? 'done' : 'running'; },
  },
  {
    id: 'director.pause', label: (a: { resume?: boolean }) => a.resume ? 'Resume AI director' : 'Pause AI director', group: 'Project', journal: true,
    args: z.object({ resume: z.boolean().default(false) }).strict(),
    run: (d, a) => { const run = d.director; if (!run || run.status === 'stopped' || run.status === 'done') throw new EditError('No director run is going.');
      if (a.resume && run.steps.some((s) => s.state === 'waiting')) throw new EditError('A step waits for the owner\'s approval.');
      run.status = a.resume ? (run.by ? 'running' : 'waiting_for_agent') : 'paused'; },
  },
  {
    id: 'director.stop', label: 'Stop AI director', group: 'Project', journal: true,
    args: z.object({}).strict(),
    run: (d) => { if (!d.director || d.director.status === 'stopped' || d.director.status === 'done') throw new EditError('No director run is going.'); d.director.status = 'stopped'; },
  },
  {
    // Film settings window (FILM-A2): any part; caption, titles and director merge field by field.
    id: 'project.settings', label: 'Film settings', group: 'Project', journal: true,
    args: FilmSettings.partial().extend({
      caption: FilmSettings.shape.caption.partial().strict().optional(),
      titles: FilmSettings.shape.titles.partial().strict().optional(),
      director: FilmSettings.shape.director.partial().strict().optional(),
    }).strict(),
    run: (d, a) => {
      const old = filmSettings(d);
      d.settings = FilmSettings.parse({ ...old, ...a, caption: { ...old.caption, ...a.caption }, titles: { ...old.titles, ...a.titles }, director: { ...old.director, ...a.director } });
    },
  },
  {
    id: 'project.size', label: 'Film size', group: 'Project', journal: true,
    args: FilmProject.shape.size,
    run: (d, a) => { d.size = { width: a.width, height: a.height }; },
  },
  {
    id: 'project.sizes', label: 'Video sizes', group: 'Project', journal: true,
    args: z.object({ main: VideoShape, more: z.array(VideoShape).max(4).default([]), quality: VideoQuality.optional() }).strict(),
    run: (d, a) => {
      const old = filmSettings(d), kept = old.moreSizes ?? [], more = [...new Set(a.more)].filter((s) => s !== a.main);
      // Framing is chosen against the main picture, so another main shape starts it again.
      const same = shapeOf(d.size) === a.main;
      if (!same) { d.tracks = fillFrame(d); everyOtherPart(d, () => true, (view) => { view.tracks = fillFrame(view); }); }
      d.size = videoSize(a.main, a.quality ?? qualityOf(d.size));
      d.settings = FilmSettings.parse({ ...old, moreSizes: more.map((shape) => (same ? kept.find((s) => s.shape === shape) : undefined) ?? { shape }) });
    },
  },
  {
    id: 'size.framing', label: 'Frame a size', group: 'Project', journal: true,
    args: z.object({ size: VideoShape, clip: clipId.optional(), zoom: Framing.shape.zoom.optional(), x: Framing.shape.x.optional(), y: Framing.shape.y.optional(), reset: z.boolean().default(false) }).strict(),
    enabled: (st, a) => a.clip && !st.project.tracks.some((t) => t.kind === 'picture' && t.clips.some((c) => c.id === a.clip)) ? 'Picture clip not found.' : null,
    run: (d, a) => {
      const settings = filmSettings(d), size = settings.moreSizes?.find((s) => s.shape === a.size);
      if (!size) throw new EditError('Add this size with project.sizes first; the main size is not framed.');
      const { framing, shots, ...rest } = size, now = framingOf(d, a.size, a.clip);
      const next = { zoom: a.zoom ?? now.zoom, x: a.x ?? now.x, y: a.y ?? now.y };
      const others = Object.fromEntries(Object.entries(shots ?? {}).filter(([id]) => id !== a.clip && timelines(d).some((l) => l.tracks.some((t) => t.clips.some((c) => c.id === id)))));
      const own = a.clip && !a.reset ? { ...others, [a.clip]: next } : others;
      const whole = a.clip ? framing : a.reset ? undefined : next;
      d.settings = FilmSettings.parse({ ...settings, moreSizes: settings.moreSizes!.map((s) => s === size
        ? { ...rest, ...(whole ? { framing: whole } : {}), ...(Object.keys(own).length ? { shots: own } : {}) } : s) });
    },
  },
  {
    id: 'stories.set', label: 'Stories', group: 'Project', journal: true,
    args: z.object({ seconds: StoryPartSeconds.nullable() }).strict(),
    run: (d, a) => { const { stories: _old, ...rest } = filmSettings(d); d.settings = FilmSettings.parse(a.seconds ? { ...rest, stories: { seconds: a.seconds, cuts: [] } } : rest); },
  },
  {
    id: 'stories.cut', label: 'Move a story cut', group: 'Project', journal: true,
    // `at` null gives the cut back to the program.
    args: z.object({ part: z.number().int().min(1).max(200), at: seconds.nullable() }).strict(),
    run: (d, a) => {
      const settings = filmSettings(d), parts = storyParts(d), part = parts[a.part - 1];
      if (!settings.stories || !part) throw new EditError('This story part does not exist.');
      if (a.part === parts.length) throw new EditError('The last part ends with the film.');
      const cut = a.at === null ? null : at(d, a.at), limit = fromSeconds(settings.stories.seconds);
      if (cut !== null && (cut < part.start + MIN_STORY_PART || cut > part.start + limit || cut >= filmLength(d))) throw new EditError(`Part ${a.part} can last 1 to ${settings.stories.seconds} seconds.`);
      // The cuts before this part stay; the old one of this part goes, and so do those the new part would hold.
      const cuts = settings.stories.cuts.filter((c) => c <= part.start || c > Math.max(part.end, cut ?? 0));
      d.settings = FilmSettings.parse({ ...settings, stories: { ...settings.stories, cuts: [...cuts, ...(cut === null ? [] : [cut])].sort((x, y) => x - y) } });
    },
  },
  {
    id: 'media.add', label: (a: { media?: { kind?: string } }) => a.media?.kind === 'audio' ? 'Import sound' : 'Record shot', group: 'Project', journal: true, hostOnly: true,
    args: z.object({ media: Media, place: z.enum(['append', 'none']).default('append') }).strict(),
    run: (d, a, x) => { edit.addMedia(d, a.media); return a.place === 'append' ? edit.append(d, a.media.id, x) : undefined; },
  },
  {
    id: 'media.replace', label: 'Re-record shot', group: 'Project', journal: true, hostOnly: true,
    args: z.object({ media: clipId, asset: clipId, duration: z.number().int().min(0), camera: Media.shape.camera, cues: Media.shape.cues, hasSound: z.boolean().optional() }).strict(),
    run: (d, a) => {
      const media = d.media.find((m) => m.id === a.media), before = media && takeOf(media), numbers = [media?.take ?? 1, ...(media?.takes ?? []).map((t) => t.take)];
      swapTake(d, a.media, { asset: a.asset, duration: a.duration, camera: a.camera, cues: a.cues, hasSound: a.hasSound ?? false });
      // The picture that was here stays as an earlier take, the newest nine of them.
      if (media && before && before.asset !== a.asset) { media.takes = [...(media.takes ?? []), before].sort((x, y) => x.take - y.take).slice(-9); media.take = Math.max(...numbers) + 1; }
    },
  },
  {
    id: 'shot.take', label: 'Use this take', group: 'Project', journal: true,
    args: z.object({ media: clipId, take: z.number().int().min(1).max(999) }).strict(),
    run: (d, a) => {
      const media = d.media.find((m) => m.id === a.media), next = media?.takes?.find((t) => t.take === a.take);
      if (!media || !next) throw new EditError('Take not found.');
      const before = takeOf(media), { take, ...recording } = next;
      swapTake(d, media.id, { ...recording, hasSound: recording.hasSound ?? false });
      media.takes = [...media.takes!.filter((t) => t !== next), before].sort((x, y) => x.take - y.take); media.take = take;
    },
  },
  {
    // Takes hold recordings, so only the person deletes one.
    id: 'shot.take.remove', label: 'Delete take', group: 'Project', journal: true, hostOnly: true,
    args: z.object({ media: clipId, take: z.number().int().min(1).max(999) }).strict(),
    run: (d, a) => { const media = d.media.find((m) => m.id === a.media);
      if (!media?.takes?.some((t) => t.take === a.take)) throw new EditError('Take not found.');
      media.takes = media.takes.filter((t) => t.take !== a.take); if (!media.takes.length) delete media.takes; },
  },
  { id: 'select.set', label: 'Select', group: 'View', journal: false, args: z.object({ clips: ids }).strict(), run: () => undefined },
  { id: 'playhead.set', label: 'Move playhead', group: 'View', journal: false, args: z.object({ at: seconds }).strict(), run: () => undefined },
  { id: 'playhead.step', label: 'Step frames', group: 'View', shortcut: 'Left/Right', journal: false, args: z.object({ frames: z.number().int().min(-3600).max(3600) }).strict(), run: () => undefined },
  {
    id: 'media.remove', label: 'Remove recording', group: 'Project', journal: true,
    args: z.object({ media: clipId }).strict(),
    run: (d, a) => {
      edit.removeMedia(d, a.media);
      // The recording leaves its scene and its links too (FILM-C1/C2).
      for (const scene of d.scenes ?? []) scene.shots = scene.shots.filter((m) => m !== a.media);
      for (const scene of d.scenes ?? []) for (const item of scene.plan ?? []) if (item.shot === a.media) delete item.shot;
      if (d.links) d.links = d.links.filter((l) => l.from.media !== a.media && l.to.media !== a.media);
    },
  },
  {
    id: 'media.set', label: 'Rename recording', group: 'Project', journal: true,
    args: z.object({ media: clipId, name: z.string().min(1).max(120) }).strict(),
    enabled: (s, a) => s.project.media.some((m) => m.id === a.media) ? null : 'Recording not found.',
    run: (d, a) => { d.media.find((m) => m.id === a.media)!.name = a.name; },
  },
  // Screen films (boards FL7b, FL7c): zoom from clicks, the pointer, the device frame and scenes from the steps file.
  {
    id: 'screen.zoom.auto', label: 'Make zooms from clicks', group: 'Project', journal: true,
    args: z.object({ media: clipId.optional(), depth: z.number().finite().min(1.1).max(3).default(1.5) }).strict(),
    enabled: (st, a) => screenClips(st.project, a.media).length ? null : 'Put a screen recording on the timeline first.',
    run: (d, a, x) => {
      const screen = editScreen(d), length = toSeconds(filmLength(d));
      const made = planZooms(filmClicks(screenClips(d, a.media)), length, a.depth);
      const kept = screen.zooms.filter((zm) => !zm.auto);
      const fresh = made.map((m) => ScreenZoom.parse({ id: x.id(), start: at(d, m.start), end: at(d, m.end), depth: m.depth, x: m.x, y: m.y, auto: true }))
        .filter((zm) => zm.end > zm.start && !kept.some((k) => k.start < zm.end && zm.start < k.end));
      screen.zooms = [...kept, ...fresh].sort((p, q) => p.start - q.start).slice(0, SCREEN_LIMITS.zooms);
      return { zooms: fresh.length, kept: kept.length };
    },
  },
  {
    id: 'screen.zoom.add', label: 'Add zoom', group: 'Project', journal: true,
    args: z.object({ start: seconds, end: seconds, depth: z.number().finite().min(1.1).max(3).default(1.5), x: unit.default(0.5), y: unit.default(0.5) }).strict(),
    enabled: (st) => (st.project.screen?.zooms.length ?? 0) >= SCREEN_LIMITS.zooms ? `A film has at most ${SCREEN_LIMITS.zooms} zooms.` : null,
    run: (d, a, x) => {
      const screen = editScreen(d), zoom = ScreenZoom.parse({ id: x.id(), start: at(d, a.start), end: at(d, a.end), depth: a.depth, x: a.x, y: a.y, auto: false });
      checkZoom(d, zoom); screen.zooms = [...screen.zooms, zoom].sort((p, q) => p.start - q.start); return zoom.id;
    },
  },
  {
    id: 'screen.zoom.set', label: 'Change zoom', group: 'Project', journal: true,
    args: z.object({ zoom: clipId, start: seconds.optional(), end: seconds.optional(), depth: z.number().finite().min(1.1).max(3).optional(), x: unit.optional(), y: unit.optional() }).strict(),
    run: (d, a) => {
      const zoom = d.screen?.zooms.find((zm) => zm.id === a.zoom); if (!zoom) throw new EditError('Zoom not found.');
      const next = ScreenZoom.parse({ ...zoom, ...(a.start === undefined ? {} : { start: at(d, a.start) }), ...(a.end === undefined ? {} : { end: at(d, a.end) }),
        ...(a.depth === undefined ? {} : { depth: a.depth }), ...(a.x === undefined ? {} : { x: a.x }), ...(a.y === undefined ? {} : { y: a.y }), auto: false });
      checkZoom({ ...d, screen: { ...d.screen!, zooms: d.screen!.zooms.filter((zm) => zm !== zoom) } }, next);
      Object.assign(zoom, next); d.screen!.zooms.sort((p, q) => p.start - q.start);
    },
  },
  {
    id: 'screen.zoom.remove', label: 'Remove zoom', group: 'Project', journal: true,
    args: z.object({ zoom: clipId }).strict(),
    run: (d, a) => { if (!d.screen?.zooms.some((zm) => zm.id === a.zoom)) throw new EditError('Zoom not found.'); d.screen.zooms = d.screen.zooms.filter((zm) => zm.id !== a.zoom); },
  },
  {
    id: 'screen.pointer.set', label: 'Pointer look', group: 'Project', journal: true,
    args: ScreenPointer.partial().strict(),
    run: (d, a) => { const screen = editScreen(d); screen.pointer = ScreenPointer.parse({ ...screen.pointer, ...a }); },
  },
  {
    id: 'screen.frame.set', label: 'Device frame', group: 'Project', journal: true,
    args: z.object({ frame: ScreenFrame }).strict(),
    run: (d, a) => { editScreen(d).frame = a.frame; },
  },
  {
    // FL7c: the steps file cuts a recording into scenes at page changes, one planned shot per step, and writes a
    // first caption per step in the main language where the recording shows on the timeline.
    id: 'screen.steps.apply', label: 'Make scenes from steps', group: 'Project', journal: true,
    args: z.object({ media: clipId, captions: z.boolean().default(true), lang: LanguageTag.default('en'), episode: z.number().int().min(1).max(200).default(1) }).strict(),
    enabled: (st, a) => { const m = st.project.media.find((x) => x.id === a.media);
      return !m ? 'Recording not found.' : !m.screen ? 'This recording has no steps file; add it with the recording.' : null; },
    run: (d, a, x) => {
      const media = d.media.find((m) => m.id === a.media)!, total = toSeconds(media.duration);
      const parts = stepsToScenes(media.screen!, total);
      const full = sceneRoom(d, a.episode, parts.length); if (full) throw new EditError(full);
      for (const other of d.scenes ?? []) other.shots = other.shots.filter((m) => m !== media.id);
      const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
      const made = parts.map((part, index) => Scene.parse({
        id: x.id(), name: part.name || `Part ${index + 1}`, place: media.name.slice(0, 120), when: `${mmss(part.from)}–${mmss(part.to)}`,
        instructions: '', who: [], shots: index === 0 ? [media.id] : [], spots: [], sound: DEFAULT_SCENE_SOUND, episode: a.episode,
        plan: part.shots.slice(0, 50).map((shot) => PlannedShot.parse({ id: x.id(), name: shot.name, action: shot.action, seconds: Math.min(180, Math.max(0.5, shot.seconds)),
          camera: `${mmss(shot.from)}–${mmss(shot.to)} of ${media.name}`.slice(0, 120), shot: media.id })),
      }));
      d.scenes = [...(d.scenes ?? []), ...made];
      let lines = 0;
      if (a.captions) {
        const clips = screenClips(d, media.id);
        const out: Array<{ start: Tick; end: Tick; text: string }> = [];
        for (const clip of clips) for (const shot of parts.flatMap((p) => p.shots)) {
          if (!shot.caption) continue;
          const from = Math.max(shot.from, toSeconds(clip.in)), to = Math.min(shot.to, toSeconds(clip.in + clip.duration));
          if (to - from < 0.3) continue;
          out.push({ start: at(d, toSeconds(clip.start) + from - toSeconds(clip.in)), end: at(d, toSeconds(clip.start) + to - toSeconds(clip.in)), text: shot.caption });
        }
        if (out.length) {
          const track = d.tracks.find((t) => t.kind === 'caption' && t.lang === a.lang);
          const old = track ? track.clips.flatMap((c) => c.type === 'caption' ? [{ start: c.start, end: c.start + c.duration, text: c.text }] : []) : [];
          const keep = old.filter((o) => !out.some((n) => n.start < o.end && o.start < n.end));
          edit.setSubtitles(d, { lang: a.lang, name: a.lang.toUpperCase(), show: true, lines: [...keep, ...out] }, x);
          lines = out.length;
        }
      }
      return { scenes: made.map((s) => s.id), captions: lines };
    },
  },
  {
    id: 'lesson.new', label: 'New lesson', group: 'Project', journal: true,
    args: z.object({ ...lessonFields, goals: lessonFields.goals.default([]), minutes: lessonFields.minutes.default(5), licence: LessonLicence.default('cc-by'),
      author: lessonFields.author.default(''), parts: z.array(z.enum(LESSON_PART_KINDS)).min(1).max(LESSON_LIMITS.parts).optional(), lang: LessonLang }).strict(),
    enabled: (st) => st.project.lesson ? 'This film already has a lesson; change it with lesson.set.' : null,
    run: (d, a, x) => {
      const kinds = a.parts ?? LOOK_PARTS[filmSettings(d).look ?? ''] ?? DEFAULT_LESSON_PARTS;
      const full = sceneRoom(d, 1, kinds.length); if (full) throw new EditError(full);
      const parts: LessonPart[] = [];
      for (const kind of kinds) parts.push({ ...newPart(kind, a.lang, parts, x.id()), scene: x.id() });
      const { lang: _lang, parts: _parts, subjectName: name, ...rest } = a;
      d.lesson = Lesson.parse({ ...rest, subjectName: name?.trim() || subjectName(a.subject, a.lang), parts });
      d.scenes = [...(d.scenes ?? []), ...parts.map((p) => partScene(p, p.scene!))];
      return { parts: parts.map((p) => p.id), scenes: parts.map((p) => p.scene) };
    },
  },
  {
    id: 'lesson.set', label: 'Lesson details', group: 'Project', journal: true,
    args: z.object(lessonFields).partial().strict(),
    enabled: (st) => st.project.lesson ? null : 'This film has no lesson yet.',
    run: (d, a) => {
      const lesson = lessonOf(d), next = { ...lesson, ...a };
      if (a.subject && !a.subjectName) next.subjectName = a.subject === 'other' ? lesson.subjectName : subjectName(a.subject);
      d.lesson = Lesson.parse(next);
    },
  },
  {
    id: 'lesson.part.add', label: (a: { kind?: string }) => `Add ${a.kind ?? 'part'}`, group: 'Project', journal: true,
    args: z.object({ kind: z.enum(LESSON_PART_KINDS), title: z.string().max(60).optional(), text: z.string().max(1000).default(''), index: z.number().int().min(0).max(LESSON_LIMITS.parts).optional(), lang: LessonLang }).strict(),
    enabled: (st) => !st.project.lesson ? 'This film has no lesson yet.' : st.project.lesson.parts.length >= LESSON_LIMITS.parts ? `A lesson has at most ${LESSON_LIMITS.parts} parts.` : null,
    run: (d, a, x) => {
      const lesson = lessonOf(d);
      const full = sceneRoom(d, 1, 1); if (full) throw new EditError(full);
      const part = { ...newPart(a.kind, a.lang, lesson.parts, x.id(), a.title, a.text), scene: x.id() };
      lesson.parts.splice(Math.min(a.index ?? lesson.parts.length, lesson.parts.length), 0, part);
      d.scenes = [...(d.scenes ?? []), partScene(part, part.scene)];
      orderPartScenes(d);
      return { part: part.id, scene: part.scene };
    },
  },
  {
    id: 'lesson.part.set', label: 'Lesson part', group: 'Project', journal: true,
    args: z.object({ part: clipId, title: z.string().min(1).max(60).optional(), text: z.string().max(1000).optional(), quiz: LessonQuiz.partial().optional(),
      terms: z.array(z.string().trim().min(1).max(60)).max(LESSON_LIMITS.terms).optional(),
      sources: z.array(z.string().trim().min(1).max(300)).max(LESSON_LIMITS.sources).optional(),
      /** The change answers the teacher's "Revise with AI" request: it is closed. */
      answered: z.boolean().optional() }).strict(),
    run: (d, a) => {
      const part = lessonPart(d, a.part);
      if (a.quiz && part.kind !== 'quiz') throw new EditError('Only a quiz part has a question and an answer.');
      if (a.answered && !part.ask) throw new EditError('This part has no open request.');
      const { part: _id, answered, ...changes } = a;
      const next = LessonPart.parse({ ...part, ...Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined)),
        ...(a.quiz ? { quiz: { ...part.quiz!, ...a.quiz } } : {}), checked: false });
      if (answered) delete next.ask;
      for (const key of Object.keys(part) as Array<keyof LessonPart>) if (!(key in next)) delete part[key];
      Object.assign(part, next); syncPartScene(d, part);
    },
  },
  {
    // The teacher asks the AI to rework a part ("Revise with AI", EL3); an empty request takes it back.
    id: 'lesson.part.ask', label: (a: { prompt?: string }) => a.prompt ? 'Ask AI to revise' : 'Take back the request', group: 'Project', journal: true,
    args: z.object({ part: clipId, prompt: z.string().trim().max(300) }).strict(),
    run: (d, a) => { const part = lessonPart(d, a.part); if (a.prompt) part.ask = a.prompt; else delete part.ask; },
  },
  {
    id: 'lesson.part.move', label: 'Move lesson part', group: 'Project', journal: true,
    args: z.object({ part: clipId, index: z.number().int().min(0).max(LESSON_LIMITS.parts) }).strict(),
    run: (d, a) => {
      const parts = lessonOf(d).parts, from = parts.findIndex((p) => p.id === a.part);
      if (from < 0) throw new EditError('Lesson part not found.');
      const [part] = parts.splice(from, 1); parts.splice(Math.min(a.index, parts.length), 0, part!);
      orderPartScenes(d);
    },
  },
  {
    id: 'lesson.part.remove', label: 'Remove lesson part', group: 'Project', journal: true,
    args: z.object({ part: clipId }).strict(),
    run: (d, a) => {
      const lesson = lessonOf(d), part = lessonPart(d, a.part);
      lesson.parts = lesson.parts.filter((p) => p !== part);
      // Its scene goes too, unless something is already recorded or placed in it.
      const scene = d.scenes?.find((sc) => sc.id === part.scene);
      if (scene && !scene.shots.length && !(scene.plan ?? []).some((pl) => pl.shot)) d.scenes = d.scenes!.filter((sc) => sc !== scene);
      return { keptScene: !!scene && d.scenes!.includes(scene) };
    },
  },
  {
    // Owner only: the teacher marks a part checked; an agent never marks its own work (EL3).
    id: 'lesson.check', label: (a: { checked?: boolean }) => a.checked === false ? 'Mark not checked' : 'Mark checked', group: 'Project', journal: true, hostOnly: true,
    args: z.object({ part: clipId, checked: z.boolean().default(true) }).strict(),
    run: (d, a) => { lessonPart(d, a.part).checked = a.checked; },
  },
  { id: 'project.inspect', label: 'Inspect film', group: 'View', journal: false, args: z.object({ episode: clipId.optional() }).strict(), run: (d, a) => describe(d, a) },
];

/** True for commands only the studio itself may run (they carry recordings); MCP refuses them. */
export const isHostOnly = (id: string) => COMMANDS.some((c) => c.id === id && c.hostOnly);

export interface CommandInfo { id: string; label: string; group: CommandGroup; shortcut?: string; args: unknown; enabled: boolean; reason?: string }
export type RunResult = { ok: true; result?: unknown } | { ok: false; reason: string };
export interface BatchStep { id: string; args?: unknown }
export type BatchResult = { ok: true; results: unknown[] } | { ok: false; failed: { index: number; id: string; reason: string }; results: unknown[]; kept: number };

const reasonOf = (error: unknown) => error instanceof z.ZodError
  ? error.issues.slice(0, 3).map((i) => `${i.path.join('.') || 'args'}: ${i.message}`).join('; ')
  : error instanceof Error ? error.message : 'The command failed.';

/**
 * One film being edited: the film, selection, playhead and history. Buttons, keys, MCP and the
 * assistant all call `run`; nothing else changes the film.
 */
export class FilmSession {
  readonly history = new History();
  state: FilmState;
  private readonly specs = new Map(COMMANDS.map((c) => [c.id, c]));
  constructor(project: FilmProject, private readonly newId: () => string = () => crypto.randomUUID(),
    private readonly changed: (session: FilmSession) => void = () => {}) {
    this.state = { project, selection: [], playhead: 0 };
  }
  get project() { return this.state.project; }
  /** Opens another film; history starts empty. */
  load(project: FilmProject) { this.state = { project, selection: [], playhead: 0 }; this.history.clear(); this.changed(this); }

  /** null when the command can run with these arguments, otherwise why not. */
  reason(id: string, rawArgs: unknown = {}): string | null {
    const spec = this.specs.get(id);
    if (!spec) return `Unknown command ${id}.`;
    if (id === 'edit.undo') return this.history.past.length ? null : 'Nothing to undo.';
    if (id === 'edit.redo') return this.history.future.length ? null : 'Nothing to redo.';
    if (id === 'history.goto') {
      const done = (rawArgs as { done?: unknown } | null)?.done;
      return Number.isInteger(done) && (done as number) >= 0 && (done as number) <= this.history.past.length + this.history.future.length
        ? null : 'That history step does not exist.';
    }
    const args = spec.args.safeParse(rawArgs ?? {});
    if (!args.success) return reasonOf(args.error);
    return spec.enabled?.(this.state, args.data) ?? null;
  }
  /** Every command with its arguments and whether it can run now, as MCP and the assistant see them. */
  list(options: { host?: boolean } = {}): CommandInfo[] {
    return COMMANDS.filter((c) => options.host || !c.hostOnly).map((c) => {
      // Commands that need arguments are listed as available; running them gives the exact reason.
      const reason = c.args.safeParse({}).success ? this.reason(c.id) : null;
      const label = typeof c.label === 'string' ? c.label : c.id;
      return { id: c.id, label, group: c.group, ...(c.shortcut ? { shortcut: c.shortcut } : {}), args: z.toJSONSchema(c.args, { io: 'input' }),
        enabled: !reason, ...(reason ? { reason } : {}) };
    });
  }
  labelOf(id: string, rawArgs: unknown = {}): string {
    const spec = this.specs.get(id);
    if (!spec) return id;
    if (typeof spec.label === 'string') return spec.label;
    const args = spec.args.safeParse(rawArgs ?? {});
    return args.success ? spec.label(args.data) : spec.id;
  }

  /** Who the next changes are recorded for in History (default the person at the Studio). */
  private author = 'you';
  /** Runs `work` with changes recorded as made by `by` (e.g. 'agent' for MCP). */
  withAuthor<T>(by: string, work: () => T): T { const before = this.author; this.author = by; try { return work(); } finally { this.author = before; } }
  /**
   * For async work (an MCP operation with awaits): every change until the returned function runs counts as `by`'s.
   * Edits the person makes meanwhile also count as `by` — the safe side for an audit trail.
   */
  beginAuthor(by: string): () => void { const before = this.author; this.author = by; return () => { this.author = before; }; }
  run(id: string, rawArgs: unknown = {}): RunResult {
    try {
      const { state, result, label } = this.apply(this.state, id, rawArgs);
      if (id === 'edit.undo' || id === 'edit.redo' || id === 'history.goto') { this.changed(this); return { ok: true, result: label }; }
      if (state.project !== this.state.project && !this.specs.get(id)?.quiet) this.history.record({ label, before: this.state.project, after: state.project, by: this.author, at: Date.now() });
      this.state = state; this.changed(this);
      return { ok: true, result };
    } catch (error) { return { ok: false, reason: reasonOf(error) }; }
  }

  /**
   * Runs steps in order and stops at the first error. Atomic (default): on error nothing changes.
   * Otherwise the steps before the error stay. Either way the kept edits are one undo step.
   */
  batch(steps: BatchStep[], options: { label?: string; atomic?: boolean } = {}): BatchResult {
    const atomic = options.atomic ?? true, start = this.state, results: unknown[] = [];
    let state = this.state, kept = 0;
    const finish = (to: FilmState) => {
      if (to.project !== start.project) this.history.record({ label: options.label ?? `Batch: ${kept} edits`, before: start.project, after: to.project, by: this.author, at: Date.now() });
      this.state = to; this.changed(this);
    };
    for (const [index, step] of steps.entries()) {
      try {
        if (step.id === 'edit.undo' || step.id === 'edit.redo' || step.id === 'history.goto') throw new EditError('Undo, redo and history steps cannot run inside a batch.');
        const next = this.apply(state, step.id, step.args);
        state = next.state; results.push(next.result); kept = index + 1;
      } catch (error) {
        const failed = { index, id: step.id, reason: reasonOf(error) };
        if (!atomic) finish(state);
        return { ok: false, failed, results, kept: atomic ? 0 : kept };
      }
    }
    finish(state);
    return { ok: true, results };
  }

  /**
   * The film that undo, redo or a history jump would bring back (null for other commands or when it cannot run).
   * Agents may not use history to bring back an approval only the owner can give (FILM-B2).
   */
  historyTarget(id: string, rawArgs: unknown = {}): FilmProject | null {
    if (id === 'edit.undo') return this.history.past.at(-1)?.before ?? null;
    if (id === 'edit.redo') return this.history.future.at(-1)?.after ?? null;
    if (id === 'history.goto') {
      const done = (rawArgs as { done?: unknown } | null)?.done;
      if (!Number.isInteger(done)) return null;
      const all = [...this.history.past, ...[...this.history.future].reverse()];
      const n = done as number;
      if (n < 0 || n > all.length) return null;
      return n === 0 ? (all[0]?.before ?? this.project) : all[n - 1]!.after;
    }
    return null;
  }
  /** Runs one command on a state and returns the next state; throws with the reason on refusal. */
  private apply(state: FilmState, id: string, rawArgs: unknown): { state: FilmState; result?: unknown; label: string } {
    const spec = this.specs.get(id);
    if (!spec) throw new EditError(`Unknown command ${id}.`);
    if (id === 'edit.undo' || id === 'edit.redo') {
      const step = id === 'edit.undo' ? this.history.undo() : this.history.redo();
      if (!step) throw new EditError(id === 'edit.undo' ? 'Nothing to undo.' : 'Nothing to redo.');
      const project = id === 'edit.undo' ? step.before : step.after;
      this.state = { ...this.state, project, selection: this.state.selection.filter((c) => project.tracks.some((t) => t.clips.some((x) => x.id === c))) };
      return { state: this.state, label: step.label };
    }
    if (id === 'history.goto') {
      const why = this.reason(id, rawArgs);
      if (why) throw new EditError(why);
      const done = (rawArgs as { done: number }).done;
      while (this.history.past.length > done) this.apply(this.state, 'edit.undo', {});
      while (this.history.past.length < done) this.apply(this.state, 'edit.redo', {});
      return { state: this.state, label: this.history.undoLabel ?? 'Start' };
    }
    const args = spec.args.parse(rawArgs ?? {});
    const why = spec.enabled?.(state, args);
    if (why) throw new EditError(why);
    const label = typeof spec.label === 'string' ? spec.label : spec.label(args);
    if (id === 'select.set') return { state: { ...state, selection: (args as { clips: string[] }).clips.filter((c) => state.project.tracks.some((t) => t.clips.some((x) => x.id === c))) }, label };
    if (id === 'playhead.set') return { state: { ...state, playhead: secondsOnFrame((args as { at: number }).at, state.project.rate) }, label };
    if (id === 'playhead.step') return { state: { ...state, playhead: Math.max(0, state.playhead + (args as { frames: number }).frames * frame(state.project.rate)) }, label };
    const context: CommandContext = { id: this.newId, state };
    if (!spec.journal) return { state, result: spec.run(state.project, args, context), label };
    let result: unknown;
    const project = transact(state.project, (draft) => { result = spec.run(draft, args, context); });
    const alive = (c: string) => project.tracks.some((t) => t.clips.some((x) => x.id === c));
    return { state: { ...state, project, selection: state.selection.filter(alive), playhead: project.open === state.project.open ? state.playhead : 0 }, result, label };
  }
}
