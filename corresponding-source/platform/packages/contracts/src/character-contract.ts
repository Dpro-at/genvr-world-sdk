/**
 * Character contract: what every body the Avatar editor opens must meet, so measurements, faces, hair, clothes and
 * moves work on any of them (our own base, the local test bodies, imported characters).
 *
 * - Skeleton `genvr-humanoid-52`: Mixamo-style joint names, one Hips root.
 * - At most 4 bone weights per vertex.
 * - Real height in metres (0.3–4).
 * - Face shapes with the 52 ARKit names; the 15 `viseme_*` mouth shapes when present, otherwise speech falls back to
 *   jawOpen.
 *
 * The check is pure data: the import, the editor and the `avatar_studio` tool all call it with what they read from a
 * model, and show the same list of problems.
 */
import { z } from 'zod';

export const HUMANOID_52_JOINTS = [
  'Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
  ...(['Left', 'Right'] as const).flatMap(side => [
    `${side}Shoulder`, `${side}Arm`, `${side}ForeArm`, `${side}Hand`,
    ...(['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'] as const).flatMap(finger => [1, 2, 3].map(n => `${side}Hand${finger}${n}`)),
    `${side}UpLeg`, `${side}Leg`, `${side}Foot`, `${side}ToeBase`,
  ]),
] as const;

/** Joints without which a body cannot stand, walk or wave; the rest (fingers, toes) only lose detail. */
export const CORE_JOINTS: readonly string[] = [
  'Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
  ...['Left', 'Right'].flatMap(side => ['Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot'].map(part => side + part)),
];

const SIDES = (names: readonly string[]) => names.flatMap(name => [`${name}Left`, `${name}Right`]);

export const ARKIT_52_SHAPES: readonly string[] = [
  ...SIDES(['eyeBlink', 'eyeLookDown', 'eyeLookIn', 'eyeLookOut', 'eyeLookUp', 'eyeSquint', 'eyeWide']),
  'jawForward', 'jawLeft', 'jawRight', 'jawOpen',
  'mouthClose', 'mouthFunnel', 'mouthPucker', 'mouthLeft', 'mouthRight',
  ...SIDES(['mouthSmile', 'mouthFrown', 'mouthDimple', 'mouthStretch']),
  'mouthRollLower', 'mouthRollUpper', 'mouthShrugLower', 'mouthShrugUpper',
  ...SIDES(['mouthPress', 'mouthLowerDown', 'mouthUpperUp']),
  'browDownLeft', 'browDownRight', 'browInnerUp', 'browOuterUpLeft', 'browOuterUpRight',
  'cheekPuff', 'cheekSquintLeft', 'cheekSquintRight', 'noseSneerLeft', 'noseSneerRight', 'tongueOut',
];

export const VISEME_SHAPES: readonly string[] = ['sil', 'PP', 'FF', 'TH', 'DD', 'kk', 'CH', 'SS', 'nn', 'RR', 'aa', 'E', 'I', 'O', 'U'].map(v => `viseme_${v}`);

export const MAX_INFLUENCES_PER_VERTEX = 4;
export const MIN_HEIGHT_METRES = 0.3;
export const MAX_HEIGHT_METRES = 4;

export interface CharacterContractInput {
  /** Every joint of the skeleton with its parent joint's name (null for a root). Prefixes like `mixamorig:` are fine. */
  joints: ReadonlyArray<{ name: string; parent: string | null }>;
  /** Names of the face (morph) shapes on the head mesh. */
  faceShapes: readonly string[];
  /** The largest number of non-zero bone weights on any one vertex. */
  maxInfluencesPerVertex: number;
  /** Standing height in metres, as the import measured it. */
  heightMetres: number;
}

export type ContractProblemCode =
  | 'missing-core-joints' | 'missing-detail-joints' | 'root' | 'too-many-influences' | 'height'
  | 'no-face-shapes' | 'missing-face-shapes';

export interface ContractProblem {
  code: ContractProblemCode;
  /** `error`: the editor cannot use the body. `warning`: it works, with less detail (said in `message`). */
  severity: 'error' | 'warning';
  message: string;
  names?: string[];
}

export interface CharacterContractReport {
  /** True when there is no error (warnings allowed). */
  ok: boolean;
  /** `genvr-humanoid-52` when all 52 joints are there. */
  rig: 'genvr-humanoid-52' | null;
  joints: { found: number; of: 52; missing: string[] };
  face: { arkit: number; of: 52; visemes: number; speech: 'visemes' | 'jaw' | 'none' };
  problems: ContractProblem[];
}

