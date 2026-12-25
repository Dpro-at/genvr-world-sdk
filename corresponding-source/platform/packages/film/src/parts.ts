import { WORK_LIMITS, type FilmStart } from '@genvr/contracts';
import { emptyFilm, filmSettings, type Episode, type FilmProject, type Scene, type ScriptLine, type Timeline } from './model.js';
import { neededAssets } from './invariants.js';
import { end, floorFrame, fromSeconds, type Tick } from './time.js';

/**
 * Parts of a long work: the episodes of a series, or the chapters of a long film. Every part has its own timeline.
 * The open part's timeline is the film's own (`tracks`, `markers`, `draft`, …), so every editing command works on it;
 * the others wait in their part. Recordings, cast, lines and scenes belong to the whole work.
 */
export const isSeries = (project: FilmProject): boolean => filmSettings(project).kind === 'series';
export const partWord = (project: FilmProject): 'Episode' | 'Chapter' => isSeries(project) ? 'Episode' : 'Chapter';

export const emptyTimeline = (): Timeline => { const film = emptyFilm(); return { tracks: film.tracks, markers: [], draft: [] }; };
/** The timeline on the table: the open part's, or the only one. */
export function openTimeline(project: FilmProject): Timeline {
  const cuts = filmSettings(project).stories?.cuts;
  return { tracks: project.tracks, markers: project.markers, draft: project.draft,
    ...(project.range ? { range: project.range } : {}), ...(project.screen ? { screen: project.screen } : {}), ...(cuts?.length ? { cuts } : {}) };
}
/** Recordings the open part works with: on its timeline, in its scenes, or not used by any part yet. Everything without parts. */
export function partMedia(project: FilmProject): Set<string> {
  const all = project.media.map((m) => m.id);
  if (!project.open) return new Set(all);
  const on = (t: Timeline) => t.tracks.flatMap((x) => x.clips.flatMap((c) => c.type === 'media' ? [c.media] : []));
  const number = openPart(project), mine = new Set([...on(openTimeline(project)), ...(project.scenes ?? []).filter((s) => s.episode === number).flatMap((s) => s.shots)]);
  const others = new Set([...(project.episodes ?? []).flatMap((e) => e.timeline ? on(e.timeline) : []), ...(project.scenes ?? []).filter((s) => s.episode !== number).flatMap((s) => s.shots)]);
  return new Set(all.filter((m) => mine.has(m) || !others.has(m)));
}
/** Files the open part needs: its recordings, their takes and pictures, and the voices of its lines and cues. */
export function partAssets(project: FilmProject): Set<string> {
  const mine = partMedia(project), number = openPart(project), lines = new Set((project.lines ?? []).filter((l) => !number || l.episode === number).map((l) => l.id));
  return neededAssets({ ...project, media: project.media.filter((m) => mine.has(m.id)), episodes: undefined, takes: (project.takes ?? []).filter((t) => lines.has(t.line)) } as FilmProject);
}
/** Puts a timeline on the table of a draft film; the one that was there must be kept first. */
export function layTimeline(d: FilmProject, timeline: Timeline) {
  const look = d.screen;
  d.tracks = timeline.tracks; d.markers = timeline.markers; d.draft = timeline.draft;
  delete d.range; delete d.screen;
  if (timeline.range) d.range = timeline.range;
  // The pointer look and device frame are the same in every part; the zooms are on this part's clock.
  if (timeline.screen || look) d.screen = timeline.screen ?? { ...look!, zooms: [] };
  if (d.settings?.stories) d.settings = { ...d.settings, stories: { ...d.settings.stories, cuts: timeline.cuts ?? [] } };
}
export const openPart = (project: FilmProject): number => (project.episodes ?? []).findIndex((e) => e.id === project.open) + 1;
export const timelineOf = (project: FilmProject, part: Episode): Timeline | undefined => part.id === project.open ? openTimeline(project) : part.timeline;
/** Every timeline of the work, the open one first. */
export const timelines = (project: FilmProject): Timeline[] => [openTimeline(project), ...(project.episodes ?? []).flatMap((e) => e.timeline ? [e.timeline] : [])];
export const timelineLength = (timeline: Timeline | undefined): Tick => (timeline?.tracks ?? []).reduce((max, t) => Math.max(max, ...t.clips.map(end)), 0);
/** The film as it is when this part is open: for export, pictures and checks. The project itself is not changed. */
export function partView(project: FilmProject, partId: string): FilmProject {
  if (project.open === partId || !project.open) return project;
  const part = project.episodes?.find((e) => e.id === partId);
  if (!part) throw new Error('This part does not exist.');
  const view = { ...project, open: partId, ...(project.settings ? { settings: { ...project.settings } } : {}) };
  layTimeline(view, part.timeline ?? emptyTimeline());
  const { timeline: _own, ...rest } = part;
  view.episodes = project.episodes!.map((e) => e.id === partId ? rest : e.id === project.open ? { ...e, timeline: openTimeline(project) } : e);
  return view;
}
/** Opens a part of a draft film. The first time, a work made before parts had their own timeline is divided. */
export function openPartOf(d: FilmProject, partId: string) {
  const part = d.episodes?.find((e) => e.id === partId);
  if (!part) throw new Error('This part does not exist.');
  if (d.open === partId) return;
  if (!d.open) divide(d);
  if (d.open === partId) return;
  const now = d.episodes!.find((e) => e.id === d.open)!;
  now.timeline = openTimeline(d);
  // A stored timeline never changes in place: edits work on a copy.
  layTimeline(d, part.timeline ? structuredClone(part.timeline) : emptyTimeline());
  delete part.timeline; d.open = partId;
}
/** Runs an edit on the timeline of every other part of a draft film too (e.g. a recording that is replaced). */
export function everyOtherPart(d: FilmProject, touches: (timeline: Timeline) => boolean, edit: (view: FilmProject) => void) {
  for (const part of d.episodes ?? []) {
    if (!part.timeline || !touches(part.timeline)) continue;
    const view: FilmProject = { ...d, tracks: structuredClone(part.timeline.tracks) };
    edit(view); part.timeline = { ...part.timeline, tracks: view.tracks };
  }
}

