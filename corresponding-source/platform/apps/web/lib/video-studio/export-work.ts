import { fileTitle, filmLength, filmSettings, forExport, isSeries, partLabel, seasons, subtitleLines, toSeconds, toSrt, type FilmProject, type OutputSize } from '@genvr/film';
import type { Asset } from './model';
import { FilmRecorder, makesSound, render, type PlayControl } from './render';

/** One file to make: one episode, one chapter, or several chapters joined. `parts` are ids of parts; [null] is a work without parts. */
export interface ExportFile {
  name: string; parts: (string | null)[]; size: OutputSize; lang: string | null;
  /** Seconds of the part: a story part, the marked range or a shot. */
  piece?: { from: number; to: number } | undefined;
}
interface Source { partFilm(part?: string): Promise<{ project: FilmProject; assets: Asset[] }> }
export interface ExportOptions { captions: 'picture' | 'none'; srt?: boolean; signal: AbortSignal; control?: PlayControl; /** Seconds of the file that are ready. */ progress(seconds: number): void }

/** "Rima S1E3 wide", "Rima chapter 3", "Rima". */
export function partFileName(project: FilmProject, part: string | null): string {
  const title = (filmSettings(project).name || 'genvr-film').normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'film';
  if (!part) return fileTitle(filmSettings(project).name || 'genvr-film');
  const number = (project.episodes ?? []).findIndex((e) => e.id === part) + 1;
  if (!isSeries(project)) return `${title} ${partLabel(project, number).toLowerCase()}`;
  for (const row of seasons(project)) for (const p of row.parts) if (p.part.id === part) return `${title} S${row.season}E${p.inSeason}`;
  return title;
}

/** Makes one file. Chapters are drawn one after the other into it, each one read only when it is its turn. */
export async function makeFile(source: Source, canvas: HTMLCanvasElement, file: ExportFile, options: ExportOptions): Promise<{ video: Blob; srt: Blob | null }> {
  const { signal, control } = options, lines: { start: number; end: number; text: string }[] = [];
  canvas.width = file.size.width; canvas.height = file.size.height;
  const open = async (part: string | null) => {
    const now = await source.partFilm(part ?? undefined);
    // A chapter without this language keeps its picture and its other sound.
    const spoken = file.lang && now.project.tracks.some((t) => t.lang === file.lang) ? file.lang : undefined;
    return { ...now, film: forExport(now.project, { language: spoken, captions: options.captions }), spoken };
  };
  const captions = (project: FilmProject, lang: string | undefined, from: number, to: number, at: number) => {
    if (options.srt && lang) for (const l of subtitleLines(project, lang)) if (l.end > from && l.start < to) lines.push({ ...l, start: at + Math.max(0, l.start - from), end: at + Math.min(to, l.end) - from });
  };
  const text = () => lines.length ? new Blob([toSrt(lines)], { type: 'application/x-subrip' }) : null;
  if (file.parts.length === 1) {
    const { project, assets, film, spoken } = await open(file.parts[0]!), from = file.piece?.from ?? 0, to = file.piece?.to ?? toSeconds(filmLength(project));
    const video = await render(film, assets, canvas, signal, (s) => options.progress(s - from), true, from, undefined, file.piece, control ? { control } : {});
    if (!video) throw new Error('The renderer returned no file.');
    captions(project, spoken, from, to, 0); return { video, srt: text() };
  }
  let sound = false, at = 0; const parts: string[] = [];
  for (const part of file.parts) {
    const view = await open(part); if (!filmLength(view.project)) continue;
    parts.push(part!); sound ||= makesSound(view.film);
  }
  if (!parts.length) throw new Error('There is nothing filmed in these chapters yet.');
  const join = new FilmRecorder(canvas, sound);
  try {
    for (const part of parts) {
      const { project, assets, film, spoken } = await open(part), before = at, length = toSeconds(filmLength(project));
      await render(film, assets, canvas, signal, (s) => options.progress(before + s), true, 0, undefined, undefined, { join, ...(control ? { control } : {}) });
      captions(project, spoken, 0, length, before); at += length;
    }
    return { video: await join.finish(signal), srt: text() };
  } finally { await join.close(); }
}
