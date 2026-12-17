import type { FacePoint } from '@genvr/contracts';
import { jointKey } from './measure.js';
import type { ShapeBone } from './shape.js';

/**
 * Face points on any body with a head (boards A35/A36). A point sits on the face where the head's own frame puts it
 * (`u` across in half eye-to-eye widths, `v` up from the eye line in head heights), and moves, turns and scales the
 * skin within its reach with a smooth fall-off; a pinned point holds the skin around it. Works in bind space, after
 * the body's shape, so the face follows every pose and clip.
 */

export interface FaceFrame {
  /** Middle of the face across (x), the eye line (y), in bind space. */
  centre: number;
  eyeY: number;
  /** Half the eye-to-eye width (the `u` unit) and the head height (the `v`, move and reach unit), metres. */
  half: number;
  height: number;
  /** The front of the face (largest z of the head). */
  front: number;
}

export interface FaceAnchor {
  id: string;
  /** Index of its point in the list given to sculptFace. */
  of: number;
  /** 1 the point as saved, -1 its mirror on the other side. */
  side: 1 | -1;
  /** On the skin before and after the change (bind space). */
  base: [number, number, number];
  at: [number, number, number];
  pinned: boolean;
}

export interface FaceSculptInput {
  /** Bind-space positions after the body's shape; changed in place. */
  positions: Float32Array;
  skinIndex: ArrayLike<number>;
  skinWeight: ArrayLike<number>;
  /** The bones with their shaped bind matrices (shape output) and roles. */
  bones: ReadonlyArray<Pick<ShapeBone, 'role' | 'name'> & { at: readonly [number, number, number] }>;
}

const smooth = (t: number) => {
  const k = 1 - t * t;
  return k * k;
};

/** The head's frame and how much each vertex belongs to the head (0..1), or null for a body without a head. */
export function faceFrame(input: FaceSculptInput): { frame: FaceFrame; mask: Float32Array; head: Uint32Array } | null {
  const { positions, skinIndex, skinWeight, bones } = input;
  const count = positions.length / 3;
  const ofHead = bones.map((bone) => bone.role === 'head');
  if (!ofHead.some(Boolean)) return null;
  const mask = new Float32Array(count);
  const head: number[] = [];
  let minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < count; i++) {
    let m = 0;
    for (let k = 0; k < 4; k++) if (ofHead[skinIndex[i * 4 + k]!]) m += skinWeight[i * 4 + k]!;
    mask[i] = Math.min(1, m);
    if (m < 0.01) continue;
    head.push(i);
    if (m < 0.5) continue;
    const x = positions[i * 3]!, y = positions[i * 3 + 1]!;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (positions[i * 3 + 2]! > maxZ) maxZ = positions[i * 3 + 2]!;
  }
  if (!Number.isFinite(minY) || maxY - minY < 1e-3) return null;
  const height = maxY - minY;
  const eyes = ['LeftEye', 'RightEye'].map((name) => bones.find((bone) => bone.name && jointKey(bone.name) === name));
  let frame: FaceFrame;
  if (eyes[0] && eyes[1] && Math.abs(eyes[0].at[0] - eyes[1].at[0]) > height * 0.08)
    frame = {
      centre: (eyes[0].at[0] + eyes[1].at[0]) / 2,
      eyeY: (eyes[0].at[1] + eyes[1].at[1]) / 2,
      half: Math.abs(eyes[0].at[0] - eyes[1].at[0]) / 2,
      // Chin to crown is about 3.6 eye widths; the skin's own span counts hair and hats.
      height: Math.min(height, Math.abs(eyes[0].at[0] - eyes[1].at[0]) * 3.6),
      front: maxZ,
    };
  else frame = { centre: (minX + maxX) / 2, eyeY: minY + height * 0.55, half: height * 0.13, height, front: maxZ };
  return { frame, mask, head: Uint32Array.from(head) };
}

/** The skin point under a face point: the front-most head vertex near its place on the face. */
export function faceAnchorAt(positions: Float32Array, head: Uint32Array, mask: Float32Array, frame: FaceFrame, u: number, v: number): [number, number, number] {
  const x = frame.centre + u * frame.half, y = frame.eyeY + v * frame.height;
  for (let radius = frame.height * 0.025, tries = 0; tries < 5; radius *= 2, tries++) {
    let best = -1, bestZ = -Infinity;
    for (const i of head) {
      if (mask[i]! < 0.5) continue;
      const dx = positions[i * 3]! - x, dy = positions[i * 3 + 1]! - y;
      if (dx * dx + dy * dy > radius * radius) continue;
      const z = positions[i * 3 + 2]!;
      if (z > bestZ) { bestZ = z; best = i; }
    }
    if (best >= 0) return [positions[best * 3]!, positions[best * 3 + 1]!, positions[best * 3 + 2]!];
  }
  return [x, y, 0];
}

/** Moves the skin for every point (and its mirror); returns where each point sits now. */
export function sculptFace(input: FaceSculptInput, points: readonly FacePoint[]): { frame: FaceFrame; anchors: FaceAnchor[] } | null {
  const found = faceFrame(input);
  if (!found) return null;
  const { frame, mask, head } = found;
  const { positions } = input;
  // Every point's place is found on the face before anything moves, so points never chase each other.
  const all = points.flatMap((point, of) => {
    const sides: Array<1 | -1> = point.both && Math.abs(point.u) > 0.02 ? [1, -1] : [1];
    return sides.map((side) => ({ point, of, side, base: faceAnchorAt(positions, head, mask, frame, point.u * side, point.v) }));
  });
  const pins = all.filter((one) => one.point.pinned);
  const H = frame.height;
  for (const { point, side, base } of all) {
    if (point.pinned) continue;
    const reach = point.reach * H;
    const move = [point.move[0] * side * H, point.move[1] * H, point.move[2] * H] as const;
    const turn = (point.turn * side * Math.PI) / 180;
    if (!turn && point.size === 1 && move.every((value) => value === 0)) continue;
    for (const i of head) {
      const px = positions[i * 3]!, py = positions[i * 3 + 1]!, pz = positions[i * 3 + 2]!;
      const qx = px - base[0], qy = py - base[1], qz = pz - base[2];
      const d2 = qx * qx + qy * qy + qz * qz;
      if (d2 >= reach * reach) continue;
      let w = smooth(Math.sqrt(d2) / reach) * mask[i]!;
      for (const pin of pins) {
        const r = pin.point.reach * H;
        const dx = px - pin.base[0], dy = py - pin.base[1], dz = pz - pin.base[2];
        const t = Math.min(1, Math.sqrt(dx * dx + dy * dy + dz * dz) / r);
        w *= 1 - smooth(t);
      }
      if (w <= 0) continue;
      const s = 1 + (point.size - 1) * w;
      const a = turn * w, c = Math.cos(a), n = Math.sin(a);
      const sx = qx * s, sy = qy * s;
      positions[i * 3] = base[0] + sx * c - sy * n + move[0] * w;
      positions[i * 3 + 1] = base[1] + sx * n + sy * c + move[1] * w;
      positions[i * 3 + 2] = base[2] + qz * s + move[2] * w;
    }
  }
  const anchors = all.map(({ point, of, side, base }) => ({
    id: point.id,
    of,
    side,
    base,
    at: point.pinned ? base : ([base[0] + point.move[0] * side * H, base[1] + point.move[1] * H, base[2] + point.move[2] * H] as [number, number, number]),
    pinned: point.pinned,
  }));
  return { frame, anchors };
}
