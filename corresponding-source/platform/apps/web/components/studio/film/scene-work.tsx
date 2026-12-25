'use client';

import { useFilmPeople } from '../../../lib/video-studio/film-cast';
import { useEffect, useState } from 'react';
import { AlignLeft, Camera, Check, CircleDot, Film, Layers, Lightbulb, MapPin, Mic, Users, type LucideIcon } from 'lucide-react';
import { filmSettings, openPart, partLabel, sceneSeconds, sceneState, timelineLength, timelineOf, toSeconds, type CastMember, type Episode, type FilmProject, type Media, type Preparation, type Scene, type SceneState } from '@genvr/film';
import type { StudioFilming } from '../../../lib/use-studio-filming';
import { goToSceneWorld } from '../../../lib/video-studio/film-worlds';
import { sceneSelection } from '../../../lib/video-studio/scene-selection';
import { stillOf, useJob } from '../../../lib/video-studio/thumbs';

/** Boards W1 to W4: what the board, the scene page and the Scenes tab share about a scene. */
export const STATES: Record<SceneState, { name: string; icon: LucideIcon; tone: string }> = {
  idea: { name: 'Idea', icon: Lightbulb, tone: '' }, preparing: { name: 'Preparing', icon: AlignLeft, tone: '' }, ready: { name: 'Ready to film', icon: Check, tone: '' },
  filming: { name: 'Filming', icon: CircleDot, tone: 'text-red-500' }, filmed: { name: 'Filmed', icon: Film, tone: 'text-green-500' } };
export const PREPARED: Array<{ id: Preparation; name: string; icon: LucideIcon; missing: string }> = [
  { id: 'text', name: 'Text', icon: AlignLeft, missing: 'Write what happens' }, { id: 'cast', name: 'Characters', icon: Users, missing: 'Choose who is in it' },
  { id: 'voices', name: 'Voices', icon: Mic, missing: 'Write what they say and approve it' }, { id: 'place', name: 'Place', icon: MapPin, missing: 'Say where it is' },
  { id: 'camera', name: 'Camera', icon: Camera, missing: 'Plan a shot with its camera' }];
