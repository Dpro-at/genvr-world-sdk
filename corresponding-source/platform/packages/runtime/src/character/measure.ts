import { Vector3 } from 'three/webgpu';
import type { BodyMeasure, BodySize, CharacterShape } from '@genvr/contracts';

/**
 * Body measurements (CHARACTER-EDITOR-PORT P2, board A31) on any body of the character contract: a measure changes
 * bone lengths (along the parent link) or thickness (round the bone) by name, and is read back from the shaped mesh
 * like a tape: the convex outline of a slice through the body (a tape bridges hollows), or the distance between
 * joints. Pure math on arrays, so the editor can try a shape before it is drawn.
 */

/** A joint name without a rig prefix (`mixamorig:LeftArm`, `genvrLeftArm` → `LeftArm`). */
export function jointKey(name: string): string {
  return name.replace(/^.*[:|]/, '').replace(/^[^A-Z]*/, '');
}

const SIDES = ['Left', 'Right'] as const;
const sided = (part: string) => SIDES.map((side) => side + part);

/** How a measure changes a bone: `length` scales the link from its parent, `thickness` the body round it. */
export function measureBoneFactors(
  name: string,
  measures: CharacterShape['measures'] | undefined,
): { length: number; thickness: number } {
  const m = (key: BodyMeasure) => measures?.[key] ?? 1;
  const key = jointKey(name);
  let length = 1;
  let thickness = 1;
  if (key === 'Spine' || key === 'Spine1' || key === 'Spine2' || key === 'Neck') length *= m('torso');
  if (key === 'Head') length *= m('neckLength');
  if (sided('Shoulder').includes(key) || sided('Arm').includes(key)) length *= m('shoulders');
  if (sided('ForeArm').includes(key) || sided('Hand').includes(key)) length *= m('arm');
  if (sided('Leg').includes(key) || sided('Foot').includes(key)) length *= m('leg');
  // Wider hips also set the legs a little further apart.
  if (sided('UpLeg').includes(key)) length *= 1 + (m('hips') - 1) * 0.5;
  if (key === 'Spine2') thickness *= m('chest');
  if (key === 'Spine1') thickness *= m('waist') ** 0.8 * m('chest') ** 0.2;
  if (key === 'Spine') thickness *= m('waist');
  if (key === 'Hips') thickness *= m('hips');
  if (key === 'Neck') thickness *= m('neck');
  if (sided('Arm').includes(key)) thickness *= m('upperArm');
  if (sided('ForeArm').includes(key)) thickness *= m('forearm');
  if (sided('UpLeg').includes(key)) thickness *= m('thigh');
  if (sided('Leg').includes(key)) thickness *= m('calf');
  return { length, thickness };
}

export interface MeasureInput {
  /** Shaped bind-space positions (xyz), as `shapeSkin` returns them. */
  positions: ArrayLike<number>;
  skinIndex: ArrayLike<number>;
  skinWeight: ArrayLike<number>;
  /** Triangle corners (the geometry's index); without it every three vertices are a triangle. */
  index?: ArrayLike<number> | null;
  /** Joint names and their shaped bind positions, in bone order. */
  names: readonly string[];
  joints: readonly Vector3[];
}

/** Where a size was taken: a closed loop (girth) or a line (length), in bind space, and the bone it moves with. */
export interface MeasureTape {
  points: number[];
  closed: boolean;
  bone: number;
}

export interface BodyMeasurements {
  /** Metres by size; a size the body cannot give (missing joints) is left out. */
  sizes: Partial<Record<BodySize, number>>;
  tapes: Partial<Record<BodySize, MeasureTape>>;
}

