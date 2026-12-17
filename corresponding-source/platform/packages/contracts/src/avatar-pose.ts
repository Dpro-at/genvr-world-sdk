import { z } from 'zod';

/**
 * Poses and moves of a character (board A24): ready poses, poses kept from the sliders or from a frame of a move
 * (body, and the face when asked), and a face track per move (the face changes as the move plays).
 */

/** The ready poses of the Pose view, in the order they are shown. */
export const READY_POSES = ['a-pose', 't-pose', 'relaxed', 'stride', 'reach', 'wave'] as const;
export type ReadyPose = (typeof READY_POSES)[number];
export const READY_POSE_LABEL: Record<ReadyPose, string> = {
  'a-pose': 'A pose',
  't-pose': 'T pose',
  relaxed: 'Relaxed',
  stride: 'Stride',
  reach: 'Reach',
  wave: 'Wave',
};

/** The faces a face track and a kept frame use: the expressions every body with a face can show. */
export const POSE_FACES = ['neutral', 'smile', 'angry', 'sad', 'surprised', 'thinking'] as const;
export type PoseFace = (typeof POSE_FACES)[number];

const Num = z.number().finite();
const Name = z.string().trim().min(1).max(60);

/** A frame of a move kept as it was: each bone's turn (quaternion x, y, z, w) by its name, and where the hips were. */
export const KeptFrame = z
  .object({
    bones: z.record(z.string().min(1).max(80), z.tuple([Num, Num, Num, Num])).refine((bones) => Object.keys(bones).length <= 160, 'at most 160 bones'),
    root: z.tuple([Num, Num, Num]),
  })
  .strict();
export type KeptFrame = z.infer<typeof KeptFrame>;

/** A pose kept with the character: slider values (the pose panel's names) or a kept frame, with or without the face. */
export const KeptPose = z
  .object({
    id: z.string().regex(/^[a-z0-9-]{1,40}$/),
    name: Name,
    sliders: z.record(z.string().min(1).max(40), Num).optional(),
    frame: KeptFrame.optional(),
    face: z.enum(POSE_FACES).optional(),
    /** The move and time (seconds) a frame was kept from. */
    from: z.object({ move: z.string().min(1).max(80), time: z.number().min(0).max(600) }).strict().optional(),
  })
  .strict()
  .refine((pose) => Boolean(pose.sliders) !== Boolean(pose.frame), 'a kept pose has sliders or a frame, not both');
export type KeptPose = z.infer<typeof KeptPose>;
export const MAX_KEPT_POSES = 24;

/** One key of a face track: from `at` (0 start .. 1 end of the move) the face shows `face`. */
export const FaceKey = z.object({ at: z.number().min(0).max(1), face: z.enum(POSE_FACES) }).strict();
export type FaceKey = z.infer<typeof FaceKey>;
export const FaceTrack = z
  .array(FaceKey)
  .max(16)
  .transform((keys) => [...keys].sort((a, b) => a.at - b.at));
export type FaceTrack = z.infer<typeof FaceTrack>;
export const FaceTracks = z.record(z.string().min(1).max(80), FaceTrack).refine((tracks) => Object.keys(tracks).length <= 64, 'at most 64 face tracks');
export type FaceTracks = z.infer<typeof FaceTracks>;

/** The face a track shows at `at` (0..1 of the move): the last key at or before it; neutral before the first. */
export function faceAt(track: readonly FaceKey[] | undefined, at: number): PoseFace {
  let face: PoseFace = 'neutral';
  for (const key of track ?? []) if (key.at <= at + 1e-9) face = key.face;
  return face;
}
