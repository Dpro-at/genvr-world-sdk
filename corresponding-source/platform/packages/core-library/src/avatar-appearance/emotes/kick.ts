import { at, defineAnimation } from '../_animation.js';

/** A short pass of a ball with the right foot. */
export default defineAnimation({
  slug: 'kick', name: 'Kick', clip: 'Kick', subcategory: 'emotes', kind: 'once', duration: 0.7,
  keys: [at(0, {}), at(0.18, { RightUpLeg: [28, 0, 0], RightLeg: [45, 0, 0] }), at(0.34, { RightUpLeg: [-48, 0, 0], RightLeg: [8, 0, 0] }), at(0.7, {})],
});
