'use client';
import { useEffect, useRef, useState } from 'react';
import type { FilmCamera, FilmWorkspace } from '@genvr/contracts';
import {
  FilmSession, LIMITS, partAssets, partView, PointerFile, StepsFile, emptyFilm, mediaScreen, filmLength, fromSeconds, migrate, missingAssets, neededAssets, readFilmFile, toSeconds, writeFilmFile,
  type BatchResult, type BatchStep, type Media, type PictureMove, type RunResult,
} from '@genvr/film';
import { cueToSeconds, cueToTicks, validateCues, type Asset, type SceneCue } from './model';
import { backupOnce, moveToFolder, recordingOf, recordingsInFolder, storage } from './storage';
import { mediaDuration } from './render';
import { bakePicture } from './picture-shot';

/**
 * The Studio Filming project in this browser: a film (`@genvr/film`) edited only through its
 * command session, the recordings it shows, and the editor's view state.
 */
export function useVideoStudio(place: string, key: string | null, filmExample?: string | false) {
  const [, setVersion] = useState(0);
  const film = useRef<FilmSession>(null as unknown as FilmSession);
  if (!film.current) film.current = new FilmSession(emptyFilm(), () => crypto.randomUUID(), () => setVersion((n) => n + 1));
  const transport = useRef<{play():void;stop():void}|null>(null);
  const [filmPlaying,setFilmPlaying]=useState(false);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [open, setOpen] = useState(false), [mode, setMode] = useState<'gameplay' | 'production'>('production');
  const [rendering, updateRendering] = useState(false), [previewing, setPreviewing] = useState(false);
  const renderBusy = useRef(false);
  const setRendering = (value: boolean) => { renderBusy.current = value; updateRendering(value); };
  const [message, setMessage] = useState('Projects stay in this browser.');
  /** FILM-04: which panel arrangement Filming shows; remembered per browser. */
  const [workspace, updateWorkspace] = useState<FilmWorkspace>(() => {
    try {
      // `?tab=story` (the Publish page's link) opens the Story workspace.
      if (new URLSearchParams(window.location.search).get('tab') === 'story') return 'story';
      const saved = localStorage.getItem('genvr-film-workspace');
      return saved === 'edit' || saved === 'captions' || saved === 'sound' || saved === 'transitions' || saved === 'colour' || saved === 'story' ? saved : 'shoot';
    }
    catch { return 'shoot'; }
  });
  const setWorkspace = (next: FilmWorkspace) => {
    updateWorkspace(next);
    try { localStorage.setItem('genvr-film-workspace', next); } catch { /* Optional storage. */ }
  };
  /** The recording open in the Source monitor and its marked part (seconds of the recording). */
  const [source, setSource] = useState<{ media: string; in: number; out: number | null } | null>(null);
  const [guides, setGuides] = useState({ safe: false, thirds: false });
  /** Program shows the picture without Colour effects while held (FILM-07 before / after). */
  const [ungraded, setUngraded] = useState(false);
  /** Peak levels per sound lane while playing (FILM-08 meters). */
  const [levels, setLevels] = useState<Record<string, number>>({});
  /** A film replaced by Open is kept and can be restored (FILM pre-check). */
  const [previous, setPrevious] = useState(false);
  useEffect(() => {
    if (!key) return;
    let live = true;
    void storage(`${key}:before-open`).then((kept) => { if (live) setPrevious(!!kept); }).catch(() => {});
    return () => { live = false; };
  }, [key, filmExample]);
  const [ready, setReady] = useState(false);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [saveable, setSaveable] = useState(false);
  const activeKey = useRef(key); activeKey.current = key;
  const currentAssets = useRef(assets); currentAssets.current = assets;
  const saving = useRef(Promise.resolve());
  /** Every recording the saved film keeps; `assets` holds those that are read in (the open part's when they are files). */
  const known = useRef(new Set<string>());
  /** Sound files picked for a cue that is not saved yet; kept until the cue is saved or the page closes. */
  const pendingAudio = useRef(new Set<string>());
  const project = film.current.project;

  useEffect(() => {
    let cancelled = false; setReady(false); setLoadedKey(null); setSaveable(false); film.current.load(emptyFilm()); setAssets([]); known.current = new Set();
    if (!key) return;
    void storage(key).then(async (stored) => {
      if (cancelled) return;
      if (stored) {
        const loaded = migrate(stored.project, stored.plan);
        const inFolder = await recordingsInFolder(key).catch(() => new Set<string>()), missing = missingAssets(loaded, [...stored.assets.map((a) => a.id), ...inFolder]);
        // A file somebody moved out of the work's folder must not lock the film; a damaged browser save is never overwritten.
        const files = new Set(stored.ids?.filter((id) => !stored.assets.some((a) => a.id === id)));
        if (missing.some((id) => !files.has(id))) throw new Error(`${missing.length} saved recording(s) are missing.`);
        if (missing.length) setMessage(`${missing.length} recording(s) are not in the folder of this work. Put them back or record them again.`);
        if ((stored.project as { version?: number }).version === 1) {
          await backupOnce(key, stored);
          setMessage('Project moved to the track editor; the old save is kept as a backup.');
        }
        if (cancelled) return;
        known.current = new Set([...stored.assets.map((a) => a.id), ...stored.ids ?? []]);
        film.current.load(loaded); setAssets(stored.assets);
        void moveToFolder(key).catch(() => {});
      }
      if (!stored && filmExample) {
        try {
          const response = await fetch(filmExample);
          if (!response.ok) throw new Error('Example unavailable');
          const example = readFilmFile(new Uint8Array(await response.arrayBuffer()));
          if (cancelled) return;
          film.current.load(example.project);
          setAssets(example.assets.map(a => ({ id: a.id, blob: new Blob([a.bytes as BlobPart], { type: a.type }) })));
          setWorkspace('sound');
          setMessage('Example scene ready. Choose a language in Sound or Captions, then Play. Shoot opens your live world.');
        } catch { if (!cancelled) setMessage('Example could not load. Your empty film is ready to use.'); }
      }
      if (cancelled) return;
      setLoadedKey(key); setSaveable(true); setReady(true);
    }).catch((error) => {
      if (cancelled) return;
      setMessage(error instanceof Error && error.message.includes('damaged') ? `${error.message} Nothing was changed in the saved copy.`
        : 'Browser storage unavailable; keep this page open to retain shots.');
      setLoadedKey(key); setReady(true);
    });
    return () => { cancelled = true; };
  }, [key]);

  /** The recordings to keep: used by the film or by a step that undo or redo can bring back, and here or saved before. */
  const keep = () => {
    const { past, future } = film.current.history, seen = new Set([film.current.project, ...past.flatMap((s) => [s.before, s.after]), ...future.flatMap((s) => [s.before, s.after])]);
    const used = new Set([...seen].flatMap((p) => [...neededAssets(p)]));
    return [...new Set([...known.current, ...currentAssets.current.map((a) => a.id)])].filter((id) => used.has(id) || pendingAudio.current.has(id));
  };
  // Saved after every change; history stays in memory, so a crash loses the undo list, never an edit.
  useEffect(() => {
    if (!ready || !key || !saveable || loadedKey !== key) return;
    const value = { project, assets, ids: keep() };
    saving.current = saving.current.catch(() => {}).then(async () => {
      try { await storage(key, value); if (activeKey.current === key) for (const id of value.ids) known.current.add(id); }
      catch { if (activeKey.current === key) setMessage('Could not save locally. Download your shots before closing this page.'); }
    });
  }, [key, loadedKey, ready, saveable, project, assets]);

  // Media no longer used by the film or its undo history is dropped with the next save.
  useEffect(() => {
    const used = new Set(keep()), next = assets.filter((a) => used.has(a.id));
    if (next.length !== assets.length) { currentAssets.current = next; setAssets(next); }
  }, [project, assets]);

  /** Reads recordings that are files into the film; those of other parts are read only when something needs them. */
  const reading = useRef(new Map<string, Promise<void>>());
  const want = async (ids: Iterable<string>): Promise<void> => {
    const from = key; if (!from) return;
    await Promise.all([...ids].filter((id) => known.current.has(id) && !currentAssets.current.some((a) => a.id === id)).map((id) => {
      const work = reading.current.get(id) ?? recordingOf(from, id).then((blob) => {
        if (!blob || activeKey.current !== from || currentAssets.current.some((a) => a.id === id)) return;
        currentAssets.current = [...currentAssets.current, { id, blob }]; setAssets(currentAssets.current);
      }).catch(() => {}).finally(() => reading.current.delete(id));
      reading.current.set(id, work); return work;
    }));
  };
  const openPart = project.open;
  useEffect(() => { if (loadedKey === key && ready) void want(partAssets(film.current.project)); }, [loadedKey, ready, openPart, project.media, project.scenes]);
  // Recordings of a part that was closed leave memory again when they are files; the browser's own are only references.
  useEffect(() => {
    if (!openPart || !key || loadedKey !== key) return;
    void recordingsInFolder(key).then((inFolder) => {
      if (!inFolder.size || activeKey.current !== key) return;
      const mine = partAssets(film.current.project), next = currentAssets.current.filter((a) => mine.has(a.id) || !inFolder.has(a.id) || pendingAudio.current.has(a.id));
      for (const a of currentAssets.current) if (inFolder.has(a.id)) known.current.add(a.id);
      if (next.length !== currentAssets.current.length) { currentAssets.current = next; setAssets(next); }
    }).catch(() => {});
  }, [openPart]);
  /** The film with one part open and its recordings read, for export and pictures of a part that is not on the table. */
  const partFilm = async (part?: string) => {
    const view = part ? partView(film.current.project, part) : film.current.project;
    await want(partAssets(view));
    return { project: view, assets: currentAssets.current };
  };

  const loaded = () => ready && !!key && loadedKey === key && activeKey.current === key;
  const flush = async () => {
    if (!loaded() || !saveable || !key) return false;
    const value = { project: film.current.project, assets: currentAssets.current, ids: keep() };
    const write = saving.current.catch(() => {}).then(async () => { await storage(key, value); });
    saving.current = write;
    try { await write; return value.project === film.current.project && value.assets === currentAssets.current; }
    catch { setMessage('Could not save locally. Download your shots before closing this page.'); return false; }
  };
  const run = (id: string, args: unknown = {}): RunResult => {
    const result = film.current.run(id, args);
    if (!result.ok) setMessage(result.reason);
    return result;
  };
  const batch = (steps: BatchStep[], options?: { label?: string; atomic?: boolean }): BatchResult => {
    const result = film.current.batch(steps, options);
    if (!result.ok) setMessage(`Step ${result.failed.index + 1} (${result.failed.id}): ${result.failed.reason}`);
    return result;
  };
  /** Runs a command and throws its reason; for callers that report errors themselves. */
  const must = (id: string, args: unknown = {}) => {
    const result = film.current.run(id, args);
    if (!result.ok) throw new Error(result.reason);
    return result.result;
  };

  /** Adds or replaces a recording; returns its media id (FILM-C1: the shot then joins the recording scene). */
  const addRecording = (blob: Blob, seconds: number, camera: FilmCamera | null, replaceClip?: string, cues: SceneCue[] = [], hasSound = false): string | null => {
    if (!loaded()) throw new Error('Wait for your project to load before adding a shot.');
    const asset = crypto.randomUUID(), duration = fromSeconds(seconds);
    const kept = cues.map((c) => ({ ...c, end: Math.min(c.end, seconds) })).filter((c) => c.start < c.end).map(cueToTicks);
    const nextAssets = [...currentAssets.current, { id: asset, blob }];
    currentAssets.current = nextAssets; setAssets(nextAssets);
    const clip = replaceClip ? project.tracks.flatMap((t) => t.clips).find((c) => c.id === replaceClip) : undefined;
    if (clip?.type === 'media') {
      must('media.replace', { media: clip.media, asset, duration, camera, cues: kept, hasSound });
      setMessage('Selected shot re-recorded. Other clips kept their place.');
      setOpen(true); return clip.media;
    } else {
      const media: Media = { id: crypto.randomUUID(), kind: 'video', asset, name: `Shot ${project.media.length + 1}`, duration, camera, cues: kept, ...(hasSound ? { hasSound } : {}) };
      const placed = must('media.add', { media }) as string;
      must('select.set', { clips: [placed] });
      setMessage('Recording added to the timeline.');
      setOpen(true); return media.id;
    }
    setOpen(true); return null;
  };
  const addAudio = (blob: Blob): string => {
    if (!loaded() || blob.size > 20 * 1024 * 1024 || !blob.type.startsWith('audio/')) throw new Error('Choose an audio file up to 20 MB.');
    const id = crypto.randomUUID(), next = [...currentAssets.current, { id, blob }];
    pendingAudio.current.add(id);
    currentAssets.current = next; setAssets(next); return id;
  };

  /** Brings a sound file (music, ambience, a voice) into the film and places it at the playhead on a sound track (FILM-08). */
  const addSound = async (file: File) => {
    if (file.size > 20 * 1024 * 1024) throw new Error('Choose audio up to 20 MB.');
    if (!file.type.startsWith('audio/')) throw new Error('Choose a sound file (mp3, wav, ogg, m4a).');
    const seconds = await mediaDuration(file, new AbortController().signal);
    const asset = addAudio(file);
    const media: Media = { id: crypto.randomUUID(), kind: 'audio', asset, name: file.name.replace(/\.[^.]+$/, '').slice(0, 120) || 'Sound', duration: fromSeconds(seconds), camera: null, cues: [] };
    must('media.add', { media, place: 'none' });
    pendingAudio.current.delete(asset);
    const placed = film.current.run('clip.place', { media: media.id });
    setMessage(placed.ok ? `${media.name} placed on the sound track.` : `${media.name} added to Shots. ${placed.reason}`);
    if (!placed.ok) throw new Error(placed.reason);
    if (typeof placed.result === 'string') film.current.run('select.set', { clips: [placed.result] });
    setWorkspace('sound');
    return { media: media.id, clip: placed.result };
  };

  /**
   * A screen recording from Girru (FL7): the video and, when given, its pointer file (`*.pointer.json`) and steps file
   * (`*.steps.json`). The first recording of a film sets the video size from the device (upright phone: 9:16).
   * Then zooms are made from the clicks and, with a steps file, scenes, planned shots and English captions.
   * One undo step for the whole import.
   */
  /**
   * A picture shot (board FL4): the picture becomes a short silent shot with a slow camera move, placed at the end of
   * the film. With a scene it joins that scene; with a planned shot of it, it fills that planned shot. One undo step.
   */
  const addPictureShot = async (file: Blob, options: { name?: string; move?: PictureMove; seconds?: number; scene?: string; plan?: string; layer?: boolean; start?: number; track?: string } = {}) => {
    if (!loaded()) throw new Error('Wait for your project to load before adding a picture.');
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Choose a PNG, JPEG or WebP picture.');
    if (file.size > 20 * 1024 * 1024) throw new Error('Choose a picture up to 20 MB.');
    const move = options.move ?? 'in', seconds = Math.min(30, Math.max(1, options.seconds ?? 4));
    const scene = options.scene ? project.scenes?.find((s) => s.id === options.scene) : undefined;
    if (options.scene && !scene) throw new Error('Scene not found.');
    const planned = options.plan ? scene?.plan?.find((p) => p.id === options.plan) : undefined;
    if (options.plan && !planned) throw new Error('Planned shot not found.');
    const name = (options.name ?? planned?.name ?? (file instanceof File ? file.name.replace(/\.[^.]+$/, '') : '')).slice(0, 120) || 'Picture';
    // A layer goes above the film as it is and keeps its transparent parts; made into a shot it would stand on black.
    if (options.layer) {
      if (scene) throw new Error('A layer lies above the film and does not fill a scene; leave the scene out.');
      const asset = crypto.randomUUID(), next = [...currentAssets.current, { id: asset, blob: file }], length = Math.min(30, Math.max(0.01, options.seconds ?? 4));
      const media: Media = { id: crypto.randomUUID(), kind: 'image', asset, name, duration: fromSeconds(length), camera: null, cues: [] };
      currentAssets.current = next; setAssets(next);
      const placed = film.current.batch([{ id: 'media.add', args: { media, place: 'none' } },
        { id: 'layer.place', args: { media: media.id, duration: length, ...(options.start !== undefined ? { start: options.start } : {}), ...(options.track ? { track: options.track } : {}) } }],
      { label: `Layer ${name}`, atomic: true });
      if (!placed.ok) throw new Error(`Step ${placed.failed.index + 1} (${placed.failed.id}): ${placed.failed.reason}`);
      setMessage(`${name} added as a layer above the film.`);
      setOpen(true);
      return media.id;
    }
    if (options.seconds !== undefined && options.seconds < 1) throw new Error('A picture shot lasts at least 1 second.');
    setMessage('Making the picture shot…');
    const video = await bakePicture(file, move, seconds, project.size, new AbortController().signal);
    const picture = crypto.randomUUID(), asset = crypto.randomUUID();
    const next = [...currentAssets.current, { id: picture, blob: file }, { id: asset, blob: video }];
    currentAssets.current = next; setAssets(next);
    const media: Media = { id: crypto.randomUUID(), kind: 'video', asset, name, duration: fromSeconds(seconds), camera: null, cues: [], picture: { asset: picture, move } };
    const steps: BatchStep[] = [
      { id: 'media.add', args: { media } },
      ...(scene ? [{ id: 'scene.shot', args: { scene: scene.id, media: media.id } }] : []),
      ...(scene && planned ? [{ id: 'scene.plan.set', args: { scene: scene.id, plan: planned.id, shot: media.id } }] : []),
    ];
    const done = film.current.batch(steps, { label: `Picture shot ${name}`, atomic: true });
    if (!done.ok) throw new Error(`Step ${done.failed.index + 1} (${done.failed.id}): ${done.failed.reason}`);
    setMessage(`${name} added as a ${seconds} s picture shot${planned ? ` for “${planned.name}”` : scene ? ` in ${scene.name}` : ''}.`);
    setOpen(true);
    return media.id;
  };

  const addScreenRecording = async (files: File[]) => {
    if (!loaded()) throw new Error('Wait for your project to load before adding a recording.');
    const video = files.find((f) => f.type.startsWith('video/'));
    if (!video) throw new Error('Choose the video of the recording (and its .pointer.json and .steps.json files).');
    const readJson = async (file: File | undefined) => file ? JSON.parse(await file.text()) as unknown : undefined;
    const pointerRaw = await readJson(files.find((f) => /\.pointer\.json$/i.test(f.name)));
    const stepsRaw = await readJson(files.find((f) => /\.steps\.json$/i.test(f.name)));
    const pointer = pointerRaw === undefined ? undefined : PointerFile.safeParse(pointerRaw);
    const steps = stepsRaw === undefined ? undefined : StepsFile.safeParse(stepsRaw);
    const why = (r: { error: { issues: Array<{ message: string }> } }) => r.error.issues[0]?.message ?? '';
    if (pointer && !pointer.success) throw new Error(`The pointer file is not a Girru pointer file (v1). ${why(pointer)}`.trim());
    if (steps && !steps.success) throw new Error(`The steps file is not a Girru steps file (v1). ${why(steps)}`.trim());
    if (video.size > LIMITS.mediaBytes) throw new Error('A recording can be up to 2 GB; record a shorter part.');
    const seconds = await mediaDuration(video, new AbortController().signal);
    const probe = document.createElement('video'); probe.muted = true; const url = URL.createObjectURL(video);
    const size = await new Promise<{ w: number; h: number }>((ok) => { probe.onloadedmetadata = () => ok({ w: probe.videoWidth || 1920, h: probe.videoHeight || 1080 }); probe.onerror = () => ok({ w: 1920, h: 1080 }); probe.src = url; });
    URL.revokeObjectURL(url);
    const fallback = { kind: size.h > size.w ? 'phone' as const : 'laptop' as const, w: size.w, h: size.h, orientation: size.h > size.w ? 'portrait' as const : 'landscape' as const };
    const screen = mediaScreen(pointer?.success ? pointer.data : undefined, steps?.success ? steps.data : undefined, fallback, seconds);
    const asset = crypto.randomUUID(), next = [...currentAssets.current, { id: asset, blob: video }];
    currentAssets.current = next; setAssets(next);
    const media: Media = { id: crypto.randomUUID(), kind: 'video', asset, name: video.name.replace(/\.[^.]+$/, '').slice(0, 120) || 'Recording', duration: fromSeconds(seconds), camera: null, cues: [], screen };
    const first = !project.media.some((m) => m.kind === 'video');
    const upright = screen.device.orientation === 'portrait';
    const stepsList: BatchStep[] = [
      ...(first ? [{ id: 'project.size', args: upright ? { width: 1080, height: 1920 } : { width: 1920, height: 1080 } }] : []),
      { id: 'media.add', args: { media } },
      ...(screen.pointer.some((e) => e.kind === 'down') ? [{ id: 'screen.zoom.auto', args: { media: media.id } }] : []),
      ...(screen.steps.length ? [{ id: 'screen.steps.apply', args: { media: media.id } }] : []),
    ];
    const done = film.current.batch(stepsList, { label: `Add recording ${media.name}` });
    if (!done.ok) throw new Error(`Step ${done.failed.index + 1} (${done.failed.id}): ${done.failed.reason}`);
    setMessage(`${media.name} added${screen.steps.length ? ' with its scenes and captions' : ''}${screen.pointer.length ? ', zooms made from its clicks' : ''}.`);
    setOpen(true);
    return media.id;
  };

  /** A spoken voice for one language (FILM-12b): its sound file becomes that language's voice track, one undo step. */
  const addVoice = async (lang: string, name: string, blob: Blob, options: { start?: number; append?: boolean } = {}) => {
    const seconds = await mediaDuration(blob, new AbortController().signal);
    const asset = addAudio(blob);
    const media: Media = { id: crypto.randomUUID(), kind: 'audio', asset, name: name.slice(0, 120), duration: fromSeconds(Math.min(seconds, LIMITS.filmSeconds)), camera: null, cues: [] };
    const done = film.current.batch([{ id: 'media.add', args: { media, place: 'none' } }, { id: 'voice.set', args: { lang, name: name.slice(0, 40), media: media.id, ...options } }], { label: `Voice: ${name}` });
    if (!done.ok) throw new Error(done.failed.reason);
    pendingAudio.current.delete(asset);
  };

  /** An actor's voice from a live take (FILM-11): on the actor's own sound track from `start` (film seconds), one undo step. */
  const addActorVoice = async (name: string, blob: Blob, start: number) => {
    const seconds = await mediaDuration(blob, new AbortController().signal);
    const asset = addAudio(blob);
    const media: Media = { id: crypto.randomUUID(), kind: 'audio', asset, name: `${name} (voice)`.slice(0, 120), duration: fromSeconds(Math.min(seconds, LIMITS.filmSeconds)), camera: null, cues: [] };
    const done = film.current.batch([{ id: 'media.add', args: { media, place: 'none' } }, { id: 'actor.voice', args: { media: media.id, name: name.slice(0, 40), start: Math.max(0, start) } }], { label: `Voice of ${name}` });
    if (!done.ok) throw new Error(done.failed.reason);
    pendingAudio.current.delete(asset);
  };

  /** Draft cues for the next recording, in seconds. */
  const plan = project.draft.map(cueToSeconds);
  const setPlan = (value: SceneCue[] | ((previous: SceneCue[]) => SceneCue[])) => {
    const next = typeof value === 'function' ? value(film.current.project.draft.map(cueToSeconds)) : value;
    validateCues(next, LIMITS.takeSeconds);
    must('cues.set', { cues: next });
    for (const cue of next) if (cue.audio) pendingAudio.current.delete(cue.audio);
  };

  /** Downloads the film and its recordings as one `.genvrfilm` file. */
  const downloadFile = async () => {
    await want(neededAssets(project));
    const all = currentAssets.current;
    if (all.reduce((n, a) => n + a.blob.size, 0) > LIMITS.fileBytes) throw new Error('This work is too large for one project file. Export its chapters or episodes as videos; its recordings stay in its folder.');
    const files = await Promise.all(all.filter((a) => neededAssets(project).has(a.id))
      .map(async (a) => ({ id: a.id, type: a.blob.type, bytes: new Uint8Array(await a.blob.arrayBuffer()) })));
    const data = writeFilmFile(project, files);
    const url = URL.createObjectURL(new Blob([data as BlobPart], { type: 'application/octet-stream' })), link = document.createElement('a');
    link.href = url; link.download = `${place}.genvrfilm`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    setMessage('Project file downloaded.');
  };
  /**
   * Opens a `.genvrfilm` file in place of the current film. Loading clears the undo list and the
   * save replaces the stored film, so the current film and its recordings are first kept under their
   * own key in this browser; `restorePrevious` brings them back.
   */
  const openFile = async (file: File) => {
    if (!loaded() || !key) throw new Error('Wait for your project to load.');
    if (file.size > LIMITS.fileBytes + 64 * 1024 * 1024) throw new Error('That project file is too large to open.');
    const { project: opened, assets: files } = readFilmFile(new Uint8Array(await file.arrayBuffer()));
    await storage(`${key}:before-open`, { project: film.current.project, assets: currentAssets.current, ids: [...known.current, ...currentAssets.current.map((a) => a.id)].filter((id, i, all) => all.indexOf(id) === i && neededAssets(film.current.project).has(id)) });
    setPrevious(true);
    const nextAssets = files.map((a) => ({ id: a.id, blob: new Blob([a.bytes as BlobPart], { type: a.type }) }));
    setAssets(nextAssets); currentAssets.current = nextAssets; film.current.load(opened);
    setMessage(`Opened ${file.name}. Your previous film is kept; Restore brings it back.`);
  };
  /** Brings back the film that was open before the last `openFile` (it is kept until the next open). */
  const restorePrevious = async () => {
    if (!loaded() || !key) throw new Error('Wait for your project to load.');
    const kept = await storage(`${key}:before-open`);
    if (!kept) { setPrevious(false); throw new Error('There is no previous film to restore.'); }
    const restored = migrate(kept.project);
    for (const id of kept.ids ?? []) known.current.add(id);
    setAssets(kept.assets); currentAssets.current = kept.assets; film.current.load(restored);
    setPrevious(false); setMessage('Previous film restored.');
  };

  const selection = film.current.state.selection;
  return {
    want, partFilm,
    transport, filmPlaying, setFilmPlaying,
    identity: key, film: film.current, project, assets, length: toSeconds(filmLength(project)),
    selection, selected: selection.length === 1 ? selection[0]! : null,
    select: (clip: string | null) => { film.current.run('select.set', { clips: clip ? [clip] : [] }); },
    playhead: toSeconds(film.current.state.playhead),
    setPlayhead: (seconds: number) => { film.current.run('playhead.set', { at: Math.max(0, seconds) }); },
    workspace, setWorkspace, source, setSource, guides, setGuides, ungraded, setUngraded, levels, setLevels,
    run, batch, must, open, setOpen, mode, setMode, plan, setPlan, rendering, setRendering, previewing, setPreviewing,
    snapshot: () => ({ project: film.current.project, assets: currentAssets.current }), isRendering: () => renderBusy.current,
    addRecording, addPictureShot, addScreenRecording, addAudio, addSound, addVoice, addActorVoice, downloadFile, openFile, restorePrevious, previous, message, setMessage, ready, flush,
    undoLabel: film.current.history.undoLabel, redoLabel: film.current.history.redoLabel,
  };
}
export type VideoStudio = ReturnType<typeof useVideoStudio>;