export const clock = (s: number) => { const n = Math.round(s), h = Math.floor(n / 3600); return h ? `${h}:${String(Math.floor(n / 60) % 60).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}` : `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
/** "0:24" when filmed, "0:12 of 0:40" while it is filmed, the planned length before. */
export function sceneTime(project: FilmProject, scene: Scene): string {
  const { filmed, planned } = sceneSeconds(project, scene);
  return !filmed && !planned ? '' : filmed && planned ? `${clock(filmed)} of ${clock(filmed + planned)}` : clock(filmed || planned);
}
export const sceneText = (scene: Scene) => scene.instructions.trim() || (scene.plan ?? []).map((p) => p.action.trim()).filter(Boolean).join(' ');
/** What is said, in the film's main language when it is there. */
export const lineText = (project: FilmProject, text: Record<string, string>) => text[mainLanguage(project)]?.trim() || Object.values(text).find((t) => t.trim()) || '';
export const mainLanguage = (project: FilmProject) => filmSettings(project).languages[0]?.lang ?? 'en';
/** The part on the table, from 1; 1 for a work without parts. */
export const partNumber = (project: FilmProject) => Math.max(1, openPart(project));
export const hasParts = (project: FilmProject) => (project.episodes?.length ?? 0) > 0;
export const partScenes = (project: FilmProject) => (project.scenes ?? []).filter((s) => !hasParts(project) || s.episode === partNumber(project));

export type PartState = 'done' | 'working' | 'planned';
export function partState(project: FilmProject, part: Episode, number: number): { state: PartState; seconds: number; text: string } {
  const seconds = toSeconds(timelineLength(timelineOf(project, part))), scenes = (project.scenes ?? []).filter((s) => s.episode === number), plan = part.seconds ?? 0;
  const filmed = scenes.length ? scenes.every((s) => sceneState(project, s) === 'filmed') : plan > 0;
  const done = seconds > 0 && filmed && seconds >= plan * 0.9, begun = seconds > 0 || scenes.some((s) => sceneState(project, s) !== 'idea');
  return { state: done ? 'done' : begun ? 'working' : 'planned', seconds, text: done || (seconds > 0 && !plan) ? clock(seconds) : seconds > 0 ? `${clock(seconds)} of ${clock(plan)}` : begun ? 'preparing' : 'planned' };
}
export const PartDot = ({ state }: { state: PartState }) => <span title={{ done: 'Done', working: 'In work', planned: 'Planned' }[state]} aria-label={{ done: 'Done', working: 'In work', planned: 'Planned' }[state]}
  className={`size-1.5 shrink-0 rounded-full ${state === 'done' ? 'bg-green-500' : state === 'working' ? 'bg-blue-500' : 'bg-ink/25'}`} />;
/** Puts an episode or chapter on the table: the timeline, the board and new takes are that part's. */
export function openWorkPart(filming: StudioFilming, id: string): boolean {
  const studio = filming.studio;
  if (studio.project.open === id) return true;
  if (filming.busy || studio.rendering) { studio.setMessage('Wait for the studio to finish, then open another part.'); return false; }
  sceneSelection.set(null); sceneSelection.setShot(null);
  const r = studio.run('episode.open', { episode: id }); if (!r.ok) studio.setMessage(r.reason); return r.ok;
}
export const partTitle = (project: FilmProject): string => { const n = partNumber(project), part = project.episodes?.[n - 1]; return part ? `${partLabel(project, n)} · ${part.title}` : ''; };

export const StateChip = ({ state }: { state: SceneState }) => { const { name, icon: Icon, tone } = STATES[state];
  return <span className="inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full bg-ink/10 px-2.5 text-[11px] font-bold"><Icon className={`size-3 ${tone}`} />{name}</span>; };
const COLOURS = ['#8B7CF6', '#38BDF8', '#F59E0B', '#34D399', '#F472B6', '#F87171', '#A3E635', '#FB923C'];
export const castColour = (cast: CastMember[], id: string) => COLOURS[Math.max(0, cast.findIndex((c) => c.id === id)) % COLOURS.length]!;
/** A character's round picture: its colour and first letter. */
export const Face = ({ cast, id, size = 20 }: { cast: CastMember[]; id: string; size?: number }) => { const c = cast.find((x) => x.id === id), colour = castColour(cast, id);
  const people = useFilmPeople(), body = c?.actor === c?.id ? c?.look?.body : undefined, picture = body ? people?.find((p) => p.body === body)?.picture : undefined;
  if (picture) return <img src={picture} title={c?.name} alt="" className="inline-block shrink-0 rounded-full object-cover ring-2 ring-surface" style={{ width: size, height: size, background: colour }} />;
  return <span title={c?.name} aria-hidden className="inline-flex shrink-0 items-center justify-center rounded-full font-bold ring-2 ring-surface" style={{ width: size, height: size, fontSize: size * 0.48, background: colour, color: '#111' }}>{(c?.name ?? '?').slice(0, 1).toUpperCase()}</span>; };

/** A recording's first good picture. */
export function Still({ media, blob, className = '' }: { media: Media | undefined; blob: Blob | undefined; className?: string }) {
  const url = useJob(media && blob && media.kind === 'video' ? () => stillOf(media.asset, blob) : null, `${media?.asset}:${!!blob}`);
  return url ? <img src={url} alt="" draggable={false} className={`object-cover ${className}`} /> : <span aria-hidden className={`flex items-center justify-center bg-ink/10 text-ink/30 ${className}`}><Camera className="size-4" /></span>;
}
export const blobOf = (filming: StudioFilming, asset: string | undefined) => asset ? filming.studio.assets.find((a) => a.id === asset)?.blob : undefined;
/** An address for a recording while it is shown. */
export function useBlobUrl(blob: Blob | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => { if (!blob) { setUrl(null); return; } const made = URL.createObjectURL(blob); setUrl(made); return () => URL.revokeObjectURL(made); }, [blob]);
  return url;
}

/**
 * Film this scene: the Studio goes to its camera with this scene chosen, the length of the next planned shot and, for the
 * first shot, the approved lines as cues. The take joins the scene and fills that planned shot. A scene of another world
 * opens that world first.
 */
export function filmScene(filming: StudioFilming, scene: Scene) {
  if (goToSceneWorld(scene, { scene: scene.id }, filming.studio.setMessage)) return;
  const studio = filming.studio, next = (scene.plan ?? []).find((p) => !p.shot), lang = mainLanguage(studio.project);
  const seconds = Math.max(1, Math.min(30, Math.round(next?.seconds ?? filming.output.seconds)));
  if (!scene.shots.length && !studio.plan.length) {
    const lines = (studio.project.lines ?? []).filter((l) => l.scene === scene.id && l.status === 'approved' && l.text[lang]?.trim()), each = Math.max(0.5, Math.min(3, seconds / Math.max(1, lines.length)));
    lines.slice(0, 10).forEach((l, i) => { if ((i + 1) * each <= seconds) studio.run('line.place', { line: l.id, lang, start: i * each, seconds: each }); });
  }
  sceneSelection.setShot(null); sceneSelection.set(scene.id); sceneSelection.setWorkflow(false);
  studio.setWorkspace('shoot'); studio.setPreviewing(false); filming.setOutput({ ...filming.output, seconds });
  studio.setMessage(next ? `Next shot: ${next.name} · ${next.seconds} s${next.camera ? ` · ${next.camera}` : ''}. Choose the camera, then record (R).` : `New shots join “${scene.name}”. Choose the camera, then record (R).`);
}
/** Film again: the Studio goes to the shot's camera; the next recording is a new take of it and the earlier one is kept. */
export function filmAgain(filming: StudioFilming, mediaId: string) {
  const studio = filming.studio, media = studio.project.media.find((m) => m.id === mediaId), clip = studio.project.tracks.flatMap((t) => t.clips).find((c) => c.type === 'media' && c.media === mediaId);
  if (!media || !clip) { studio.setMessage('Place this shot on the timeline first (Shots tab), then film it again.'); return; }
  if (goToSceneWorld(studio.project.scenes?.find((s) => s.shots.includes(mediaId)), { again: mediaId }, studio.setMessage)) return;
  sceneSelection.set(null); sceneSelection.setShot(null); sceneSelection.setWorkflow(false);
  studio.setWorkspace('shoot'); studio.setPreviewing(false); studio.select(clip.id); studio.setPlayhead(toSeconds(clip.start)); sceneSelection.setAgain(clip.id);
  filming.setOutput({ ...filming.output, seconds: Math.max(1, Math.min(30, Math.round(toSeconds(media.duration)))) }); if (media.camera) filming.apply(media.camera);
  studio.setMessage(`Filming ${media.name} again. Press record (R); the take you have now is kept.`);
}
export const ALL_STATES = Layers;
