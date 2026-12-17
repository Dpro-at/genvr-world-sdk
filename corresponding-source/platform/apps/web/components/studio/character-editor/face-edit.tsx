'use client';

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Eye, Move, Pin, Play, Plus, RotateCcw, RotateCw, Scaling, ScanFace } from 'lucide-react';
import {
  FACE_EXPRESSIONS,
  FACE_EXPRESSION_NAMES,
  FACE_LANDMARK_NAMES,
  FACE_PARTS,
  expressionWeights,
  textMouthCues,
  type FaceExpression,
  type FaceFeature,
  type FacePoint,
} from '@genvr/contracts';
import type { EXPRESSIONS } from '@genvr/assistant';
import { findBody } from '@genvr/core-library';
import type { CharacterEditor } from './use-character-editor';
import { NumberControl } from './body-measure';
import { FACE_LABEL, FaceFromPhoto, HairChoices } from './character-controls';
import { facePointLabel, facePointOf, newPointId, withFacePoint, withoutFacePoint } from './face-points';
import { SkinView } from './skin-edit';

/**
 * The Face tab (boards A35–A37): Shape (regions and their controls, ready face shapes), Points (named points on the
 * stage to move, turn and scale, with both sides and pins) and Expressions (nine expressions with a strength, the
 * eyes, a blink and a typed line). Agents do the same with avatar_studio face actions.
 */

export type FaceTool = 'move' | 'turn' | 'size';
export interface FaceMode {
  /** The Points view is open: dots on the face, clip held still. */
  on: boolean;
  selected: string;
  /** Which side of a both-sided point was picked (1 as saved, -1 its mirror). */
  side: 1 | -1;
  tool: FaceTool;
  show: boolean;
  /** New points get a mirror on the other side. */
  both: boolean;
  /** The next click on the face places a new point. */
  adding: boolean;
}
let faceMode: FaceMode = { on: false, selected: 'noseTip', side: 1, tool: 'move', show: true, both: true, adding: false };
const modeListeners = new Set<(mode: FaceMode) => void>();
export function setFaceMode(part: Partial<FaceMode>) {
  faceMode = { ...faceMode, ...part };
  for (const listener of modeListeners) listener(faceMode);
}
export function useFaceMode(): FaceMode {
  const [mode, setMode] = useState(faceMode);
  useEffect(() => {
    modeListeners.add(setMode);
    setMode(faceMode);
    return () => {
      modeListeners.delete(setMode);
    };
  }, []);
  return mode;
}

const TOOLS: ReadonlyArray<{ id: FaceTool; label: string; key: string; icon: typeof Move; hint: string }> = [
  { id: 'move', label: 'Move', key: 'W', icon: Move, hint: 'Drag a point to move it · Shift drags it out of or into the face' },
  { id: 'turn', label: 'Turn', key: 'E', icon: RotateCw, hint: 'Drag a point sideways to turn the skin around it' },
  { id: 'size', label: 'Size', key: 'R', icon: Scaling, hint: 'Drag a point up or down to make the skin around it bigger or smaller' },
];