/** Perimeter and points of the convex outline of 2D points (monotone chain). */
function hull(points: Array<[number, number]>): Array<[number, number]> {
  if (points.length < 3) return points;
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Array<[number, number]> = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: Array<[number, number]> = [];
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    const p = sorted[i]!;
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/** Reads every size of a shaped body (see the file comment). */
export function measureBody(input: MeasureInput): BodyMeasurements {
  const { positions, skinIndex, skinWeight, names, joints } = input;
  const index = new Map<string, number>();
  names.forEach((name, i) => index.set(jointKey(name), i));
  const at = (key: string) => {
    const i = index.get(key);
    return i === undefined ? null : joints[i]!;
  };
  const vertices = positions.length / 3;
  // The bone that moves each vertex most.
  const dominant = new Int32Array(vertices);
  let minY = Infinity;
  let maxY = -Infinity;
  for (let n = 0; n < vertices; n += 1) {
    let best = -1;
    let weight = 0;
    for (let k = 0; k < 4; k += 1) {
      const w = skinWeight[n * 4 + k]!;
      if (w > weight) {
        weight = w;
        best = skinIndex[n * 4 + k]!;
      }
    }
    dominant[n] = best;
    const y = positions[n * 3 + 1]!;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const sizes: BodyMeasurements['sizes'] = {};
  const tapes: BodyMeasurements['tapes'] = {};
  if (vertices > 0) sizes.height = maxY - minY;

  // Slices cut through the triangles (edges that cross the plane), so box bodies with few vertices measure too.
  const corners = input.index ?? null;
  const triangles = Math.floor((corners ? corners.length : vertices) / 3);
  const corner = (t: number, k: number) => (corners ? corners[t * 3 + k]! : t * 3 + k);
  /** Edges of the triangles that a set of bones moves (by the corners' main bone), as vertex pairs. */
  const edgesOf = (keys: readonly string[]) => {
    const bones = new Set(keys.map((key) => index.get(key)).filter((i): i is number => i !== undefined));
    const out: number[] = [];
    for (let t = 0; t < triangles; t += 1) {
      const a = corner(t, 0);
      const b = corner(t, 1);
      const c = corner(t, 2);
      if (!bones.has(dominant[a]!) && !bones.has(dominant[b]!) && !bones.has(dominant[c]!)) continue;
      out.push(a, b, b, c, c, a);
    }
    return out;
  };
  const p = new Vector3();
  const q = new Vector3();
  const u = new Vector3();
  const v = new Vector3();
  /** The tape round a slice: plane through `centre` facing `normal`, over the given edges, within `reach`. */
  const slice = (centre: Vector3, normal: Vector3, edges: readonly number[], reach = Infinity, sideways = Infinity) => {
    const n = normal.clone().normalize();
    u.set(1, 0, 0);
    if (Math.abs(n.dot(u)) > 0.9) u.set(0, 0, 1);
    u.sub(n.clone().multiplyScalar(u.dot(n))).normalize();
    v.crossVectors(n, u);
    const flat: Array<[number, number]> = [];
    for (let e = 0; e < edges.length; e += 2) {
      const a = edges[e]!;
      const b = edges[e + 1]!;
      p.set(positions[a * 3]!, positions[a * 3 + 1]!, positions[a * 3 + 2]!).sub(centre);
      q.set(positions[b * 3]!, positions[b * 3 + 1]!, positions[b * 3 + 2]!).sub(centre);
      const da = p.dot(n);
      const db = q.dot(n);
      if ((da > 0 && db > 0) || (da < 0 && db < 0) || da === db) continue;
      p.lerp(q, da / (da - db));
      if (p.length() > reach || Math.abs(p.x) > sideways) continue;
      flat.push([p.dot(u), p.dot(v)]);
    }
    if (flat.length < 3) return null;
    const loop = hull(flat);
    let length = 0;
    for (let i = 0; i < loop.length; i += 1) {
      const a = loop[i]!;
      const b = loop[(i + 1) % loop.length]!;
      length += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    const points = loop.flatMap(([x, y]) => {
      const point = centre.clone().addScaledVector(u, x).addScaledVector(v, y);
      return [point.x, point.y, point.z];
    });
    return { length, points };
  };
  const up = new Vector3(0, 1, 0);
  /** The smallest or largest level girth between two heights (waist, chest, hips). */
  const levels = (
    size: BodySize,
    from: number,
    to: number,
    keys: readonly string[],
    pick: 'min' | 'max',
    bone: string,
    sideways = Infinity,
  ) => {
    const edges = edgesOf(keys);
    const boneIndex = index.get(bone);
    if (boneIndex === undefined || !edges.length || !(to > from)) return;
    let found: { length: number; points: number[] } | null = null;
    for (let step = 0; step <= 8; step += 1) {
      const y = from + ((to - from) * step) / 8;
      const tape = slice(new Vector3(0, y, 0), up, edges, Infinity, sideways);
      if (tape && (!found || (pick === 'min' ? tape.length < found.length : tape.length > found.length))) found = tape;
    }
    if (found) {
      sizes[size] = found.length;
      tapes[size] = { points: found.points, closed: true, bone: boneIndex };
    }
  };
  /** A limb girth: across the bone, `t` of the way to its child. */
  const limb = (size: BodySize, bone: string, child: string, t: number) => {
    const a = at(bone);
    const b = at(child);
    const boneIndex = index.get(bone);
    if (!a || !b || boneIndex === undefined) return;
    const tape = slice(a.clone().lerp(b, t), b.clone().sub(a), edgesOf([bone]), Math.max(0.12, a.distanceTo(b)));
    if (tape) {
      sizes[size] = tape.length;
      tapes[size] = { points: tape.points, closed: true, bone: boneIndex };
    }
  };
  const line = (size: BodySize, bone: string, points: Array<Vector3 | null>, length: number) => {
    const boneIndex = index.get(bone);
    if (boneIndex === undefined || points.some((one) => !one)) return;
    sizes[size] = length;
    tapes[size] = { points: points.flatMap((one) => [one!.x, one!.y, one!.z]), closed: false, bone: boneIndex };
  };

  const hips = at('Hips');
  const spine = at('Spine');
  const spine2 = at('Spine2');
  const neck = at('Neck');
  const head = at('Head');
  const upLeg = at('LeftUpLeg');
  if (spine && spine2) levels('waist', spine.y, spine2.y, ['Hips', 'Spine', 'Spine1', 'Spine2'], 'min', 'Spine1');
  const leftArm = at('LeftArm');
  const rightArm = at('RightArm');
  // The chest tape runs under the arms: loose sleeves outside the shoulder joints are not chest.
  const armSpan = leftArm && rightArm ? Math.abs(leftArm.x - rightArm.x) / 2 : Infinity;
  if (spine2 && neck)
    levels('chest', spine2.y - 0.04, spine2.y + (neck.y - spine2.y) * 0.35, ['Spine1', 'Spine2'], 'max', 'Spine2', armSpan * 1.05);
  if (upLeg && spine)
    levels('hips', upLeg.y - 0.1, spine.y, ['Hips', 'LeftUpLeg', 'RightUpLeg'], 'max', 'Hips');
  limb('neck', 'Neck', 'Head', 0.5);
  limb('upperArm', 'LeftArm', 'LeftForeArm', 0.5);
  limb('forearm', 'LeftForeArm', 'LeftHand', 0.3);
  limb('thigh', 'LeftUpLeg', 'LeftLeg', 0.15);
  limb('calf', 'LeftLeg', 'LeftFoot', 0.3);

  // Shoulder width is taken outside the arms: joint to joint plus one upper-arm thickness.
  if (leftArm && rightArm)
    line('shoulders', 'Spine2', [leftArm, rightArm], leftArm.distanceTo(rightArm) + (sizes.upperArm ?? 0) / Math.PI);
  if (hips && neck) line('torso', 'Spine', [hips, neck], neck.y - hips.y);
  if (neck && head) line('neckLength', 'Neck', [neck, head], neck.distanceTo(head));
  const foreArm = at('LeftForeArm');
  const hand = at('LeftHand');
  if (leftArm && foreArm && hand)
    line('arm', 'LeftArm', [leftArm, foreArm, hand], leftArm.distanceTo(foreArm) + foreArm.distanceTo(hand));
  if (upLeg && Number.isFinite(minY))
    line('leg', 'Hips', [upLeg, new Vector3(upLeg.x, minY, upLeg.z)], upLeg.y - minY);
  return { sizes, tapes };
}
