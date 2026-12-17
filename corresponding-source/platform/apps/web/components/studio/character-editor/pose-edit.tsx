'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from 'react';
import { ArrowLeftRight, Bookmark, FlipHorizontal2, Pause, Play, Rewind, X } from 'lucide-react';
import {
  KeptPose,
  MAX_KEPT_POSES,
  POSE_FACES,
  READY_POSES,
  READY_POSE_LABEL,
  type CharacterRecipe,
  type FaceKey,
  type PoseFace,
  type ReadyPose,
} from '@genvr/contracts';
import { labClipPose, labMirror, labPoseControl, labPoseLimit, labStandPose, posedAt, readyPose, type LabPose } from '@genvr/runtime';
import type { CharacterEditor } from './use-character-editor';
import { NumberControl } from './body-measure';
import { Chip, Heading } from './skin-edit';

/**
 * Board A24: Moves › Pose. Ready poses with a strength and Mirror, joint handles on the avatar with exact angles,
 * Keep this frame (body, and the face too), a face track per move, speed and backwards. The state below is shared by
 * the Moves panel, the handles on the stage and the `avatar_studio` tool.
 */

export const FACE_LABEL: Record<PoseFace, string> = { neutral: 'Neutral', smile: 'Smile', angry: 'Angry', sad: 'Sad', surprised: 'Surprised', thinking: 'Thinking' };

/** A joint the stage shows a handle on: its bone(s), its sliders (exact angles) and what a drag changes. */
export interface PoseJoint {
  id: string;
  label: string;
  bones: string[];
  side: 'L' | 'R' | null;
  controls: Array<{ key: string; label: string }>;
  /** The slider an up/down drag changes (up is more) and the one a sideways drag changes. */
  drag: { y: string; x?: string };
}
const sided = (side: 'L' | 'R', name: string, bones: string[], controls: Array<[string, string]>, drag: { y: string; x?: string }): PoseJoint => ({
  id: `${side}.${name.toLowerCase().replace(/ /g, '-')}`,
  label: `${side === 'L' ? 'Left' : 'Right'} ${name}`,
  bones: bones.map((b) => `${side === 'L' ? 'Left' : 'Right'}${b}`),
  side,
  controls: controls.map(([key, label]) => ({ key: `${side}.${key}`, label })),
  drag: { y: `${side}.${drag.y}`, ...(drag.x ? { x: `${side}.${drag.x}` } : {}) },
});
export const POSE_JOINTS: PoseJoint[] = [
  { id: 'head', label: 'Head', bones: ['Head'], side: null, controls: [{ key: 'head.nod', label: 'Nod' }, { key: 'head.turn', label: 'Turn' }, { key: 'head.tilt', label: 'Tilt' }], drag: { y: 'head.nod', x: 'head.turn' } },
  { id: 'spine', label: 'Back', bones: ['Spine1', 'Spine2', 'Spine'], side: null, controls: [{ key: 'spine.bend', label: 'Bend' }, { key: 'spine.turn', label: 'Turn' }, { key: 'spine.side', label: 'Side' }], drag: { y: 'spine.bend', x: 'spine.turn' } },
  ...(['L', 'R'] as const).flatMap((side) => [
    sided(side, 'upper arm', ['Arm'], [['arm.up', 'Up'], ['arm.forward', 'Forward'], ['arm.twist', 'Twist']], { y: 'arm.up', x: 'arm.forward' }),
    sided(side, 'forearm', ['ForeArm'], [['elbow.bend', 'Bend'], ['elbow.twist', 'Twist']], { y: 'elbow.bend', x: 'elbow.twist' }),
    sided(side, 'hand', ['Hand'], [['wrist.bend', 'Bend'], ['wrist.side', 'Side'], ['hand.fist', 'Fist']], { y: 'wrist.bend', x: 'wrist.side' }),
    sided(side, 'thigh', ['UpLeg'], [['leg.forward', 'Forward'], ['leg.out', 'Out'], ['leg.twist', 'Twist']], { y: 'leg.forward', x: 'leg.out' }),
    sided(side, 'knee', ['Leg'], [['knee.bend', 'Bend']], { y: 'knee.bend' }),
    sided(side, 'foot', ['Foot'], [['ankle.bend', 'Toes down'], ['ankle.side', 'Sole in']], { y: 'ankle.bend', x: 'ankle.side' }),
  ]),
];
export const poseJoint = (id: string) => POSE_JOINTS.find((joint) => joint.id === id);

