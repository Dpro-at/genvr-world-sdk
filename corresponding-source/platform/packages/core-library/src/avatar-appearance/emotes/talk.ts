import { armPose, at, defineAnimation, type Pose } from '../_animation.js';

/** Talking with the hands: one opens, then the other, with small nods. */
const say = (left: number, right: number, head: [number, number, number]): Pose => {
  const l = armPose('Left', [0.25, -0.9, 0.35], [0.15, -0.5 + left, 0.8], [-0.4, 0.8, 0.3]), r = armPose('Right', [-0.25, -0.9, 0.35], [-0.15, -0.5 + right, 0.8], [0.4, 0.8, 0.3]);
  return { LeftArm: l.arm, LeftForeArm: l.fore, RightArm: r.arm, RightForeArm: r.fore, Head: head };
};
export default defineAnimation({
  slug: 'talk', name: 'Talk', clip: 'Talk', subcategory: 'emotes', kind: 'loop', duration: 3.2, grip: 0.15,
  keys: [at(0, say(0, 0, [0, 0, 0])), at(0.4, say(0, 0.8, [5, -6, 0])), at(0.8, say(0.1, 0.4, [-2, -6, 0])), at(1.2, say(0.1, 0.9, [5, 0, 0])), at(1.7, say(0.7, 0.2, [0, 8, 0])), at(2.1, say(0.9, 0.7, [6, 6, 0])), at(2.6, say(0.5, 0.5, [-3, 0, 4])), at(3.2, say(0, 0, [0, 0, 0]))],
});