/** `mixamorig:LeftArm`, `mixamorigLeftArm`, `Armature|LeftArm` → `LeftArm`. */
export const standardJointName = (name: string): string => name.replace(/^.*[:|]/, '').replace(/^mixamorig/i, '');

export function checkCharacterContract(input: CharacterContractInput): CharacterContractReport {
  const problems: ContractProblem[] = [];
  const names = new Set(input.joints.map(joint => standardJointName(joint.name)));
  const missing = HUMANOID_52_JOINTS.filter(name => !names.has(name));
  const missingCore = missing.filter(name => CORE_JOINTS.includes(name));
  const missingDetail = missing.filter(name => !CORE_JOINTS.includes(name));
  if (missingCore.length) problems.push({ code: 'missing-core-joints', severity: 'error', names: missingCore, message: `The skeleton has no ${list(missingCore)}, so the body cannot stand or move.` });
  if (missingDetail.length) problems.push({ code: 'missing-detail-joints', severity: 'warning', names: missingDetail, message: `No ${list(missingDetail)}: fingers or toes will not bend.` });

  const roots = input.joints.filter(joint => joint.parent === null).map(joint => standardJointName(joint.name));
  if (roots.length !== 1 || roots[0] !== 'Hips') problems.push({ code: 'root', severity: 'error', names: roots, message: roots.length === 1 ? `The skeleton starts at ${roots[0]}; it must start at Hips.` : `The skeleton has ${roots.length} roots; it needs one, Hips.` });

  if (!(input.maxInfluencesPerVertex <= MAX_INFLUENCES_PER_VERTEX)) problems.push({ code: 'too-many-influences', severity: 'error', message: `Some points follow ${input.maxInfluencesPerVertex} bones; at most ${MAX_INFLUENCES_PER_VERTEX} are allowed.` });

  if (!(input.heightMetres >= MIN_HEIGHT_METRES && input.heightMetres <= MAX_HEIGHT_METRES)) problems.push({ code: 'height', severity: 'error', message: `The character is ${Number.isFinite(input.heightMetres) ? input.heightMetres.toFixed(2) + ' m' : 'of unknown height'}; it must be ${MIN_HEIGHT_METRES}–${MAX_HEIGHT_METRES} m tall.` });

  const shapes = new Set(input.faceShapes);
  const arkitMissing = ARKIT_52_SHAPES.filter(name => !shapes.has(name));
  const arkit = ARKIT_52_SHAPES.length - arkitMissing.length;
  const visemes = VISEME_SHAPES.filter(name => shapes.has(name)).length;
  if (arkit === 0) problems.push({ code: 'no-face-shapes', severity: 'warning', message: 'The face has no expression shapes: it will not smile, blink or move the mouth.' });
  else if (arkitMissing.length) problems.push({ code: 'missing-face-shapes', severity: 'warning', names: arkitMissing, message: `${arkitMissing.length} of 52 face shapes are missing (${list(arkitMissing)}).` });
  const speech = visemes === VISEME_SHAPES.length ? 'visemes' : shapes.has('jawOpen') ? 'jaw' : 'none';

  return {
    ok: !problems.some(problem => problem.severity === 'error'),
    rig: missing.length ? null : 'genvr-humanoid-52',
    joints: { found: HUMANOID_52_JOINTS.length - missing.length, of: 52, missing },
    face: { arkit, of: 52, visemes, speech },
    problems,
  };
}

function list(names: readonly string[]): string {
  return names.length <= 4 ? names.join(', ') : `${names.slice(0, 3).join(', ')} and ${names.length - 3} more`;
}

/** What an imported character keeps of its report, so the editor can say what it can do without loading it. */
export const CharacterContractSummary = z.object({
  rig: z.literal('genvr-humanoid-52').nullable(),
  joints: z.number().int().min(0).max(52),
  arkit: z.number().int().min(0).max(52),
  visemes: z.number().int().min(0).max(15),
  speech: z.enum(['visemes', 'jaw', 'none']),
}).strict();
export type CharacterContractSummary = z.infer<typeof CharacterContractSummary>;

export const summarizeCharacterContract = (report: CharacterContractReport): CharacterContractSummary =>
  ({ rig: report.rig, joints: report.joints.found, arkit: report.face.arkit, visemes: report.face.visemes, speech: report.face.speech });