// ---- the shared state
export interface PoseState {
  view: 'moves' | 'pose';
  /** The pose before strength and mirror (a ready pose, or what the joints made). */
  base: LabPose | null;
  /** The pose on the body (null: the move plays, or a kept frame shows). */
  sliders: LabPose | null;
  ready: ReadyPose | null;
  strength: number;
  mirrored: boolean;
  joint: string | null;
  /** A kept pose shown on the body. */
  shown: string | null;
  /** Keep this frame keeps the face too. */
  faceToo: boolean;
  /** Sliders the joint law held back last time. */
  stopped: string[];
}
let state: PoseState = { view: 'moves', base: null, sliders: null, ready: null, strength: 1, mirrored: false, joint: null, shown: null, faceToo: true, stopped: [] };
const listeners = new Set<() => void>();
export const poseState = () => state;
export function setPoseState(change: Partial<PoseState>): void {
  state = { ...state, ...change };
  for (const listener of listeners) listener();
}
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const usePoseState = () => useSyncExternalStore(subscribe, poseState, poseState);

/** A ready pose on the body at the current strength and mirror. */
export function chooseReadyPose(id: ReadyPose): string[] {
  const base = readyPose(id);
  const made = posedAt(base, state.strength, state.mirrored);
  setPoseState({ view: 'pose', ready: id, base, sliders: made.pose, shown: null, stopped: made.stopped });
  return made.stopped;
}
export function setPoseStrength(strength: number): string[] {
  const base = state.base ?? state.sliders ?? labStandPose();
  const made = posedAt(base, strength, state.mirrored);
  setPoseState({ view: 'pose', base, strength: Math.max(0, Math.min(1.5, strength)), sliders: made.pose, shown: null, stopped: made.stopped });
  return made.stopped;
}
export function mirrorPose(): void {
  const now = state.sliders ?? labStandPose();
  setPoseState({ view: 'pose', sliders: labMirror(now), base: state.base ? labMirror(state.base) : null, mirrored: !state.mirrored, shown: null });
}
/** Joint angles (slider names, e.g. L.elbow.bend) inside the joint law; returns the sliders it held back. */
export function setJointAngles(values: Readonly<Record<string, number>>): string[] {
  for (const key of Object.keys(values)) if (!labPoseControl(key)) throw new Error(`"${key}" is not a joint angle. Ask pose for the names.`);
  const now = state.sliders ?? labStandPose();
  const limited = labPoseLimit(now, values);
  setPoseState({ view: 'pose', sliders: limited.pose, base: limited.pose, strength: 1, mirrored: false, ready: null, shown: null, stopped: limited.stopped });
  return limited.stopped;
}
/** Back to the playing move. */
export function releasePose(): void {
  setPoseState({ view: 'moves', sliders: null, base: null, ready: null, shown: null, joint: null, stopped: [] });
}