/**
 * Older series kept every episode on one timeline. Clips of recordings that belong to the scenes of a later episode
 * move to that episode with the captions and sounds over them, starting at 0; all the rest stays in episode 1.
 */
function divide(d: FilmProject) {
  const parts = d.episodes ?? [], owner = new Map<string, number>();
  for (const s of d.scenes ?? []) for (const m of s.shots) owner.set(m, Math.min(s.episode, parts.length));
  const spans = new Map<number, { from: Tick; to: Tick }[]>();
  for (const t of d.tracks) if (t.kind === 'picture') for (const c of t.clips) if (c.type === 'media') {
    const n = owner.get(c.media) ?? 1, list = spans.get(n) ?? []; list.push({ from: c.start, to: end(c) }); spans.set(n, list);
  }
  const partOf = (kind: string, c: Timeline['tracks'][number]['clips'][number]): number => {
    if (kind === 'picture' && c.type === 'media') return owner.get(c.media) ?? 1;
    const middle = c.start + c.duration / 2;
    for (const [n, list] of spans) if (list.some((s) => middle >= s.from && middle < s.to)) return n;
    return 1;
  };
  const whole = d.tracks;
  for (const [index, part] of parts.entries()) {
    const n = index + 1;
    if (n === 1 || !spans.has(n)) continue;
    const from = floorFrame(Math.min(...spans.get(n)!.map((s) => s.from)), d.rate);
    part.timeline = { tracks: whole.map((t) => ({ ...t, clips: t.clips.filter((c) => partOf(t.kind, c) === n).map((c) => ({ ...c, start: Math.max(0, c.start - from) })) })), markers: [], draft: [] };
  }
  d.tracks = whole.map((t) => ({ ...t, clips: t.clips.filter((c) => partOf(t.kind, c) === 1) }));
  if (parts[0]) d.open = parts[0].id;
}