/** The dots of the face points over the stage (Points view): drag, Shift = depth, Alt-click pins, Ctrl-click resets. */
export function FaceOverlay({ editor }: { editor: CharacterEditor }) {
  const mode = useFaceMode();
  const layer = useRef<HTMLDivElement>(null);
  const [dots, setDots] = useState<Array<{ id: string; side: 1 | -1; pinned: boolean; x: number; y: number; world: [number, number, number] }>>([]);
  const drag = useRef<{ id: string; side: 1 | -1; from: [number, number]; world: [number, number, number]; start: FacePoint } | null>(null);
  const { stage } = editor;
  // The named points are drawn while the view is open; the clip holds still so the face does not move under the mouse.
  useEffect(() => {
    const now = stage.current;
    if (!now) return;
    now.setFaceMarks(mode.on && mode.show);
    now.setPaused(mode.on);
    return () => {
      now.setFaceMarks(false);
      now.setPaused(false);
    };
  }, [mode.on, mode.show, stage, editor.info?.ready]);
  useEffect(() => {
    if (!mode.on || !mode.show) {
      setDots([]);
      return;
    }
    let frame = 0;
    const tick = () => {
      const now = stage.current;
      const found = now?.facePoints();
      if (now && found) {
        const placed = now.project(found.points.map((point) => point.world));
        setDots(found.points.flatMap((point, i) => (placed[i] ? [{ ...point, x: placed[i]![0], y: placed[i]![1] }] : [])));
      } else setDots([]);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [mode.on, mode.show, stage]);
  // Keys of board A36: W move, E turn, R size, Esc stops placing a point.
  useEffect(() => {
    if (!mode.on) return;
    const key = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement | null)?.closest('input, textarea, select, [contenteditable]')) return;
      const tool = TOOLS.find((one) => one.key.toLowerCase() === event.key.toLowerCase());
      if (tool && !event.metaKey && !event.ctrlKey) setFaceMode({ tool: tool.id });
      if (event.key === 'Escape') setFaceMode({ adding: false });
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [mode.on]);
  if (!mode.on) return null;
  const at = (event: ReactPointerEvent): [number, number] => {
    const box = layer.current!.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  };
  const down = (event: ReactPointerEvent, dot: (typeof dots)[number]) => {
    event.stopPropagation();
    event.preventDefault();
    const start = facePointOf(editor.recipe, dot.id);
    if (!start) return;
    if (event.altKey) {
      editor.change((recipe) => withFacePoint(recipe, { ...start, pinned: !start.pinned }));
      return;
    }
    if (event.ctrlKey || event.metaKey) {
      editor.change((recipe) => withoutFacePoint(recipe, dot.id));
      return;
    }
    setFaceMode({ selected: dot.id, side: dot.side });
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    drag.current = { id: dot.id, side: dot.side, from: at(event), world: dot.world, start };
  };
  const move = (event: ReactPointerEvent) => {
    const now = drag.current;
    const current = stage.current;
    if (!now || !current) return;
    const to = at(event);
    const { start, side } = now;
    let next: FacePoint = start;
    if (faceMode.tool === 'move') {
      const d = current.faceDrag(now.world, now.from, to, event.shiftKey);
      next = { ...start, move: [start.move[0] + d[0] * side, start.move[1] + d[1], start.move[2] + d[2]] };
    } else if (faceMode.tool === 'turn') next = { ...start, turn: start.turn + (to[0] - now.from[0]) * 0.4 * side };
    else next = { ...start, size: start.size * (1 - (to[1] - now.from[1]) * 0.004) };
    try {
      editor.change((recipe) => withFacePoint(recipe, next));
    } catch {
      // Full: the drag stops changing the face; the Points view says why.
    }
  };
  const place = (event: ReactPointerEvent) => {
    if (!faceMode.adding) return;
    const spot = stage.current?.faceSpot(...at(event));
    setFaceMode({ adding: false });
    if (!spot) return;
    const id = newPointId(editor.recipe);
    try {
      editor.change((recipe) =>
        withFacePoint(recipe, { id, u: spot.u, v: spot.v, move: [0, 0.0001, 0], turn: 0, size: 1, reach: 0.08, pinned: false, both: faceMode.both && Math.abs(spot.u) > 0.05 }),
      );
      setFaceMode({ selected: id, side: 1 });
    } catch {
      // Full: nothing placed.
    }
  };
  return (
    <div
      ref={layer}
      aria-label="Face points"
      className={`absolute inset-0 ${mode.adding ? 'cursor-crosshair' : 'pointer-events-none'}`}
      onPointerDown={mode.adding ? place : undefined}
    >
      {dots.map((dot) => {
        const chosen = dot.id === mode.selected && dot.side === mode.side;
        return (
          <button
            key={`${dot.id}:${dot.side}`}
            type="button"
            aria-label={`${facePointLabel(dot.id)}${dot.side < 0 ? ' (other side)' : ''}`}
            title={`${facePointLabel(dot.id)} · drag · Shift depth · Alt-click pins · Ctrl-click resets`}
            onPointerDown={(event) => down(event, dot)}
            onPointerMove={move}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            style={{ left: dot.x, top: dot.y }}
            className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ${
              chosen ? 'size-3.5 bg-amber-400 ring-paper' : dot.pinned ? 'size-3 bg-ink ring-amber-400' : 'size-2.5 bg-teal-300/90 ring-ink/40 hover:bg-amber-300'
            }`}
          />
        );
      })}
      {mode.adding ? (
        <p className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-surface px-3 py-1 text-xs font-semibold shadow ring-1 ring-ink/10">
          Click on the face to place a point · Esc stops
        </p>
      ) : null}
    </div>
  );
}

const REGIONS: ReadonlyArray<{ id: string; label: string; features: readonly FaceFeature[] }> = [
  { id: 'head', label: 'Head', features: FACE_PARTS.head },
  { id: 'brows', label: 'Brows', features: FACE_PARTS.brows },
  { id: 'eyes', label: 'Eyes', features: FACE_PARTS.eyes },
  { id: 'nose', label: 'Nose', features: FACE_PARTS.nose },
  { id: 'lips', label: 'Lips', features: FACE_PARTS.mouth },
  { id: 'cheeks', label: 'Cheeks', features: FACE_PARTS.cheeks },
  { id: 'chin', label: 'Chin', features: ['chinWidth', 'chinHeight', 'chinForward'] },
  { id: 'jaw', label: 'Jaw', features: ['jawWidth'] },
];
/** Ready face shapes (board A35): a start the person tunes further. */
export const FACE_SHAPES: Record<'soft' | 'strong' | 'round', { label: string; face: Partial<Record<FaceFeature, number>> }> = {
  soft: { label: 'Soft', face: { cheekVolume: 0.35, jawWidth: -0.3, chinWidth: -0.2, noseSize: -0.2, browAngle: -0.15 } },
  strong: { label: 'Strong', face: { jawWidth: 0.45, chinWidth: 0.3, cheekBones: 0.4, browHeight: -0.2, noseBridge: 0.3 } },
  round: { label: 'Round', face: { cheekVolume: 0.5, headWidth: 0.25, chinHeight: -0.25, jawWidth: 0.2, eyeSize: 0.15 } },
};

const chip = (on: boolean) =>
  `rounded-lg px-2 py-1.5 text-xs font-bold transition ${on ? 'bg-ink text-paper' : 'text-ink/70 ring-1 ring-ink/15 hover:text-ink'}`;

function percentInput(text: string, current: number): number | null {
  const clean = text.trim().replace(/%$/, '');
  if (/^[+-]\d/.test(clean) && current !== null) return current + Number(clean);
  const value = Number(clean);
  return Number.isFinite(value) ? value : null;
}

function ShapeView({ editor, canShape, generated }: { editor: CharacterEditor; canShape: boolean; generated: boolean }) {
  const [region, setRegion] = useState('nose');
  const face = editor.recipe.shape.face;
  if (!canShape && !generated)
    return <p className="text-xs text-ink/60">This body has no face to shape. Its face is a picture; try Expressions.</p>;
  const set = (feature: FaceFeature, value: number) =>
    editor.change((recipe) => {
      const next = { ...recipe.shape.face };
      if (Math.abs(value) < 0.005) delete next[feature];
      else next[feature] = Math.max(-1, Math.min(1, value));
      return { ...recipe, shape: { ...recipe.shape, face: next } };
    });
  const chosen = REGIONS.find((one) => one.id === region)!;
  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-1.5">
        <span className="flex-1 text-[10px] font-semibold uppercase tracking-wide text-ink/50">Face shapes</span>
        {(Object.entries(FACE_SHAPES) as Array<[keyof typeof FACE_SHAPES, (typeof FACE_SHAPES)[keyof typeof FACE_SHAPES]]>).map(([id, shape]) => (
          <button key={id} type="button" className={chip(false)} title={`Start from a ${shape.label.toLowerCase()} face`}
            onClick={() => editor.change((recipe) => ({ ...recipe, shape: { ...recipe.shape, face: { ...shape.face } } }))}>
            {shape.label}
          </button>
        ))}
      </div>
      {generated ? <FaceFromPhoto editor={editor} /> : null}
      <div role="tablist" aria-label="Face regions" className="grid grid-cols-4 gap-1">
        {REGIONS.map((one) => (
          <button key={one.id} type="button" role="tab" aria-selected={region === one.id} className={chip(region === one.id)}
            onClick={() => { setRegion(one.id); editor.stage.current?.focusFace(); }}>
            {one.label}
          </button>
        ))}
      </div>
      <div className="space-y-1">
        {chosen.features.map((feature) => {
          const value = Math.round((face[feature] ?? 0) * 100);
          return (
            <NumberControl
              key={feature}
              label={FACE_LABEL[feature].label}
              hint={FACE_LABEL[feature].title}
              value={value}
              unit="%"
              min={-100}
              max={100}
              step={1}
              onChange={(next) => set(feature, next / 100)}
              onType={(text) => {
                const next = percentInput(text, value);
                if (next === null) return false;
                set(feature, next / 100);
                return Math.abs(next) > 100 ? 'end' : true;
              }}
              onReset={() => set(feature, 0)}
            />
          );
        })}
      </div>
      <div className="flex justify-end">
        <button type="button" className={chip(false)} onClick={() => editor.change((recipe) => ({ ...recipe, shape: { ...recipe.shape, face: {} } }))}>
          <RotateCcw className="mr-1 inline size-3.5" />Reset face shape
        </button>
      </div>
      {generated ? <HairChoices editor={editor} /> : null}
    </div>
  );
}

function PointsView({ editor, canShape }: { editor: CharacterEditor; canShape: boolean }) {
  const mode = useFaceMode();
  const [problem, setProblem] = useState('');
  useEffect(() => {
    setFaceMode({ on: canShape });
    if (canShape) editor.stage.current?.focusFace();
    return () => setFaceMode({ on: false, adding: false });
  }, [canShape, editor.stage]);
  if (!canShape) return <p className="text-xs text-ink/60">Points need a body with a modelled face (for example an imported character).</p>;
  const own = editor.recipe.shape.facePoints.filter((point) => !FACE_LANDMARK_NAMES.includes(point.id as never)).map((point) => point.id);
  const list = [...FACE_LANDMARK_NAMES, ...own];
  const point = facePointOf(editor.recipe, mode.selected) ?? facePointOf(editor.recipe, 'noseTip')!;
  const unit = (editor.stage.current?.facePoints()?.frame.height ?? 0.25) * 1000;
  const put = (next: FacePoint) => {
    try {
      editor.change((recipe) => withFacePoint(recipe, next));
      setProblem('');
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'The point could not change.');
    }
  };
  const mm = (axis: 0 | 1 | 2, label: string, hint: string) => {
    const value = Math.round(point.move[axis] * unit * 10) / 10;
    const limit = Math.round(0.3 * unit);
    const send = (next: number) => {
      const move = [...point.move] as [number, number, number];
      move[axis] = next / unit;
      put({ ...point, move });
    };
    return (
      <NumberControl label={label} hint={hint} value={value} unit="mm" min={-limit} max={limit} step={0.5}
        onChange={send} onType={(text) => { const next = percentInput(text.replace(/mm$/, ''), value); if (next === null) return false; send(next); return Math.abs(next) > limit ? 'end' : true; }}
        onReset={() => send(0)} />
    );
  };
  return (
    <div className="space-y-2.5">
      <div role="radiogroup" aria-label="Point tool" className="flex gap-0.5 rounded-lg border border-ink/10 bg-ink/5 p-0.5 text-xs">
        {TOOLS.map((tool) => (
          <button key={tool.id} type="button" role="radio" aria-checked={mode.tool === tool.id} title={`${tool.hint} (${tool.key})`} onClick={() => setFaceMode({ tool: tool.id })}
            className={`flex flex-1 items-center justify-center gap-1 rounded-md py-1 ${mode.tool === tool.id ? 'bg-paper font-semibold text-ink shadow-sm' : 'text-ink/60 hover:text-ink'}`}>
            <tool.icon className="size-3.5" />{tool.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-ink/75">
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={point.both} onChange={(event) => put({ ...point, both: event.target.checked })} />Both sides</label>
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={mode.show} onChange={(event) => setFaceMode({ show: event.target.checked })} />Show points</label>
      </div>
      <div className="flex items-center gap-1.5">
        <select aria-label="Face point" value={point.id} onChange={(event) => setFaceMode({ selected: event.target.value, side: 1 })}
          className="min-w-0 flex-1 rounded-md border border-ink/10 bg-paper px-1.5 py-1.5 text-xs font-semibold outline-none">
          {list.map((id, i) => <option key={id} value={id}>{facePointLabel(id)} · point {i + 1} of {list.length}</option>)}
        </select>
        <button type="button" className={chip(mode.adding)} title="Add a point: click on the face" onClick={() => setFaceMode({ adding: !mode.adding, both: point.both })}><Plus className="size-3.5" /></button>
        <button type="button" className={chip(point.pinned)} aria-pressed={point.pinned} title="Pin: hold the skin here still" onClick={() => put({ ...point, pinned: !point.pinned })}><Pin className="size-3.5" /></button>
        <button type="button" className={chip(false)} title={own.includes(point.id) ? 'Remove this point' : 'Put this point back'}
          onClick={() => { editor.change((recipe) => withoutFacePoint(recipe, point.id)); if (own.includes(point.id)) setFaceMode({ selected: 'noseTip', side: 1 }); }}>
          <RotateCcw className="size-3.5" />
        </button>
      </div>
      <p className="text-[11px] text-ink/55">Drag a point · Shift = depth · Ctrl-click resets · Alt-click pins</p>
      <div className="space-y-1">
        {mm(0, 'Across', 'Toward the outside of the face (both sides mirror)')}
        {mm(1, 'Up / down', 'Up the face')}
        {mm(2, 'Depth', 'Out of the face')}
        <NumberControl label="Turn" hint="Turns the skin around the point" value={Math.round(point.turn)} unit="°" min={-45} max={45} step={1}
          onChange={(next) => put({ ...point, turn: next })} onType={(text) => { const next = percentInput(text.replace(/°$/, ''), point.turn); if (next === null) return false; put({ ...point, turn: next }); return true; }}
          onReset={() => put({ ...point, turn: 0 })} />
        <NumberControl label="Size" hint="Makes the skin around the point bigger or smaller" value={Math.round(point.size * 100)} unit="%" min={50} max={160} step={1}
          onChange={(next) => put({ ...point, size: next / 100 })} onType={(text) => { const next = percentInput(text, point.size * 100); if (next === null) return false; put({ ...point, size: next / 100 }); return true; }}
          onReset={() => put({ ...point, size: 1 })} />
        <NumberControl label="Reach" hint="How far over the skin the change goes" value={Math.round(point.reach * unit)} unit="mm" min={Math.round(0.02 * unit)} max={Math.round(0.6 * unit)} step={1}
          onChange={(next) => put({ ...point, reach: next / unit })} onType={(text) => { const next = percentInput(text.replace(/mm$/, ''), point.reach * unit); if (next === null) return false; put({ ...point, reach: next / unit }); return true; }}
          onReset={() => put({ ...point, reach: 0.09 })} />
      </div>
      {problem ? <p role="alert" className="text-xs text-red-600">{problem}</p> : null}
    </div>
  );
}

/** Expressions on bodies without face shapes (our generated body, block and screen faces). */
const SIMPLE_EXPRESSION: Record<FaceExpression, (typeof EXPRESSIONS)[number]> = {
  neutral: 'neutral', smile: 'smile', laugh: 'smile', surprise: 'surprised', frown: 'angry', question: 'thinking', concern: 'sad', blink: 'neutral', teeth: 'smile',
};

function ExpressionsView({ editor }: { editor: CharacterEditor }) {
  const [expression, setExpression] = useState<FaceExpression>('smile');
  const [strength, setStrength] = useState(70);
  const [gaze, setGaze] = useState<[number, number]>([0, 0]);
  const [eyes, setEyes] = useState<'still' | 'natural' | 'follow'>('natural');
  const [line, setLine] = useState('Hello, nice to meet you.');
  const blinkAt = useRef(-1);
  const hasShapes = (editor.info?.contract?.arkit ?? 0) > 0;
  const live = useRef({ expression, strength, gaze, eyes });
  live.current = { expression, strength, gaze, eyes };
  const { stage } = editor;
  useEffect(() => {
    if (!hasShapes) {
      stage.current?.presentExpression(SIMPLE_EXPRESSION[expression]);
      return;
    }
    let frame = 0, wander: [number, number] = [0, 0], nextLook = 0, nextBlink = performance.now() + 2500;
    const pointer: [number, number] = [0, 0];
    const follow = (event: PointerEvent) => {
      pointer[0] = (event.clientX / window.innerWidth) * 2 - 1;
      pointer[1] = -((event.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', follow);
    const tick = (now: number) => {
      const { expression: shown, strength: amount, gaze: look, eyes: moving } = live.current;
      if (moving === 'natural') {
        if (now > nextLook) { wander = [(Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.3]; nextLook = now + 1200 + Math.random() * 2200; }
        if (now > nextBlink) { blinkAt.current = now; nextBlink = now + 2500 + Math.random() * 3000; }
      }
      const eyesAt: [number, number] = moving === 'follow' ? pointer : moving === 'natural' ? [look[0] + wander[0], look[1] + wander[1]] : look;
      const weights = expressionWeights(shown, amount / 100, eyesAt);
      const since = now - blinkAt.current;
      if (blinkAt.current >= 0 && since < 220) {
        const closed = Math.sin((since / 220) * Math.PI);
        weights.eyeBlinkLeft = Math.max(weights.eyeBlinkLeft ?? 0, closed);
        weights.eyeBlinkRight = Math.max(weights.eyeBlinkRight ?? 0, closed);
      }
      stage.current?.setFaceShapes(weights);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', follow);
      stage.current?.setFaceShapes(null);
    };
  }, [hasShapes, stage, expression]);
  const say = () => {
    const cues = textMouthCues(line);
    const started = performance.now();
    let i = 0;
    const step = () => {
      const t = (performance.now() - started) / 1000;
      while (i < cues.length && cues[i]!.at <= t) stage.current?.setMouth(cues[i++]!.shape);
      if (i < cues.length) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const pad = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.buttons !== 1 && event.type !== 'pointerdown') return;
    const box = event.currentTarget.getBoundingClientRect();
    setGaze([Math.max(-1, Math.min(1, ((event.clientX - box.left) / box.width) * 2 - 1)), Math.max(-1, Math.min(1, -(((event.clientY - box.top) / box.height) * 2 - 1)))]);
  };
  return (
    <div className="space-y-2.5">
      <div role="radiogroup" aria-label="Expression" className="grid grid-cols-3 gap-1">
        {FACE_EXPRESSION_NAMES.map((name) => (
          <button key={name} type="button" role="radio" aria-checked={expression === name} className={chip(expression === name)}
            onClick={() => { setExpression(name); if (name === 'blink') blinkAt.current = performance.now(); }}>
            {FACE_EXPRESSIONS[name].label}
          </button>
        ))}
      </div>
      {hasShapes ? (
        <>
          <NumberControl label="Strength" hint="How strong the expression is" value={strength} unit="%" min={0} max={100} step={1}
            onChange={(next) => setStrength(next)} onType={(text) => { const next = percentInput(text, strength); if (next === null) return false; setStrength(Math.max(0, Math.min(100, next))); return true; }}
            onReset={() => setStrength(70)} />
          <div className="flex items-start gap-3">
            <div className="space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-ink/50">Eyes look</p>
              <div role="slider" aria-label="Where the eyes look" aria-valuetext={`${Math.round(gaze[0] * 100)} across, ${Math.round(gaze[1] * 100)} up`} tabIndex={0}
                onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); pad(event); }} onPointerMove={pad} onDoubleClick={() => setGaze([0, 0])}
                className="relative size-16 cursor-crosshair rounded-lg bg-ink/5 ring-1 ring-ink/15" title="Drag to look around · double-click centres">
                <span className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink" style={{ left: `${(gaze[0] + 1) * 50}%`, top: `${(1 - gaze[1]) * 50}%` }} />
              </div>
            </div>
            <div className="flex-1 space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-ink/50">Eyes move</p>
              <div role="radiogroup" aria-label="Eyes move" className="flex gap-0.5 rounded-lg border border-ink/10 bg-ink/5 p-0.5 text-xs">
                {([['still', 'Still'], ['natural', 'Natural'], ['follow', 'Follow me']] as const).map(([id, label]) => (
                  <button key={id} type="button" role="radio" aria-checked={eyes === id} onClick={() => setEyes(id)}
                    className={`flex-1 rounded-md py-1 ${eyes === id ? 'bg-paper font-semibold text-ink shadow-sm' : 'text-ink/60 hover:text-ink'}`}>{label}</button>
                ))}
              </div>
              <button type="button" className={chip(false) + ' w-full'} onClick={() => (blinkAt.current = performance.now())}><Eye className="mr-1 inline size-3.5" />Blink</button>
            </div>
          </div>
        </>
      ) : (
        <p className="text-xs text-ink/60">This body shows expressions its own way, without strength or eyes.</p>
      )}
      <div className="space-y-1.5 border-t border-ink/10 pt-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-ink/50">Say a line · the mouth only</p>
        <div className="flex gap-1.5">
          <input aria-label="Line to say" dir="auto" value={line} maxLength={400} onChange={(event) => setLine(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Enter') say(); }}
            className="min-w-0 flex-1 rounded-md border border-ink/10 bg-paper px-2 py-1.5 text-xs outline-none focus:ring-1 focus:ring-ink/30" />
          <button type="button" className={chip(false)} disabled={!line.trim()} onClick={say} title="Play the mouth for this line"><Play className="size-3.5" /></button>
        </div>
      </div>
    </div>
  );
}

/** The Face tab: four views of one face. */
export function FaceTab({ editor }: { editor: CharacterEditor }) {
  const [view, setView] = useState<'shape' | 'points' | 'skin' | 'expressions'>('shape');
  const generated = findBody(editor.recipe.body).generated === 'human';
  const [canShape, setCanShape] = useState(false);
  // A body can be shaped when the stage finds a modelled face on it (checked again when the body changes).
  useEffect(() => setCanShape(Boolean(editor.stage.current?.facePoints())), [editor.info?.ready, editor.info?.body, editor.info?.vertices, editor.stage]);
  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-1.5">
        <div role="tablist" aria-label="Face views" className="flex flex-1 gap-0.5 rounded-lg border border-ink/10 bg-ink/5 p-0.5 text-xs">
          {([['shape', 'Shape', 'Face shapes, regions and their controls'], ['points', 'Points', 'Move, turn and scale points on the face'], ['skin', 'Skin', 'Skin tone, eyes, lips and makeup'], ['expressions', 'Expressions', 'Try expressions, the eyes and a line']] as const).map(([id, label, hint]) => (
            <button key={id} type="button" role="tab" aria-selected={view === id} title={hint} onClick={() => setView(id)}
              className={`flex-1 rounded-md py-1 ${view === id ? 'bg-paper font-semibold text-ink shadow-sm' : 'text-ink/60 hover:text-ink'}`}>{label}</button>
          ))}
        </div>
        <button type="button" className="inline-flex size-7 items-center justify-center rounded-md hover:bg-ink/10" aria-label="Face close-up" title="Face close-up" onClick={() => editor.stage.current?.focusFace()}>
          <ScanFace className="size-4" />
        </button>
      </div>
      {view === 'shape' ? <ShapeView editor={editor} canShape={canShape} generated={generated} /> : null}
      {view === 'points' ? <PointsView editor={editor} canShape={canShape} /> : null}
      {view === 'skin' ? <SkinView editor={editor} /> : null}
      {view === 'expressions' ? <ExpressionsView editor={editor} /> : null}
    </div>
  );
}