// ---- recipe helpers (the editor and the tool)
const newId = () => `pose-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
export const withKeptPose = (recipe: CharacterRecipe, pose: Omit<KeptPose, 'id'> & { id?: string }): CharacterRecipe => {
  if (recipe.poses.length >= MAX_KEPT_POSES) throw new Error(`A character keeps at most ${MAX_KEPT_POSES} poses; forget one first.`);
  const kept = KeptPose.parse({ ...pose, id: pose.id ?? newId() });
  return { ...recipe, poses: [...recipe.poses, kept] };
};
export const withoutPose = (recipe: CharacterRecipe, id: string): CharacterRecipe => ({ ...recipe, poses: recipe.poses.filter((pose) => pose.id !== id) });
export const withFaceTrack = (recipe: CharacterRecipe, move: string, keys: FaceKey[] | null): CharacterRecipe => {
  const faceTracks = { ...recipe.faceTracks };
  if (keys && keys.length) faceTracks[move] = [...keys].sort((a, b) => a.at - b.at).slice(0, 16);
  else delete faceTracks[move];
  return { ...recipe, faceTracks };
};
const nextName = (recipe: CharacterRecipe, stem: string) => {
  for (let n = 1; ; n++) {
    const name = n === 1 ? stem : `${stem} ${n}`;
    if (!recipe.poses.some((pose) => pose.name === name)) return name.slice(0, 60);
  }
};

/**
 * Keep this frame (in Moves) or Keep this pose (in Pose): what is on the body now, with the face when asked.
 * Returns the kept pose's id.
 */
export function keepNow(editor: CharacterEditor, options: { name?: string; face?: boolean } = {}): string {
  const stage = editor.stage.current;
  if (!stage) throw new Error('The Avatar tab has no stage yet.');
  const face = options.face ?? state.faceToo;
  const id = newId();
  if (state.view === 'pose' && state.sliders) {
    const shownFace = stage.keepFrame().face;
    editor.change((recipe) =>
      withKeptPose(recipe, { id, name: options.name ?? nextName(recipe, state.ready ? READY_POSE_LABEL[state.ready] : 'My pose'), sliders: state.sliders!, ...(face && shownFace !== 'neutral' ? { face: shownFace } : {}) }),
    );
    return id;
  }
  const now = stage.keepFrame();
  editor.change((recipe) =>
    withKeptPose(recipe, {
      id,
      name: options.name ?? nextName(recipe, now.move ? `${now.move} at ${now.time.toFixed(1)} s` : 'Kept frame'),
      frame: now.frame,
      ...(face && now.face !== 'neutral' ? { face: now.face } : {}),
      ...(now.move ? { from: { move: now.move, time: now.time } } : {}),
    }),
  );
  return id;
}
/** Shows a kept pose on the body (and its face). */
export function showKept(editor: CharacterEditor, id: string): void {
  const pose = editor.recipe.poses.find((one) => one.id === id);
  if (!pose) throw new Error(`No kept pose "${id}". Ask pose for the list.`);
  if (pose.sliders) setPoseState({ view: 'pose', sliders: { ...labStandPose(), ...pose.sliders }, base: { ...labStandPose(), ...pose.sliders }, ready: null, strength: 1, mirrored: false, shown: id, stopped: [] });
  else setPoseState({ view: 'pose', sliders: null, base: null, ready: null, shown: id, stopped: [] });
  editor.stage.current?.presentExpression(pose.face ?? 'neutral');
}

// ---- the stage: the pose on the body and the joint handles
export function PoseHandles({ editor }: { editor: CharacterEditor }) {
  const pose = usePoseState();
  const layer = useRef<HTMLDivElement>(null);
  const [dots, setDots] = useState<Array<{ id: string; x: number; y: number }>>([]);
  const drag = useRef<{ id: string; from: [number, number]; start: LabPose } | null>(null);
  const { stage, recipe } = editor;
  const keptFrame = pose.shown ? recipe.poses.find((one) => one.id === pose.shown)?.frame ?? null : null;
  // The pose (or the kept frame) on the body; back to the move when the Pose view closes.
  useEffect(() => {
    const now = stage.current;
    if (!now) return;
    if (pose.view === 'pose' && pose.sliders) now.setHeldPose(labClipPose(pose.sliders));
    else if (pose.view === 'pose' && keptFrame) now.setKeptFrame(keptFrame);
    else {
      now.setHeldPose(null);
      now.setKeptFrame(null);
    }
  }, [pose.view, pose.sliders, keptFrame, stage, editor.info?.ready, editor.info?.body]);
  useEffect(() => () => {
    stage.current?.setHeldPose(null);
    stage.current?.setKeptFrame(null);
  }, [stage]);
  useEffect(() => {
    if (pose.view !== 'pose') {
      setDots([]);
      return;
    }
    let frame = 0;
    const tick = () => {
      const now = stage.current;
      if (now) {
        const names = POSE_JOINTS.flatMap((joint) => joint.bones);
        const at = now.jointPositions(names);
        const found = POSE_JOINTS.flatMap((joint) => {
          const bone = joint.bones.find((name) => at[name]);
          return bone ? [{ id: joint.id, world: at[bone]! }] : [];
        });
        const placed = now.project(found.map((one) => one.world));
        setDots(found.flatMap((one, i) => (placed[i] ? [{ id: one.id, x: placed[i]![0], y: placed[i]![1] }] : [])));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [pose.view, stage]);
  if (pose.view !== 'pose' || !dots.length) return null;
  const at = (event: ReactPointerEvent): [number, number] => {
    const box = layer.current!.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  };
  const down = (event: ReactPointerEvent, id: string) => {
    event.stopPropagation();
    event.preventDefault();
    const start = state.sliders ?? labStandPose();
    if (!state.sliders) setPoseState({ sliders: start, base: start, shown: null });
    setPoseState({ joint: id });
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    drag.current = { id, from: at(event), start };
  };
  const move = (event: ReactPointerEvent) => {
    const now = drag.current;
    const joint = now ? poseJoint(now.id) : undefined;
    if (!now || !joint) return;
    const [x, y] = at(event);
    // Half a degree per pixel: up is more of the joint's main motion, sideways its second one (mirrored for the right side).
    const values: Record<string, number> = { [joint.drag.y]: (now.start[joint.drag.y] ?? 0) + (now.from[1] - y) * 0.5 };
    if (joint.drag.x) values[joint.drag.x] = (now.start[joint.drag.x] ?? 0) + (x - now.from[0]) * 0.5 * (joint.side === 'R' ? -1 : 1);
    const limited = labPoseLimit(now.start, values);
    setPoseState({ sliders: limited.pose, base: limited.pose, ready: null, strength: 1, mirrored: false, stopped: limited.stopped });
  };
  const up = () => {
    drag.current = null;
  };
  const chosen = pose.joint ? poseJoint(pose.joint) : undefined;
  const chosenDot = chosen ? dots.find((dot) => dot.id === chosen.id) : undefined;
  return (
    <div ref={layer} className="pointer-events-none absolute inset-0" onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {dots.map((dot) => {
        const joint = poseJoint(dot.id)!;
        const on = pose.joint === dot.id;
        return (
          <button key={dot.id} type="button" aria-label={`${joint.label}: drag to ${joint.controls[0]!.label.toLowerCase()}`} title={`${joint.label} · drag to ${joint.controls[0]!.label.toLowerCase()}`}
            onPointerDown={(event) => down(event, dot.id)} onPointerMove={move} onPointerUp={up}
            className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 transition-[width,height] ${on ? 'size-4 bg-paper ring-ink' : 'size-3 bg-ink/50 ring-paper/80 hover:size-4'}`}
            style={{ left: dot.x, top: dot.y }} />
        );
      })}
      {chosen && chosenDot ? (
        <p className="pointer-events-none absolute -translate-x-1/2 rounded-md bg-surface/90 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-ink shadow-sm" style={{ left: chosenDot.x, top: chosenDot.y + 14 }}>
          {chosen.label} · drag to {chosen.controls[0]!.label.toLowerCase()}
        </p>
      ) : null}
    </div>
  );
}

