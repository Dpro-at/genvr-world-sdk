import { AnimationClip, AnimationMixer, NumberKeyframeTrack, Quaternion, QuaternionKeyframeTrack, Vector3, VectorKeyframeTrack, type Bone, type KeyframeTrack, type Object3D } from 'three';

/** One canonical joint and the bone of the file it came from, both in the pose the mesh is bound in. */
export interface OwnMoveJoint {
  name: string;
  parent: number;
  bone: Bone;
  /** World rotation of the canonical joint when the file is in its bind pose. */
  bind: Quaternion;
  /** The file bone's world rotation in its bind pose. */
  source: Quaternion;
}

const FPS = 30;

/**
 * A complete character file (`asset.extras.girruCharacter`) brings its own moves. Each one is played on the file's own
 * skeleton and written down as turns of the canonical joints, so the character moves in GenVR exactly as it was made.
 * Face and cloth shapes keep their own keys; they are addressed to the converted mesh.
 */
export function ownMoves(root: Object3D, clips: readonly AnimationClip[], joints: readonly OwnMoveJoint[], origin: Vector3, scale: number, mesh: string): AnimationClip[] {
  const mixer = new AnimationMixer(root), out: AnimationClip[] = [];
  for (const clip of clips) {
    if (!Number.isFinite(clip.duration) || clip.duration <= 0 || clip.duration > 120) throw new Error(`Motion ${clip.name} has invalid duration (${clip.duration}s); maximum is 120 seconds.`);
    const action = mixer.clipAction(clip); action.play();
    const count = Math.max(2, Math.round(clip.duration * FPS) + 1), times = new Float32Array(count);
    const turns = joints.map(() => new Float32Array(count * 4)), places = joints.map(() => new Float32Array(count * 3));
    const worldTurn = joints.map(() => new Quaternion()), worldPlace = joints.map(() => new Vector3());
    const turn = new Quaternion(), place = new Vector3(), back = new Quaternion(), before = joints.map(() => new Quaternion());
    for (let frame = 0; frame < count; frame += 1) {
      const time = clip.duration * frame / (count - 1); times[frame] = time;
      // The last frame of a loop is the clip's end, not its start again.
      action.time = Math.min(time, clip.duration - 1e-5); mixer.update(0); root.updateMatrixWorld(true);
      joints.forEach((joint, i) => {
        joint.bone.matrixWorld.decompose(worldPlace[i]!, turn, place);
        worldPlace[i]!.sub(origin).multiplyScalar(scale);
        worldTurn[i]!.copy(turn).multiply(back.copy(joint.source).invert()).multiply(joint.bind);
        turn.copy(worldTurn[i]!); place.copy(worldPlace[i]!);
        if (joint.parent >= 0) {
          back.copy(worldTurn[joint.parent]!).invert(); turn.premultiply(back);
          place.sub(worldPlace[joint.parent]!).applyQuaternion(back);
        }
        if (frame && turn.dot(before[i]!) < 0) turn.set(-turn.x, -turn.y, -turn.z, -turn.w);
        before[i]!.copy(turn); turn.toArray(turns[i]!, frame * 4); place.toArray(places[i]!, frame * 3);
      });
    }
    mixer.stopAllAction(); mixer.uncacheClip(clip);
    const tracks: KeyframeTrack[] = [];
    joints.forEach((joint, i) => {
      tracks.push(new QuaternionKeyframeTrack(`mixamorig${joint.name}.quaternion`, times as unknown as number[], turns[i]! as unknown as number[]));
      const row = places[i]!;
      // Only joints that really travel (hips, a stretching spine) need places; the others keep their rest.
      if (joint.parent < 0 || row.some((value, k) => Math.abs(value - row[k % 3]!) > 1e-4)) tracks.push(new VectorKeyframeTrack(`mixamorig${joint.name}.position`, times as unknown as number[], row as unknown as number[]));
    });
    tracks.push(...shapeTracks(root, clip, mesh));
    out.push(new AnimationClip(clip.name, clip.duration, tracks));
  }
  return out;
}

/** The clip's shape keys, one track per shape name (a file stores one track per mesh with every shape side by side). */
function shapeTracks(root: Object3D, clip: AnimationClip, mesh: string): KeyframeTrack[] {
  const seen = new Set<string>(), out: KeyframeTrack[] = [];
  for (const track of clip.tracks) {
    if (!track.name.endsWith('.morphTargetInfluences')) continue;
    const key = track.name.slice(0, -'.morphTargetInfluences'.length);
    const owner = root.getObjectByProperty('uuid', key) ?? root.getObjectByName(key);
    let names: string[] = [];
    owner?.traverse(node => { const own = (node as { morphTargetDictionary?: Record<string, number> }).morphTargetDictionary; if (!names.length && own) names = Object.entries(own).sort((a, b) => a[1] - b[1]).map(([name]) => name); });
    const width = track.values.length / track.times.length;
    names.slice(0, width).forEach((name, k) => {
      if (seen.has(name)) return;
      const values = Array.from(track.times, (_, i) => track.values[i * width + k]!);
      if (values.every(value => Math.abs(value) < 1e-4)) return;
      seen.add(name); out.push(new NumberKeyframeTrack(`${mesh}.morphTargetInfluences[${name}]`, Array.from(track.times), values));
    });
  }
  return out;
}
