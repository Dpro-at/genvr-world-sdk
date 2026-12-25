/** Slug, name and choices of the small ground things and lanes (`runtime/src/cartoon/ground.ts`); `solid` ones stop people. */
export interface GroundItem { slug: string; name: string; kind: string; fence: string; solid: boolean }

export const GROUND_ITEMS: readonly GroundItem[] = (
  [
    ['simple-lane', 'Dirt lane', 'lane', 'none', false],
    ['simple-lane-left-fence', 'Lane with left fence', 'lane', 'left', false],
    ['simple-lane-right-fence', 'Lane with right fence', 'lane', 'right', false],
    ['simple-lane-two-fences', 'Lane with two fences', 'lane', 'both', false],
    ['simple-winding-lane', 'Winding lane', 'winding-lane', 'none', false],
    ['simple-lane-bend-left', 'Lane bend with left fence', 'left-bend', 'left', false],
    ['simple-lane-bend-right', 'Lane bend with right fence', 'right-bend', 'right', false],
    ['simple-winding-lane-fences', 'Winding lane with fences', 'winding-lane', 'both', false],
    ['simple-lane-t-junction', 'Lane T junction', 't-junction', 'none', false],
    ['simple-lane-crossroads', 'Lane crossroads', 'crossroads', 'both', false],
    ['simple-gravel', 'Gravel', 'gravel', 'none', false],
    ['simple-pebbles', 'River pebbles', 'pebbles', 'none', false],
    ['simple-stepping-stone', 'Stepping stone', 'flat-stone', 'none', true],
    ['simple-split-rock', 'Split rock', 'split-rock', 'none', true],
    ['simple-moss-boulder', 'Moss boulder', 'moss-boulder', 'none', true],
    ['simple-stone-edging', 'Stone edging', 'stone-edging', 'none', true],
    ['simple-stone-wall', 'Dry stone wall', 'stone-wall', 'none', true],
    ['simple-timber-fence', 'Timber fence', 'timber-fence', 'none', true],
    ['simple-fallen-branch', 'Fallen branch', 'branch', 'none', false],
    ['simple-daisies', 'Wild daisies with stones', 'daisies', 'none', false],
  ] as const
).map(([slug, name, kind, fence, solid]) => ({ slug, name, kind, fence, solid }));
