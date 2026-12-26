// Measures the trees and ground plants of the Simple style and writes core-library/src/3d-models/cartoon/_tree-sizes.ts.
// Run after a change of runtime/src/cartoon or of the kinds: node tooling/measure-trees.mjs
import { build } from 'esbuild';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const made = await build({
  stdin: { contents: `export { buildTree } from '${at('../../runtime/src/cartoon/trees.ts')}'; export { TREE_KINDS } from '${at('../../core-library/src/3d-models/cartoon/_tree-kinds.ts')}'; export { buildPlants } from '${at('../../runtime/src/cartoon/plants.ts')}'; export { PLANT_ITEMS } from '${at('../../core-library/src/3d-models/cartoon/_plant-kinds.ts')}'; export { buildMountain } from '${at('../../runtime/src/cartoon/mountain.ts')}'; export { buildGround } from '${at('../../runtime/src/cartoon/ground.ts')}'; export { GROUND_ITEMS } from '${at('../../core-library/src/3d-models/cartoon/_ground-kinds.ts')}'; export { buildAircraft } from '${at('../../runtime/src/cartoon/aircraft.ts')}'; export { AIRCRAFT_ITEMS } from '${at('../../core-library/src/3d-models/cartoon/_aircraft-kinds.ts')}'; export { LAND_KINDS } from '${at('../../core-library/src/3d-models/cartoon/_land-kinds.ts')}';`, resolveDir: at('..'), loader: 'ts' },
  bundle: true, write: false, format: 'esm', platform: 'node', absWorkingDir: at('..'), alias: { 'three/webgpu': 'three' },
});
const { buildTree, TREE_KINDS, buildPlants, PLANT_ITEMS, buildMountain, LAND_KINDS, buildGround, GROUND_ITEMS, buildAircraft, AIRCRAFT_ITEMS } = await import(`data:text/javascript;base64,${Buffer.from(made.outputFiles[0].text).toString('base64')}`);
const round = (value) => Math.round(value * 1000) / 1000;
const rows = [...TREE_KINDS, ...PLANT_ITEMS, ...LAND_KINDS, ...GROUND_ITEMS.map((g) => [g.slug, g.name, { kind: g.kind, fence: g.fence, width: 2.2, scale: 1, seed: 1 }]), ...AIRCRAFT_ITEMS.map((a) => [a.slug, a.name, { kind: a.kind, scale: 1, aircraft: true }])].map(([slug, , kind]) => {
  const { levels, blocks } = kind.aircraft ? buildAircraft(kind, '', '') : 'fence' in kind ? buildGround(kind, '', '') : 'path' in kind ? buildMountain(kind, '') : kind.shape ? buildTree({ finish: 'leaves', leaves: 'green', snow: 0, lights: false, width: 1, ...kind }, '', '') : buildPlants({ spread: 0, density: 1, ...kind }, '');
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  let triangles = 0;
  for (const { geometry } of levels[0]) {
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    ['x', 'y', 'z'].forEach((axis, i) => { min[i] = Math.min(min[i], box.min[axis]); max[i] = Math.max(max[i], box.max[axis]); });
    triangles += geometry.getAttribute('position').count / 3;
  }
  console.log(slug, levels.map((level) => level.reduce((sum, m) => sum + m.geometry.getAttribute('position').count / 3, 0)).join(' / '), max.map(round).join(' '));
  const list = (values) => `[${values.map(round).join(', ')}]`;
  return `  '${slug}': { triangles: ${triangles}, min: ${list(min)}, max: ${list(max)}${blocks ? `, blocks: { min: ${list(blocks.min)}, max: ${list(blocks.max)} }` : ''} },`;
});
await writeFile(at('../../core-library/src/3d-models/cartoon/_tree-sizes.ts'), `/** Measured sizes of the trees and plants at their own choices. Written by world-sdk/tooling/measure-trees.mjs; do not edit. */
export interface TreeSize {
  triangles: number;
  min: readonly number[];
  max: readonly number[];
  blocks?: { min: readonly number[]; max: readonly number[] };
}
export const TREE_SIZES: Readonly<Record<string, TreeSize>> = {
${rows.join('\n')}
};
`);
