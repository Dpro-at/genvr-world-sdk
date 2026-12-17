import {
  BODY_BUILDS,
  BODY_MEASURE_INFO,
  CHARACTER_SHAPE_LIMITS,
  type BodyBuild,
  type BodyMeasure,
  type BodySize,
  type CharacterShape,
} from '@genvr/contracts';

/** Sizes of a body at a shape, in metres (the stage measures a shape without drawing it). */
export type MeasureShape = (shape: CharacterShape) => Partial<Record<BodySize, number>>;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round = (value: number) => Math.round(value * 1000) / 1000;

/** The factor a size changes, and its limits. */
function factorOf(shape: CharacterShape, size: BodySize): { value: number; min: number; max: number } {
  if (size === 'height') return { value: shape.height, ...CHARACTER_SHAPE_LIMITS.height };
  const info = BODY_MEASURE_INFO[size];
  return { value: shape.measures[size] ?? 1, min: info.min, max: info.max };
}

function withFactor(shape: CharacterShape, size: BodySize, value: number): CharacterShape {
  if (size === 'height') return { ...shape, height: round(value) };
  const measures = { ...shape.measures };
  if (Math.abs(value - 1) < 0.0005) delete measures[size];
  else measures[size] = round(value);
  return { ...shape, measures };
}

/**
 * Board A31 fit: changes the factors until the body has the target sizes (a typed size and the pinned ones). Each
 * factor stays inside its limit, so a size that cannot be reached stops at the end of its range (`stopped`).
 */
export function fitShape(
  shape: CharacterShape,
  targets: Partial<Record<BodySize, number>>,
  measure: MeasureShape,
  rounds = 12,
): { shape: CharacterShape; stopped: BodySize[] } {
  let next = shape;
  const wanted = Object.entries(targets).filter((entry): entry is [BodySize, number] => (entry[1] ?? 0) > 0);
  const stopped = new Set<BodySize>();
  for (let pass = 0; pass < rounds && wanted.length; pass += 1) {
    const sizes = measure(next);
    let moved = false;
    stopped.clear();
    for (const [size, target] of wanted) {
      const now = sizes[size];
      if (!now) continue;
      const ratio = target / now;
      if (Math.abs(ratio - 1) < 0.0008) continue;
      const factor = factorOf(next, size);
      // Height keeps the head size, so its factor moves a little more than the ratio.
      const wantedFactor = size === 'height' ? factor.value * (1 + (ratio - 1) * 1.15) : factor.value * ratio;
      const kept = clamp(wantedFactor, factor.min, factor.max);
      if (kept !== wantedFactor) stopped.add(size);
      if (Math.abs(kept - factor.value) > 1e-4) {
        next = withFactor(next, size, kept);
        moved = true;
      }
    }
    if (!moved) break;
  }
  return { shape: next, stopped: [...stopped] };
}

/** A ready build on a shape: its width and girths; the lengths (torso, arm, leg, neck length) stay. */
export function buildShape(shape: CharacterShape, build: BodyBuild): CharacterShape {
  const chosen = BODY_BUILDS[build];
  const measures: CharacterShape['measures'] = {};
  for (const [name, value] of Object.entries(shape.measures) as Array<[BodyMeasure, number]>) {
    if (BODY_MEASURE_INFO[name].kind === 'length' && name !== 'shoulders') measures[name] = value;
  }
  Object.assign(measures, chosen.measures);
  return { ...shape, weight: chosen.weight, measures };
}

/** A size back to the body as made (its factor 1); its pin goes too. */
export function resetSize(shape: CharacterShape, size: BodySize): CharacterShape {
  const pins = { ...shape.pins };
  delete pins[size];
  return { ...withFactor(shape, size, 1), pins };
}
