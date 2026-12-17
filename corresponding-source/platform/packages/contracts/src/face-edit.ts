import { z } from 'zod';
import type { FaceFeature } from './avatar-look.js';

/**
 * Face editing on any body with a head (boards A35–A37): named points on the face that move, turn and scale the
 * skin around them, the face controls of FACE-01 made from those points on bodies without their own face shapes,
 * and the expressions the editor tries on the face. Points live in the head's own frame, so a saved face fits
 * another body of the same skeleton:
 *
 * - `u` across the face, -1 the character's right .. 1 its left, in half eye-to-eye widths from the middle;
 * - `v` up the face, in head heights from the eye line (0 the eyes, negative below them);
 * - moves and reach in head heights, so 0.01 is about 2.5 mm on an adult head.
 */

/** The named points of a face (board A36: "point n of 18"). Both-sided points are given for the left side. */
export const FACE_LANDMARKS = {
  browInner: { label: 'Brow, inner end', region: 'brows', u: 0.35, v: 0.09 },
  browMiddle: { label: 'Brow, middle', region: 'brows', u: 1, v: 0.12 },
  browOuter: { label: 'Brow, outer end', region: 'brows', u: 1.6, v: 0.09 },
  eyeInner: { label: 'Eye, inner corner', region: 'eyes', u: 0.55, v: 0 },
  eyeOuter: { label: 'Eye, outer corner', region: 'eyes', u: 1.45, v: 0.01 },
  upperLid: { label: 'Upper lid', region: 'eyes', u: 1, v: 0.045 },
  lowerLid: { label: 'Lower lid', region: 'eyes', u: 1, v: -0.045 },
  noseBridge: { label: 'Nose bridge', region: 'nose', u: 0, v: -0.02 },
  noseTip: { label: 'Nose tip', region: 'nose', u: 0, v: -0.2 },
  nostril: { label: 'Nostril', region: 'nose', u: 0.32, v: -0.24 },
  upperLip: { label: 'Upper lip', region: 'lips', u: 0, v: -0.32 },
  lowerLip: { label: 'Lower lip', region: 'lips', u: 0, v: -0.4 },
  mouthCorner: { label: 'Mouth corner', region: 'lips', u: 0.62, v: -0.36 },
  cheekBone: { label: 'Cheekbone', region: 'cheeks', u: 1.45, v: -0.12 },
  cheek: { label: 'Cheek', region: 'cheeks', u: 1.15, v: -0.3 },
  chin: { label: 'Chin', region: 'chin', u: 0, v: -0.55 },
  jawAngle: { label: 'Jaw corner', region: 'jaw', u: 1.75, v: -0.42 },
  forehead: { label: 'Forehead', region: 'head', u: 0, v: 0.3 },
} as const satisfies Record<string, { label: string; region: string; u: number; v: number }>;
export type FaceLandmark = keyof typeof FACE_LANDMARKS;
export const FACE_LANDMARK_NAMES = Object.keys(FACE_LANDMARKS) as FaceLandmark[];

/** Regions of board A35, each with its points; `outline` and `ears` work on the head's edge. */
export const FACE_REGIONS = ['head', 'brows', 'eyes', 'nose', 'lips', 'cheeks', 'chin', 'jaw'] as const;
export type FaceRegion = (typeof FACE_REGIONS)[number];

/** Largest move of a point, in head heights each way (about 7 cm on an adult head). */
export const FACE_POINT_MOVE = 0.3;
export const MAX_FACE_POINTS = 24;

const Coordinate = z.number().min(-FACE_POINT_MOVE).max(FACE_POINT_MOVE);
export const FacePoint = z
  .object({
    /** A named point (`noseTip`) or the person's own point (`p1`…). */
    id: z.string().regex(/^[A-Za-z][A-Za-z0-9]{0,31}$/),
    u: z.number().min(-2.5).max(2.5),
    v: z.number().min(-1).max(1),
    /** Across, up and out of the face, in head heights. */
    move: z.tuple([Coordinate, Coordinate, Coordinate]).default([0, 0, 0]),
    /** Turn around the line out of the face, degrees. */
    turn: z.number().min(-45).max(45).default(0),
    size: z.number().min(0.5).max(1.6).default(1),
    /** How far the change reaches over the skin, in head heights. */
    reach: z.number().min(0.02).max(0.6).default(0.09),
    /** Held still: other points do not move the skin here. */
    pinned: z.boolean().default(false),
    /** The same change on the other side of the face, mirrored. */
    both: z.boolean().default(true),
  })
  .strict();
export type FacePoint = z.infer<typeof FacePoint>;

/** A point of the face's named list, unchanged. */
export function landmarkPoint(id: FaceLandmark, over: Partial<FacePoint> = {}): FacePoint {
  const mark = FACE_LANDMARKS[id];
  return { id, u: mark.u, v: mark.v, move: [0, 0, 0], turn: 0, size: 1, reach: 0.09, pinned: false, both: mark.u !== 0, ...over };
}

