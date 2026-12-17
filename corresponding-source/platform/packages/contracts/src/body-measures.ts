/**
 * Body measurements (CHARACTER-EDITOR-PORT P2, board A31): real sizes of a character, read from its shaped mesh and
 * changed through factors on its own skeleton (bone lengths and thickness), so they work on any body that meets the
 * character contract. A recipe keeps the factors (1 = the body as made) and the pinned sizes in metres; the editor
 * shows centimetres or inches.
 */

/** Every measure the editor shows, in the board's order (height is the shape's own factor). */
export const BODY_MEASURES = [
  'shoulders',
  'chest',
  'torso',
  'waist',
  'hips',
  'neck',
  'neckLength',
  'arm',
  'upperArm',
  'forearm',
  'leg',
  'thigh',
  'calf',
] as const;
export type BodyMeasure = (typeof BODY_MEASURES)[number];
/** What a pin can hold: a measure or the standing height. */
export type BodySize = BodyMeasure | 'height';
export const BODY_SIZES: readonly BodySize[] = ['height', ...BODY_MEASURES];

export interface BodyMeasureInfo {
  label: string;
  /** Round the body (a tape) or along it (a ruler). */
  kind: 'girth' | 'length';
  /** What it measures, for the tooltip. */
  hint: string;
  /** Factor limits (1 = the body as made). */
  min: number;
  max: number;
}

const girth = (label: string, hint: string): BodyMeasureInfo => ({ label, kind: 'girth', hint, min: 0.7, max: 1.45 });
const length = (label: string, hint: string, min = 0.85, max = 1.15): BodyMeasureInfo => ({
  label,
  kind: 'length',
  hint,
  min,
  max,
});

export const BODY_MEASURE_INFO: Record<BodyMeasure, BodyMeasureInfo> = {
  shoulders: length('Shoulders', 'Width across the shoulders, outside the arms', 0.85, 1.25),
  chest: girth('Chest', 'Round the chest under the arms'),
  torso: length('Torso', 'Hips to the base of the neck'),
  waist: girth('Waist', 'Round the narrowest part of the waist'),
  hips: girth('Hips', 'Round the widest part of the hips'),
  neck: girth('Neck', 'Round the middle of the neck'),
  neckLength: length('Neck length', 'Base of the neck to the head', 0.75, 1.3),
  arm: length('Arm', 'Shoulder joint to the wrist'),
  upperArm: girth('Upper arm', 'Round the middle of the upper arm'),
  forearm: girth('Forearm', 'Round the forearm near the elbow'),
  leg: length('Leg', 'Hip joint to the floor'),
  thigh: girth('Thigh', 'Round the top of the thigh'),
  calf: girth('Calf', 'Round the widest part of the calf'),
};

/** The board's groups, folded in the panel. */
export const BODY_MEASURE_GROUPS: ReadonlyArray<{ title: string; sizes: readonly BodySize[] }> = [
  { title: 'Whole body', sizes: ['height'] },
  { title: 'Upper torso', sizes: ['shoulders', 'chest', 'torso'] },
  { title: 'Lower torso', sizes: ['waist', 'hips'] },
  { title: 'Neck', sizes: ['neck', 'neckLength'] },
  { title: 'Arms', sizes: ['arm', 'upperArm', 'forearm'] },
  { title: 'Legs', sizes: ['leg', 'thigh', 'calf'] },
];

/**
 * Ready builds (board A31 chips): a width and girth factors. Appearance choices, never better or worse. Pinned sizes
 * are held after a build.
 */
export const BODY_BUILDS = {
  slim: {
    label: 'Slim',
    weight: 0.9,
    measures: { chest: 0.92, waist: 0.88, hips: 0.93, upperArm: 0.88, forearm: 0.92, thigh: 0.9, calf: 0.93, neck: 0.94 },
  },
  average: { label: 'Average', weight: 1, measures: {} },
  muscular: {
    label: 'Muscular',
    weight: 1.06,
    measures: { shoulders: 1.08, chest: 1.1, waist: 0.98, upperArm: 1.18, forearm: 1.1, thigh: 1.08, calf: 1.06, neck: 1.1 },
  },
  heavy: {
    label: 'Heavy',
    weight: 1.18,
    measures: { chest: 1.12, waist: 1.25, hips: 1.14, upperArm: 1.12, forearm: 1.06, thigh: 1.12, calf: 1.06, neck: 1.1 },
  },
} as const satisfies Record<string, { label: string; weight: number; measures: Partial<Record<BodyMeasure, number>> }>;
export type BodyBuild = keyof typeof BODY_BUILDS;
export const BODY_BUILD_NAMES = Object.keys(BODY_BUILDS) as BodyBuild[];

/** Metres to the editor's unit (cm or in), rounded for display. */
export function sizeIn(metres: number, unit: 'cm' | 'in'): number {
  return unit === 'cm' ? Math.round(metres * 1000) / 10 : Math.round((metres / 0.0254) * 10) / 10;
}

/**
 * A typed size (board A51): `84`, `84cm`, `33in`, `+2`, `-10%`, `84+2`. Plain numbers are in the editor's unit; the
 * result is in metres, or null when the text is not a size.
 */
export function parseSize(text: string, current: number, unit: 'cm' | 'in'): number | null {
  const clean = text.trim().toLowerCase().replace(/\s+/g, '').replace(',', '.');
  const unitOf = (u: string | undefined) => (u === 'in' || u === '"' ? 0.0254 : u === 'mm' ? 0.001 : u === 'm' ? 1 : u === 'cm' ? 0.01 : unit === 'in' ? 0.0254 : 0.01);
  const percent = /^([+-])(\d+(?:\.\d+)?)%$/.exec(clean);
  if (percent) return current * (1 + (percent[1] === '-' ? -1 : 1) * (Number(percent[2]) / 100));
  const relative = /^([+-])(\d+(?:\.\d+)?)(cm|mm|in|"|m)?$/.exec(clean);
  if (relative) return current + (relative[1] === '-' ? -1 : 1) * Number(relative[2]) * unitOf(relative[3]);
  const sum = /^(\d+(?:\.\d+)?)(cm|mm|in|"|m)?([+-])(\d+(?:\.\d+)?)(cm|mm|in|"|m)?$/.exec(clean);
  if (sum) {
    const u = unitOf(sum[2] ?? sum[5]);
    return Number(sum[1]) * u + (sum[3] === '-' ? -1 : 1) * Number(sum[4]) * unitOf(sum[5] ?? sum[2]);
  }
  const plain = /^(\d+(?:\.\d+)?)(cm|mm|in|"|m)?$/.exec(clean);
  if (plain) return Number(plain[1]) * unitOf(plain[2]);
  return null;
}
