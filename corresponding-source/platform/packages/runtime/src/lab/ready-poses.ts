import type { ReadyPose } from '@genvr/contracts';
import { LAB_POSE_KEYS, labMirror, labPoseLimit, labStandPose, labTPose, type LabPose } from './pose.js';

/**
 * The ready poses of the Avatar's Pose view (board A24), as pose-panel slider values. Each one is made from standing
 * and passes the joint law, so it works on every body the moves play on.
 */
const CHANGES: Record<ReadyPose, Readonly<Record<string, number>>> = {
  'a-pose': { 'L.arm.up': 45, 'R.arm.up': 45, 'L.arm.forward': 0, 'R.arm.forward': 0, 'L.elbow.bend': 10, 'R.elbow.bend': 10, 'L.hand.fist': 10, 'R.hand.fist': 10 },
  't-pose': {},
  relaxed: { 'head.nod': 4, 'spine.side': 2, 'L.leg.out': 4, 'R.leg.out': 4, 'L.leg.twist': 6, 'R.leg.twist': 6 },
  stride: {
    'L.leg.forward': 28, 'L.knee.bend': 8, 'R.leg.forward': -14, 'R.knee.bend': 22, 'R.ankle.bend': 18,
    'R.arm.forward': 35, 'R.elbow.bend': 30, 'L.arm.forward': -25, 'L.elbow.bend': 15, 'spine.turn': -6,
  },
  reach: { 'R.arm.up': 165, 'R.arm.forward': 35, 'R.elbow.bend': 5, 'R.hand.fist': 0, 'head.nod': -18, 'spine.side': -6, 'R.ankle.bend': 25 },
  wave: { 'R.arm.up': 100, 'R.arm.forward': 15, 'R.elbow.bend': 105, 'R.elbow.twist': 40, 'R.hand.fist': 0, 'R.hand.spread': 12, 'head.tilt': 6 },
};

/** A ready pose at full strength. */
export function readyPose(id: ReadyPose): LabPose {
  if (id === 't-pose') return labTPose();
  return labPoseLimit(labStandPose(), CHANGES[id]).pose;
}

/**
 * A pose at a strength (0: standing, 1: the pose, up to 1.5 for more), inside the joint law; mirrored when asked.
 * `stopped` names the sliders the joint law held back.
 */
export function posedAt(pose: LabPose, strength: number, mirror = false): { pose: LabPose; stopped: string[] } {
  const stand = labStandPose();
  const s = Math.max(0, Math.min(1.5, strength));
  const asked: Record<string, number> = {};
  for (const key of LAB_POSE_KEYS) {
    const from = stand[key] ?? 0, to = pose[key] ?? from;
    if (Math.abs(to - from) > 1e-6) asked[key] = from + (to - from) * s;
  }
  const limited = labPoseLimit(stand, asked);
  return { pose: mirror ? labMirror(limited.pose) : limited.pose, stopped: limited.stopped };
}