// ---- the Moves panel: Moves | Pose, and the playback bar under a playing move
export function MovesOrPose() {
  const pose = usePoseState();
  return (
    <div role="radiogroup" aria-label="Moves or pose" className="mb-2 flex gap-0.5 rounded-lg border border-ink/10 bg-ink/5 p-0.5 text-xs">
      {(['moves', 'pose'] as const).map((view) => (
        <button key={view} type="button" role="radio" aria-checked={pose.view === view}
          onClick={() => {
            if (view === 'moves') releasePose();
            else setPoseState({ view: 'pose' });
          }}
          className={`flex-1 rounded-md py-1 ${pose.view === view ? 'bg-paper font-semibold text-ink shadow-sm' : 'text-ink/60 hover:text-ink'}`}>
          {view === 'moves' ? 'Moves' : 'Pose'}
        </button>
      ))}
    </div>
  );
}

const SPEEDS = [0.25, 0.5, 1, 1.5, 2];

/** Under the playing move: play/pause, where it is, speed, backwards, Keep this frame, and the face track. */
export function PlaybackBar({ editor }: { editor: CharacterEditor }) {
  const pose = usePoseState();
  const [now, setNow] = useState({ move: null as string | null, speed: 1, reverse: false, paused: false, time: 0, duration: 0 });
  const [face, setFace] = useState<PoseFace>('smile');
  const [kept, setKept] = useState<string | null>(null);
  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const read = editor.stage.current?.playback();
      if (read) setNow((was) => (was.move === read.move && Math.abs(was.time - read.time) < 0.05 && was.paused === read.paused && was.speed === read.speed && was.reverse === read.reverse ? was : read));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [editor.stage]);
  useEffect(() => {
    if (!kept) return;
    const t = window.setTimeout(() => setKept(null), 2500);
    return () => window.clearTimeout(t);
  }, [kept]);
  const stage = editor.stage.current;
  if (!now.move || !stage) return null;
  const move = now.move;
  const track = editor.recipe.faceTracks[move] ?? [];
  const at = now.duration ? now.time / now.duration : 0;
  const setTrack = (keys: FaceKey[]) => editor.change((recipe) => withFaceTrack(recipe, move, keys));
  return (
    <div aria-label="Playback" className="mt-2 flex flex-col gap-2 rounded-xl bg-paper p-2 text-xs">
      <div className="flex items-center gap-1.5">
        <button type="button" aria-label={now.paused ? 'Play' : 'Pause'} title={now.paused ? 'Play (Space)' : 'Pause (Space)'} onClick={() => stage.setPaused(!now.paused)}
          className="inline-flex size-7 items-center justify-center rounded-md hover:bg-ink/10">
          {now.paused ? <Play className="size-4" /> : <Pause className="size-4" />}
        </button>
        <input type="range" aria-label="Where in the move" min={0} max={Math.max(0.01, now.duration)} step={0.01} value={now.time}
          onChange={(event) => { stage.setPaused(true); stage.setClipTime(Number(event.target.value)); }} className="min-w-0 flex-1 accent-current" />
        <span className="w-16 shrink-0 text-right text-[10px] text-ink/55 tabular-nums">{now.time.toFixed(1)} / {now.duration.toFixed(1)} s</span>
      </div>
      <div className="flex items-center gap-1.5">
        <span className="text-[11px] font-bold text-ink/50">Speed</span>
        <div role="radiogroup" aria-label="Speed" className="flex gap-0.5">
          {SPEEDS.map((speed) => <Chip key={speed} on={now.speed === speed} onClick={() => stage.setPlayback(speed, now.reverse)}>{speed}×</Chip>)}
        </div>
        <button type="button" aria-pressed={now.reverse} aria-label="Play backwards" title="Play backwards" onClick={() => stage.setPlayback(now.speed, !now.reverse)}
          className={`ml-auto inline-flex size-7 items-center justify-center rounded-md ${now.reverse ? 'bg-ink text-paper' : 'hover:bg-ink/10'}`}>
          <Rewind className="size-4" />
        </button>
      </div>
      <div className="flex items-center gap-1.5">
        <button type="button" onClick={() => setKept(keepNow(editor))} disabled={editor.recipe.poses.length >= MAX_KEPT_POSES}
          title="Keeps this moment of the move with the character (find it in Pose)" className="inline-flex items-center gap-1 rounded-md bg-ink px-2 py-1 font-semibold text-paper disabled:opacity-40">
          <Bookmark className="size-3.5" />Keep this frame
        </button>
        <div role="radiogroup" aria-label="Keep the face too" className="flex gap-0.5">
          <Chip on={pose.faceToo} onClick={() => setPoseState({ faceToo: true })} title="The body and the face shown now">Body + face</Chip>
          <Chip on={!pose.faceToo} onClick={() => setPoseState({ faceToo: false })} title="Only the body">Body</Chip>
        </div>
      </div>
      {kept ? <p role="status" className="text-[11px] text-ink/60">Kept. It is in Pose › My poses.</p> : null}
      <div className="flex flex-col gap-1 border-t border-ink/10 pt-2">
        <Heading extra={track.length ? <Chip on={false} onClick={() => setTrack([])} title="The face stays as it is during this move">Clear</Chip> : undefined}>Face during this move</Heading>
        <div aria-label="Face track" className="relative h-5 rounded-md bg-ink/5">
          {track.map((key, i) => (
            <button key={`${key.at}-${i}`} type="button" title={`${FACE_LABEL[key.face]} from ${Math.round(key.at * 100)}% · click to take away`} aria-label={`${FACE_LABEL[key.face]} at ${Math.round(key.at * 100)}%: take away`}
              onClick={() => setTrack(track.filter((_, j) => j !== i))}
              className="absolute top-0.5 -translate-x-1/2 rounded bg-ink px-1 text-[10px] leading-4 font-semibold text-paper hover:bg-ink/70" style={{ left: `${key.at * 100}%` }}>
              {FACE_LABEL[key.face].slice(0, 3)}
            </button>
          ))}
          <span aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-ink/60" style={{ left: `${at * 100}%` }} />
        </div>
        <div className="flex items-center gap-1.5">
          <select aria-label="Face" value={face} onChange={(event) => setFace(event.target.value as PoseFace)} className="rounded-md bg-ink/5 px-1.5 py-1 text-[11px]">
            {POSE_FACES.map((one) => <option key={one} value={one}>{FACE_LABEL[one]}</option>)}
          </select>
          <button type="button" disabled={track.length >= 16} onClick={() => setTrack([...track.filter((key) => Math.abs(key.at - at) > 0.01), { at: Math.round(at * 100) / 100, face }])}
            className="rounded-md bg-ink/5 px-2 py-1 font-semibold text-ink/70 hover:text-ink disabled:opacity-40" title="From here on in the move, this face">
            Add face here
          </button>
        </div>
      </div>
    </div>
  );
}