// ---------- the plan of a long work ----------

/** Chapters of a film of this length: none up to one chapter's length, else equal ones of at most that length. */
export function chapterPlan(seconds: number): number[] {
  const count = Math.ceil(seconds / WORK_LIMITS.chapterSeconds);
  if (count <= 1) return [];
  const each = Math.floor(seconds / count);
  return Array.from({ length: count }, (_, i) => i === count - 1 ? seconds - each * (count - 1) : each);
}
/** True when a part holds nothing yet: no clips, no scenes, no lines and no text. */
export function partIsEmpty(project: FilmProject, part: Episode): boolean {
  const n = (project.episodes ?? []).indexOf(part) + 1, timeline = timelineOf(project, part);
  return !timelineLength(timeline) && !timeline?.markers.length && !timeline?.draft.length && !part.outline
    && !project.scenes?.some((s) => s.episode === n) && !project.lines?.some((l) => l.episode === n);
}
const shift = (d: FilmProject, map: (n: number) => number) => { for (const x of [...(d.scenes ?? []), ...(d.lines ?? [])]) x.episode = map(x.episode); };
/** Puts a part into the list; scenes and lines of the parts after it keep their part. */
export function insertPart(d: FilmProject, part: Episode, index: number) {
  const list = d.episodes ?? []; if (list.length) shift(d, (n) => n > index ? n + 1 : n);
  d.episodes = [...list.slice(0, index), part, ...list.slice(index)];
}
export function movePart(d: FilmProject, partId: string, index: number) {
  const old = d.episodes!, moved = old.find((e) => e.id === partId)!, rest = old.filter((e) => e !== moved);
  const next = [...rest.slice(0, index), moved, ...rest.slice(index)];
  shift(d, (n) => old[n - 1] ? next.indexOf(old[n - 1]!) + 1 : n);
  d.episodes = next;
}
/** Takes a part out. Its scenes and lines go to part 1; its recordings stay in Shots. */
export function dropPart(d: FilmProject, partId: string) {
  const list = d.episodes!, at = list.findIndex((e) => e.id === partId) + 1;
  if (d.open === partId) { const other = list[at] ?? list[at - 2]; if (other) openPartOf(d, other.id); else delete d.open; }
  d.episodes = list.filter((e) => e.id !== partId);
  shift(d, (n) => n === at ? 1 : n > at ? n - 1 : n);
  if (!d.episodes.length) delete d.episodes;
}
/** Where a new part of a season goes: after the last one of that season or of an earlier one. */
export const seasonEnd = (project: FilmProject, season: number): number =>
  (project.episodes ?? []).reduce((at, e, i) => seasonOf(e) <= season ? i + 1 : at, 0);
export const seasonOf = (part: Episode): number => part.season ?? 1;
export interface Season { season: number; parts: { part: Episode; /** Place in the whole list, from 1: what scenes and lines point to. */ number: number; /** Place in its season, from 1. */ inSeason: number }[] }
export function seasons(project: FilmProject): Season[] {
  const out: Season[] = [];
  for (const [i, part] of (project.episodes ?? []).entries()) {
    let row = out.find((s) => s.season === seasonOf(part));
    if (!row) out.push(row = { season: seasonOf(part), parts: [] });
    row.parts.push({ part, number: i + 1, inSeason: row.parts.length + 1 });
  }
  return out.sort((a, b) => a.season - b.season);
}
/** "S2 E3" in a series with more seasons, "Episode 3" or "Chapter 3" otherwise. */
export function partLabel(project: FilmProject, number: number): string {
  const all = seasons(project), row = all.find((s) => s.parts.some((p) => p.number === number)), place = row?.parts.find((p) => p.number === number);
  return !row || !place ? '' : isSeries(project) && all.length > 1 ? `S${row.season} E${place.inSeason}` : `${partWord(project)} ${isSeries(project) ? place.inSeason : number}`;
}