/** True when a point changes nothing (it can be left out of the recipe). */
export function facePointIsPlain(point: FacePoint): boolean {
  return !point.pinned && point.turn === 0 && point.size === 1 && point.move.every((value) => value === 0);
}

/**
 * The face controls of FACE-01 on a body without its own face shapes: each control at +1 is these points moved
 * (scaled by the control's value, -1 the other way). Bodies with face shapes (our generated body) keep them.
 */
export const FACE_FEATURE_POINTS: Record<
  FaceFeature,
  ReadonlyArray<{ at: FaceLandmark; move?: [number, number, number]; size?: number; turn?: number; reach?: number }>
> = {
  eyeSize: [{ at: 'upperLid', size: 1.12, reach: 0.11, move: [0, 0.004, 0] }, { at: 'lowerLid', size: 1.06, reach: 0.08, move: [0, -0.004, 0] }],
  eyeOpen: [{ at: 'upperLid', move: [0, 0.012, 0], reach: 0.05 }, { at: 'lowerLid', move: [0, -0.008, 0], reach: 0.05 }],
  eyeSpacing: [{ at: 'upperLid', move: [0.02, 0, 0], reach: 0.12 }],
  eyeHeight: [{ at: 'upperLid', move: [0, 0.02, 0], reach: 0.12 }],
  eyeTilt: [{ at: 'eyeOuter', move: [0, 0.015, 0], reach: 0.06 }, { at: 'eyeInner', move: [0, -0.006, 0], reach: 0.05 }],
  eyeFold: [{ at: 'eyeInner', move: [0.006, 0, 0.004], reach: 0.04 }],
  eyeDepth: [{ at: 'upperLid', move: [0, 0, -0.02], reach: 0.1 }],
  browHeight: [{ at: 'browMiddle', move: [0, 0.02, 0], reach: 0.12 }],
  browAngle: [{ at: 'browOuter', move: [0, 0.018, 0], reach: 0.07 }, { at: 'browInner', move: [0, -0.008, 0], reach: 0.06 }],
  noseSize: [{ at: 'noseTip', size: 1.15, reach: 0.16 }],
  noseWidth: [{ at: 'nostril', move: [0.018, 0, 0], reach: 0.08 }],
  noseLength: [{ at: 'noseTip', move: [0, -0.025, 0.006], reach: 0.12 }],
  noseBridge: [{ at: 'noseBridge', move: [0, 0, 0.015], reach: 0.08 }],
  noseTip: [{ at: 'noseTip', move: [0, 0.018, 0], reach: 0.06 }],
  nostrils: [{ at: 'nostril', move: [0.01, 0, 0.004], size: 1.08, reach: 0.05 }],
  noseDepth: [{ at: 'noseTip', move: [0, 0, 0.025], reach: 0.13 }],
  mouthWidth: [{ at: 'mouthCorner', move: [0.025, 0, 0], reach: 0.08 }],
  mouthHeight: [{ at: 'upperLip', move: [0, 0.02, 0], reach: 0.15 }],
  upperLip: [{ at: 'upperLip', move: [0, 0.006, 0.008], size: 1.06, reach: 0.06 }],
  lowerLip: [{ at: 'lowerLip', move: [0, -0.006, 0.008], size: 1.06, reach: 0.06 }],
  mouthCorners: [{ at: 'mouthCorner', move: [0, 0.015, 0], reach: 0.05 }],
  cheekVolume: [{ at: 'cheek', move: [0.02, 0, 0.012], reach: 0.14 }],
  cheekBones: [{ at: 'cheekBone', move: [0.014, 0.004, 0.01], reach: 0.1 }],
  cheekInner: [{ at: 'cheek', move: [0.006, 0, 0.018], reach: 0.08 }],
  chinWidth: [{ at: 'chin', size: 1.12, reach: 0.11 }],
  chinHeight: [{ at: 'chin', move: [0, -0.025, 0], reach: 0.14 }],
  chinForward: [{ at: 'chin', move: [0, 0, 0.025], reach: 0.14 }],
  jawWidth: [{ at: 'jawAngle', move: [0.03, 0, 0], reach: 0.18 }],
  headWidth: [{ at: 'jawAngle', move: [0.03, 0.1, 0], reach: 0.6 }],
  headLength: [{ at: 'forehead', move: [0, 0.04, 0], reach: 0.5 }],
};

/** The points the face controls make (value -1..1 each), before the person's own points. */
export function featurePoints(face: Partial<Record<FaceFeature, number>>): FacePoint[] {
  const out: FacePoint[] = [];
  for (const [feature, value] of Object.entries(face) as Array<[FaceFeature, number]>) {
    if (!value) continue;
    for (const one of FACE_FEATURE_POINTS[feature] ?? []) {
      const move = one.move ?? [0, 0, 0];
      out.push(
        landmarkPoint(one.at, {
          id: one.at,
          move: [move[0] * value, move[1] * value, move[2] * value],
          size: 1 + ((one.size ?? 1) - 1) * value,
          turn: (one.turn ?? 0) * value,
          reach: one.reach ?? 0.09,
        }),
      );
    }
  }
  return out;
}

