import {
  FACE_LANDMARKS,
  FACE_POINT_MOVE,
  MAX_FACE_POINTS,
  facePointIsPlain,
  landmarkPoint,
  type CharacterRecipe,
  type FaceLandmark,
  type FacePoint,
} from '@genvr/contracts';

/**
 * Face points in a recipe (boards A35/A36), shared by the Face tab and the avatar_studio MCP tool: a point that
 * changes nothing is left out, values stay inside their limits, and a recipe never holds more than MAX_FACE_POINTS.
 */

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round = (value: number, places = 4) => Math.round(value * 10 ** places) / 10 ** places;

/** The point with this id as the recipe has it, or the named point unchanged, or null. */
export function facePointOf(recipe: CharacterRecipe, id: string): FacePoint | null {
  const own = recipe.shape.facePoints.find((point) => point.id === id);
  if (own) return own;
  return id in FACE_LANDMARKS ? landmarkPoint(id as FaceLandmark) : null;
}

/** The point inside its limits, rounded so saved recipes stay small. */
export function cleanFacePoint(point: FacePoint): FacePoint {
  return {
    ...point,
    u: round(clamp(point.u, -2.5, 2.5)),
    v: round(clamp(point.v, -1, 1)),
    move: point.move.map((value) => round(clamp(value, -FACE_POINT_MOVE, FACE_POINT_MOVE))) as [number, number, number],
    turn: round(clamp(point.turn, -45, 45), 1),
    size: round(clamp(point.size, 0.5, 1.6), 3),
    reach: round(clamp(point.reach, 0.02, 0.6), 3),
  };
}

/** The recipe with this point set (added, changed, or left out when it changes nothing). Throws when full. */
export function withFacePoint(recipe: CharacterRecipe, point: FacePoint): CharacterRecipe {
  const clean = cleanFacePoint(point);
  const others = recipe.shape.facePoints.filter((one) => one.id !== clean.id);
  const named = clean.id in FACE_LANDMARKS;
  // A named point back at rest is the same as no entry; the person's own points stay while they exist.
  const keep = !(named && facePointIsPlain(clean));
  if (keep && others.length >= MAX_FACE_POINTS) throw new Error(`A face holds at most ${MAX_FACE_POINTS} changed points; reset one first.`);
  return { ...recipe, shape: { ...recipe.shape, facePoints: keep ? [...others, clean] : others } };
}

/** The recipe without this point (a named point goes back to rest). */
export function withoutFacePoint(recipe: CharacterRecipe, id: string): CharacterRecipe {
  return { ...recipe, shape: { ...recipe.shape, facePoints: recipe.shape.facePoints.filter((one) => one.id !== id) } };
}

/** A free id for the person's own point (`p1`, `p2`…). */
export function newPointId(recipe: CharacterRecipe): string {
  for (let n = 1; ; n++) if (!recipe.shape.facePoints.some((one) => one.id === `p${n}`)) return `p${n}`;
}

/** What a point is called on screen. */
export function facePointLabel(id: string): string {
  return id in FACE_LANDMARKS ? FACE_LANDMARKS[id as FaceLandmark].label : `My point ${id.replace(/^p/, '')}`;
}