export interface WorkPlan { seconds?: number | undefined; seasons?: number | undefined; episodes?: number | undefined }
/**
 * Makes the list of parts follow a plan: a film's length in chapters, or a series' seasons, episodes and minutes.
 * Missing parts are added; parts left over are taken out only while they are empty, otherwise nothing changes.
 */
export function planWork(d: FilmProject, plan: WorkPlan, id: () => string) {
  const series = isSeries(d), old = d.episodes ?? [];
  let wanted: { season?: number; seconds?: number }[];
  if (series) {
    const now = seasons(d), count = plan.seasons ?? Math.max(1, now.length), each = plan.episodes;
    wanted = Array.from({ length: count }, (_, s) => { const have = now.find((x) => x.season === s + 1)?.parts ?? [];
      return Array.from({ length: each ?? Math.max(1, have.length) }, (_x, e) => { const seconds = plan.seconds ?? have[e]?.part.seconds;
        return { season: s + 1, ...(seconds ? { seconds } : {}) }; }); }).flat();
  } else {
    wanted = plan.seconds ? chapterPlan(plan.seconds).map((seconds) => ({ seconds })) : [];
    const { seconds: _old, ...settings } = filmSettings(d);
    d.settings = plan.seconds ? { ...settings, seconds: plan.seconds } : settings;
  }
  if (wanted.length > WORK_LIMITS.episodes) throw new Error(`A series has at most ${WORK_LIMITS.episodes} episodes.`);
  // Every wanted place takes the part that already has it: by season and place, or by chapter number.
  const places = series ? seasons(d) : [], used = new Set<Episode>(), counters = new Map<number, number>();
  const next = wanted.map((w, i): Episode => {
    const n = counters.get(w.season ?? 1) ?? 0; counters.set(w.season ?? 1, n + 1);
    const kept = series ? places.find((s) => s.season === (w.season ?? 1))?.parts[n]?.part : old[i];
    if (kept) { used.add(kept); return Object.assign(kept, w); }
    return { id: id(), title: `${series ? 'Episode' : 'Chapter'} ${(series ? n : i) + 1}`, outline: '', cast: [], ...w };
  });
  const left = old.filter((e) => !used.has(e)), full = left.filter((e) => !partIsEmpty(d, e));
  // A film that gets short again keeps what is in its first chapter as the whole film.
  const whole = !series && !next.length ? old[0] : undefined;
  const lost = full.filter((e) => e !== whole);
  if (lost.length) throw new Error(`${lost.map((e) => partLabel(d, old.indexOf(e) + 1)).slice(0, 3).join(', ')} already ${lost.length === 1 ? 'has' : 'have'} work in ${lost.length === 1 ? 'it' : 'them'}; delete ${lost.length === 1 ? 'it' : 'them'} first or choose more.`);
  if (whole) { openPartOf(d, whole.id); delete d.open; shift(d, () => 1); delete d.episodes; return; }
  shift(d, (n) => old[n - 1] ? Math.max(1, next.indexOf(old[n - 1]!) + 1) : n);
  if (d.open && left.some((e) => e.id === d.open)) { d.episodes = old; openPartOf(d, next.find((e) => used.has(e))?.id ?? old[0]!.id); }
  if (next.length) d.episodes = next; else delete d.episodes;
  if (!d.open && next[0]) { if (old.length) openPartOf(d, next[0].id); else d.open = next[0].id; }
}
/** The plan of a new film or series as chosen in New film or New series. */
export function startPlan(d: FilmProject, start: FilmStart, id: () => string) {
  const plan: WorkPlan = isSeries(d) ? { seasons: start.seasons ?? 1, episodes: start.episodes ?? 1, seconds: start.seconds } : { seconds: start.seconds };
  if (isSeries(d) || start.seconds) planWork(d, plan, id);
  if (isSeries(d) && start.episode && d.episodes?.[0]) d.episodes[0].title = start.episode;
}
/** Planned seconds of the whole work: the parts' plans, or the film's own planned length. */
export const plannedSeconds = (project: FilmProject): number =>
  project.episodes?.length ? project.episodes.reduce((n, e) => n + (e.seconds ?? 0), 0) : isSeries(project) ? 0 : filmSettings(project).seconds ?? 0;