/**
 * Expressions to try on the face (board A37), as ARKit face-shape weights at full strength. The editor shows them;
 * they are not saved with the character.
 */
export const FACE_EXPRESSIONS = {
  neutral: { label: 'Neutral', shapes: {} },
  smile: { label: 'Smile', shapes: { mouthSmileLeft: 0.8, mouthSmileRight: 0.8, cheekSquintLeft: 0.4, cheekSquintRight: 0.4, eyeSquintLeft: 0.15, eyeSquintRight: 0.15 } },
  laugh: { label: 'Laugh', shapes: { mouthSmileLeft: 1, mouthSmileRight: 1, jawOpen: 0.45, cheekSquintLeft: 0.7, cheekSquintRight: 0.7, eyeSquintLeft: 0.5, eyeSquintRight: 0.5, mouthUpperUpLeft: 0.3, mouthUpperUpRight: 0.3 } },
  surprise: { label: 'Surprise', shapes: { browInnerUp: 0.9, browOuterUpLeft: 0.8, browOuterUpRight: 0.8, eyeWideLeft: 0.8, eyeWideRight: 0.8, jawOpen: 0.4, mouthFunnel: 0.2 } },
  frown: { label: 'Frown', shapes: { browDownLeft: 0.8, browDownRight: 0.8, mouthFrownLeft: 0.6, mouthFrownRight: 0.6, noseSneerLeft: 0.35, noseSneerRight: 0.35, eyeSquintLeft: 0.3, eyeSquintRight: 0.3 } },
  question: { label: 'Question', shapes: { browOuterUpLeft: 0.75, browDownRight: 0.35, mouthPressLeft: 0.3, mouthLeft: 0.2, eyeSquintRight: 0.2 } },
  concern: { label: 'Concern', shapes: { browInnerUp: 0.8, mouthFrownLeft: 0.35, mouthFrownRight: 0.35, mouthPressLeft: 0.2, mouthPressRight: 0.2 } },
  blink: { label: 'Blink', shapes: { eyeBlinkLeft: 1, eyeBlinkRight: 1 } },
  teeth: { label: 'Show teeth', shapes: { mouthSmileLeft: 0.5, mouthSmileRight: 0.5, mouthUpperUpLeft: 0.7, mouthUpperUpRight: 0.7, mouthLowerDownLeft: 0.6, mouthLowerDownRight: 0.6, jawOpen: 0.1 } },
} as const satisfies Record<string, { label: string; shapes: Readonly<Record<string, number>> }>;
export type FaceExpression = keyof typeof FACE_EXPRESSIONS;
export const FACE_EXPRESSION_NAMES = Object.keys(FACE_EXPRESSIONS) as FaceExpression[];

/** The face-shape weights of an expression at a strength (0..1) with the eyes looking at `gaze` (-1..1 each way). */
export function expressionWeights(expression: FaceExpression, strength: number, gaze: readonly [number, number] = [0, 0]): Record<string, number> {
  const out: Record<string, number> = {};
  const amount = Math.max(0, Math.min(1, strength));
  for (const [shape, weight] of Object.entries(FACE_EXPRESSIONS[expression].shapes)) out[shape] = weight * amount;
  const [x, y] = gaze.map((value) => Math.max(-1, Math.min(1, value))) as [number, number];
  // Looking to the character's left: the left eye looks out and the right eye looks in.
  if (x > 0) Object.assign(out, { eyeLookOutLeft: x, eyeLookInRight: x });
  if (x < 0) Object.assign(out, { eyeLookInLeft: -x, eyeLookOutRight: -x });
  if (y > 0) Object.assign(out, { eyeLookUpLeft: y, eyeLookUpRight: y });
  if (y < 0) Object.assign(out, { eyeLookDownLeft: -y, eyeLookDownRight: -y });
  return out;
}

/**
 * Mouth shapes for a typed line (board A37 "Say a line"), one letter at a time, without sound: lets the person see
 * the mouth speak on this body. Real speech uses the voice's own timings.
 */
export function textMouthCues(text: string, letterSeconds = 0.075): Array<{ at: number; shape: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'X' }> {
  const cues: Array<{ at: number; shape: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'X' }> = [];
  let at = 0;
  for (const letter of text.toLowerCase().slice(0, 400)) {
    const shape = /[pbm]/.test(letter) ? 'A' : /[aä]/.test(letter) ? 'D' : /[eiy]/.test(letter) ? 'C' : /[oö]/.test(letter) ? 'E' : /[uwüq]/.test(letter) ? 'F' : /[fv]/.test(letter) ? 'G' : /[lnt]/.test(letter) ? 'H' : /[\s.,!?;:]/.test(letter) ? 'X' : /\p{L}/u.test(letter) ? 'B' : null;
    if (!shape) continue;
    if (cues[cues.length - 1]?.shape !== shape) cues.push({ at, shape });
    at += shape === 'X' && /[.!?]/.test(letter) ? letterSeconds * 4 : letterSeconds;
  }
  cues.push({ at, shape: 'X' });
  return cues;
}