/** The Pose view: ready poses, strength, mirror, the chosen joint's exact angles, and the poses kept with the character. */
export function PoseView({ editor }: { editor: CharacterEditor }) {
  const pose = usePoseState();
  const joint = pose.joint ? poseJoint(pose.joint) : undefined;
  const sliders = pose.sliders;
  const kept = editor.recipe.poses;
  const shownFrame = pose.shown && !sliders ? kept.find((one) => one.id === pose.shown && one.frame) : undefined;
  return (
    <div className="flex flex-col gap-3 text-xs">
      <div className="flex flex-col gap-1.5">
        <Heading extra={<button type="button" aria-label="Mirror the pose" title="Mirror (left ↔ right)" onClick={mirrorPose} className={`inline-flex size-6 items-center justify-center rounded-md ${pose.mirrored ? 'bg-ink text-paper' : 'text-ink/60 hover:bg-ink/10 hover:text-ink'}`}><FlipHorizontal2 className="size-3.5" /></button>}>
          Ready poses
        </Heading>
        <div role="radiogroup" aria-label="Ready poses" className="grid grid-cols-3 gap-1">
          {READY_POSES.map((id) => (
            <button key={id} type="button" role="radio" aria-checked={pose.ready === id} onClick={() => chooseReadyPose(id)}
              className={`flex flex-col items-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold ${pose.ready === id ? 'bg-ink/10 text-ink ring-1 ring-ink/40' : 'text-ink/65 hover:bg-ink/5 hover:text-ink'}`}>
              <PosePicture id={id} />
              {READY_POSE_LABEL[id]}
            </button>
          ))}
        </div>
      </div>
      <NumberControl label="Pose strength" hint="0% stands, 100% is the pose" value={Math.round(pose.strength * 100)} unit="%" min={0} max={150} step={1}
        onChange={(v) => { setPoseStrength(v / 100); }}
        onType={(text) => {
          const v = parseFloat(text);
          if (!Number.isFinite(v)) return false;
          setPoseStrength(Math.max(0, Math.min(150, v)) / 100);
          return v < 0 || v > 150 ? 'end' : true;
        }}
        onReset={() => setPoseStrength(1)} />
      <div className="flex flex-col gap-1.5 border-t border-ink/10 pt-3">
        <Heading>{joint && !shownFrame ? joint.label : 'Drag a joint on the avatar'}</Heading>
        {shownFrame ? (
          <p className="text-[11px] text-ink/50">This frame was kept from {shownFrame.from ? `${shownFrame.from.move} at ${shownFrame.from.time.toFixed(1)} s` : 'a move'}. Drag a joint or choose a ready pose to start a new pose.</p>
        ) : joint ? (
          joint.controls.map((control) => {
            const range = labPoseControl(control.key)!;
            const value = Math.round(sliders?.[control.key] ?? labStandPose()[control.key] ?? 0);
            return (
              <NumberControl key={control.key} label={control.label} value={value} unit={range.unit === '%' ? '%' : '°'} min={range.min} max={range.max} step={1}
                onChange={(v) => setJointAngles({ [control.key]: v }).length > 0}
                onType={(text) => {
                  const v = parseFloat(text);
                  if (!Number.isFinite(v)) return false;
                  return setJointAngles({ [control.key]: v }).length ? 'end' : true;
                }}
                onReset={() => setJointAngles({ [control.key]: labStandPose()[control.key] ?? 0 })} />
            );
          })
        ) : (
          <p className="text-[11px] text-ink/50">Pick a dot on a joint and drag it, or choose a ready pose. Every joint stops where a body can go.</p>
        )}
        {pose.stopped.length ? <p role="status" className="text-[11px] text-amber-600">Stopped where a body can go.</p> : null}
      </div>
      <div className="flex flex-col gap-1 border-t border-ink/10 pt-3">
        <Heading extra={sliders ? <Chip on={false} onClick={() => keepNow(editor, { face: false })} title="Keeps this pose with the character">Keep this pose</Chip> : undefined}>My poses</Heading>
        {kept.length ? (
          kept.map((one) => (
            <div key={one.id} className={`flex items-center gap-1.5 rounded-md px-1.5 py-1 ${pose.shown === one.id ? 'bg-ink/10' : 'hover:bg-ink/5'}`}>
              <button type="button" onClick={() => showKept(editor, one.id)} className="flex min-w-0 flex-1 items-center gap-1.5 text-left" title={one.from ? `Kept from ${one.from.move} at ${one.from.time.toFixed(1)} s` : 'Kept from the pose'}>
                <Bookmark className="size-3.5 shrink-0 text-ink/50" />
                <span className="min-w-0 flex-1 truncate font-semibold">{one.name}</span>
                <span className="shrink-0 text-[10px] text-ink/45">{one.face ? `${FACE_LABEL[one.face]} face` : 'Body'}</span>
              </button>
              <button type="button" aria-label={`Forget ${one.name}`} title="Forget" onClick={() => { if (pose.shown === one.id) setPoseState({ shown: null }); editor.change((recipe) => withoutPose(recipe, one.id)); }}
                className="inline-flex size-6 items-center justify-center rounded-md text-ink/55 hover:bg-ink/10 hover:text-ink">
                <X className="size-3.5" />
              </button>
            </div>
          ))
        ) : (
          <p className="text-[11px] text-ink/50">Play a move and Keep this frame, or keep a pose made here.</p>
        )}
      </div>
      <button type="button" onClick={releasePose} className="inline-flex items-center justify-center gap-1 rounded-md bg-ink/5 py-1.5 font-semibold text-ink/70 hover:text-ink" title="The move plays again">
        <ArrowLeftRight className="size-3.5" />Back to the move
      </button>
    </div>
  );
}

/** A small stick figure of each ready pose. */
function PosePicture({ id }: { id: ReadyPose }) {
  const arms: Record<ReadyPose, string> = {
    'a-pose': 'M12 9 L6 15 M12 9 L18 15',
    't-pose': 'M12 9 L3 9 M12 9 L21 9',
    relaxed: 'M12 9 L9 17 M12 9 L15 17',
    stride: 'M12 9 L8 15 M12 9 L16 14',
    reach: 'M12 9 L9 17 M12 9 L17 2',
    wave: 'M12 9 L9 17 M12 9 L17 9 L17 3',
  };
  const legs = id === 'stride' ? 'M12 15 L8 22 M12 15 L16 22' : 'M12 15 L10 22 M12 15 L14 22';
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx={12} cy={5} r={2.2} />
      <path d={`M12 7.5 L12 15 ${arms[id]} ${legs}`} />
    </svg>
  );
}
