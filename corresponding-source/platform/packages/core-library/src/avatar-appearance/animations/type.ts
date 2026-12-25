import { armPose, at, defineAnimation, type Key, type Pose } from '../_animation.js';

/** Working at a desk: seated, both hands over the keyboard, the fingers' beat in the forearms, a look around at times. */
const legs: Pose = { LeftUpLeg: [-88, 0, 0], RightUpLeg: [-88, 0, 0], LeftLeg: [88, 0, 0], RightLeg: [88, 0, 0], hipsY: -0.38 };
const hands = (left: number, right: number, head: [number, number, number]): Pose => {
  const l = armPose('Left', [0.12, -0.82, 0.56], [-0.12, 0.02 + left, 0.99], [0, -1, 0]), r = armPose('Right', [-0.12, -0.82, 0.56], [0.12, 0.02 + right, 0.99], [0, -1, 0]);
  return { ...legs, LeftArm: l.arm, LeftForeArm: l.fore, RightArm: r.arm, RightForeArm: r.fore, Head: head };
};
const keys: Key[] = [];
for (let i = 0; i <= 24; i++) {
  const t = i * 0.15, side = i > 12 && i < 21 ? 14 : 0;
  keys.push(at(t, i === 0 || i === 24 ? hands(0, 0, [6, 0, 0]) : hands(i % 2 ? 0.16 : 0, i % 3 ? 0 : 0.16, [side ? 2 : 6, side, 0])));
}
export default defineAnimation({ slug: 'type', name: 'Type', clip: 'Type', subcategory: 'animations', kind: 'loop', duration: 3.6, grip: 0.4, keys });
