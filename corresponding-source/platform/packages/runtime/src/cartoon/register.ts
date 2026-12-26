import { BackSide, DoubleSide, FrontSide, MeshBasicNodeMaterial, MeshStandardNodeMaterial, TSL } from 'three/webgpu';
import type { GeneratedParam } from '@genvr/core-library';
import { AIRCRAFT_KINDS, buildAircraft, type AircraftChoices } from './aircraft.js';
import { buildGround, FENCES, GROUND_KINDS, type GroundChoices } from './ground.js';
import { buildMountain, type MountainChoices } from './mountain.js';
import { buildPlants, PLANT_COLORS, PLANT_KINDS, type PlantChoices, type PlantColor } from './plants.js';
import { registerGenerator, registerGeneratorMaterial } from '../generators.js';
import { buildTree, LEAF_COLORS, TREE_FINISHES, TREE_FRUITS, TREE_SHAPES, type LeafColor, type TreeChoices } from './trees.js';

export const TREE_GENERATOR = 'cartoon.tree', PLANT_GENERATOR = 'cartoon.plant', MOUNTAIN_GENERATOR = 'cartoon.mountain', GROUND_GENERATOR = 'cartoon.ground', AIRCRAFT_GENERATOR = 'cartoon.aircraft';
const GROUND = 'cartoon.ground', OUTLINE = 'cartoon.outline';
const TREE = 'cartoon.tree', LIGHTS = 'cartoon.lights';

/** Leaves are seen from both sides and keep the light of the round mass they sit on, so nothing turns black. */
function treeMaterial(): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.85, side: DoubleSide });
  material.normalNode = TSL.normalViewGeometry;
  return material;
}

/** Stones, wood, dirt and grass: as bright under the sky of a place as in the pictures, and no shadow stripes on themselves. */
function groundMaterial(): MeshStandardNodeMaterial {
  const material = treeMaterial();
  material.colorNode = TSL.vertexColor().rgb.mul(1.5);
  material.vertexColors = false;
  material.shadowSide = BackSide;
  return material;
}

/** Holiday lights shine by themselves, by day and by night. */
function lightsMaterial(): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.4, side: DoubleSide });
  material.emissiveNode = TSL.vertexColor().rgb.mul(0.75);
  return material;
}

/** The thin dark line around stones and wood: a slightly bigger shell, seen only from its inside. */
function outlineMaterial(): MeshBasicNodeMaterial {
  const material = new MeshBasicNodeMaterial({ vertexColors: true, side: FrontSide });
  // Its near side would put the whole thing in its own shadow.
  material.shadowSide = FrontSide;
  return material;
}

const one = <T extends string>(value: unknown, all: readonly T[]): T => all.find((v) => v === value) ?? all[0]!;
const number = (value: unknown, fallback: number) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);

/** Item parameters as choices; the limits were checked before, wrong words fall back to the first choice. */
export function treeChoices(params: Readonly<Record<string, GeneratedParam>>): TreeChoices {
  const fruit = one(params.fruit, TREE_FRUITS);
  return {
    ...(fruit === 'none' ? {} : { fruit }),
    shape: one(params.shape, TREE_SHAPES), finish: one(params.finish, TREE_FINISHES), leaves: one(params.leaves, Object.keys(LEAF_COLORS) as LeafColor[]),
    snow: number(params.snow, 0), lights: params.lights === true, height: number(params.height, 7), width: number(params.width, 1), seed: Math.floor(number(params.seed, 1)),
  };
}

export function plantChoices(params: Readonly<Record<string, GeneratedParam>>): PlantChoices {
  return {
    kind: one(params.kind, PLANT_KINDS), color: one(params.color, Object.keys(PLANT_COLORS) as PlantColor[]), height: number(params.height, 0.5),
    spread: number(params.spread, 0), density: number(params.density, 1), seed: Math.floor(number(params.seed, 1)),
  };
}

export function mountainChoices(params: Readonly<Record<string, GeneratedParam>>): MountainChoices {
  return { height: number(params.height, 60), snow: number(params.snow, 0.62), trees: number(params.trees, 1), path: params.path !== false, seed: Math.floor(number(params.seed, 1)) };
}

export function groundChoices(params: Readonly<Record<string, GeneratedParam>>): GroundChoices {
  return { kind: one(params.kind, GROUND_KINDS), fence: one(params.fence, FENCES), width: number(params.width, 2.2), scale: number(params.scale, 1), seed: Math.floor(number(params.seed, 1)) };
}

export function aircraftChoices(params: Readonly<Record<string, GeneratedParam>>): AircraftChoices {
  return { kind: one(params.kind, AIRCRAFT_KINDS), scale: number(params.scale, 1) };
}

/** Registers the Simple style: trees, ground plants, the mountain, stones, fences, lanes and aircraft (five generators, many choices). */
export function registerCartoonNature(): void {
  registerGeneratorMaterial(TREE, treeMaterial);
  registerGeneratorMaterial(LIGHTS, lightsMaterial);
  registerGeneratorMaterial(GROUND, groundMaterial);
  registerGeneratorMaterial(OUTLINE, outlineMaterial);
  registerGenerator(TREE_GENERATOR, { build: (params) => buildTree(treeChoices(params), TREE, LIGHTS) });
  registerGenerator(PLANT_GENERATOR, { build: (params) => buildPlants(plantChoices(params), TREE) });
  registerGenerator(GROUND_GENERATOR, { build: (params) => buildGround(groundChoices(params), GROUND, OUTLINE) });
  registerGenerator(AIRCRAFT_GENERATOR, { build: (params) => buildAircraft(aircraftChoices(params), GROUND, OUTLINE) });
  registerGenerator(MOUNTAIN_GENERATOR, { build: (params) => buildMountain(mountainChoices(params), TREE) });
}