/** Seconds on all timelines together. */
export const workLength = (project: FilmProject): Tick => timelines(project).reduce((n, t) => n + timelineLength(t), 0);

// ---------- scenes: what is ready and how far they are ----------

export const PREPARATIONS = ['text', 'cast', 'voices', 'place', 'camera'] as const;
export type Preparation = (typeof PREPARATIONS)[number];
export type SceneState = 'idea' | 'preparing' | 'ready' | 'filming' | 'filmed';
/** What is said in a scene: its own lines; before lines had a scene, those of its people in its episode. */
export function sceneLines(project: FilmProject, scene: Scene): ScriptLine[] {
  const own = (project.lines ?? []).filter((l) => l.scene === scene.id);
  return own.length ? own : (project.lines ?? []).filter((l) => !l.scene && l.episode === scene.episode && scene.who.some((w) => w.cast === l.cast));
}
export function scenePreparation(project: FilmProject, scene: Scene): Record<Preparation, 'ready' | 'missing' | 'not_needed'> {
  const lines = sceneLines(project, scene), plan = scene.plan ?? [];
  const has: Record<Preparation, boolean> = {
    text: !!scene.instructions.trim() || plan.some((p) => p.action.trim()), cast: scene.who.length > 0,
    // Spoken words are ready when the owner approved every one of them.
    voices: lines.length > 0 && lines.every((l) => l.status === 'approved'),
    place: !!scene.place.trim() || !!scene.world, camera: plan.some((p) => p.camera?.trim()) };
  return Object.fromEntries(PREPARATIONS.map((p) => [p, has[p] ? 'ready' : scene.skip?.includes(p) ? 'not_needed' : 'missing'])) as Record<Preparation, 'ready' | 'missing' | 'not_needed'>;
}
/** The state follows from what the scene holds; nobody sets it by hand. */
export function sceneState(project: FilmProject, scene: Scene): SceneState {
  if (scene.shots.length) return (scene.plan ?? []).every((p) => p.shot) ? 'filmed' : 'filming';
  const missing = Object.entries(scenePreparation(project, scene)).filter(([, v]) => v === 'missing').map(([k]) => k as Preparation);
  if (!missing.length) return 'ready';
  return PREPARATIONS.every((p) => p === 'text' || missing.includes(p) || scene.skip?.includes(p)) ? 'idea' : 'preparing';
}
/** Seconds of a scene: filmed shots plus the planned ones that wait. */
export function sceneSeconds(project: FilmProject, scene: Scene): { filmed: number; planned: number } {
  const filmed = scene.shots.reduce((n, m) => n + (project.media.find((x) => x.id === m)?.duration ?? 0), 0) / fromSeconds(1);
  return { filmed, planned: (scene.plan ?? []).filter((p) => !p.shot).reduce((n, p) => n + p.seconds, 0) };
}
/** Why an agent may not film now: the owner asked to see the written scenes first. Null when filming is allowed. */
export const filmingWaits = (project: FilmProject): string | null => {
  const run = project.director;
  return run && run.autonomy === 'before_filming' && !['stopped', 'done'].includes(run.status) && !run.steps.some((s) => s.op === 'prepared' && s.approved)
    ? 'The owner wants to see the scenes before filming. Write them, report the step "prepared" as done and wait for the approval.' : null;
};
