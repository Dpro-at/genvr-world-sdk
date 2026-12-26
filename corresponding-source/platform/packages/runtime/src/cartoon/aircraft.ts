import { BackSide, Box3, BufferGeometry, Color, Float32BufferAttribute, Matrix3, Matrix4, Vector3, type Mesh, type MeshPhongMaterial, type Object3D } from 'three/webgpu';
import type { GeneratedBuild, GeneratedMesh } from '../generators.js';
import { make } from './aircraft-shapes.js';

/** Order of the drawing board; the place in the list is the number of the shape. */
export const AIRCRAFT_KINDS = ['small-plane', 'passenger-plane', 'jet', 'biplane', 'helicopter', 'drone', 'glider', 'airship', 'rocket'] as const;
export type AircraftKind = (typeof AIRCRAFT_KINDS)[number];
export interface AircraftChoices { kind: AircraftKind; scale: number }

const WARM = new Color(0xffefd5), SHADE = new Color(0x513868);

/** One level as two meshes, the painted body and its dark line: nose along -Z, on the ground, in metres. */
function flatten(root: Object3D, place: Matrix4, body: string, line: string): GeneratedMesh[] {
  const kept = [0, 1].map(() => ({ position: [] as number[], normal: [] as number[], color: [] as number[] }));
  const p = new Vector3(), n = new Vector3(), c = new Color(), turn = new Matrix3(), full = new Matrix4();
  root.traverse((part) => {
    const mesh = part as Mesh;
    if (!mesh.isMesh) return;
    const material = mesh.material as MeshPhongMaterial, ink = material.side === BackSide, { position, normal, color } = mesh.geometry.attributes, { index } = mesh.geometry;
    const out = kept[ink ? 1 : 0]!, count = index ? index.count : position!.count;
    full.multiplyMatrices(place, mesh.matrixWorld);
    turn.getNormalMatrix(full);
    for (let i = 0; i < count; i += 1) {
      // The line is a bigger shell seen from its inside, so its faces turn round.
      const corner = ink ? i - (i % 3) + [0, 2, 1][i % 3]! : i, k = index ? index.getX(corner) : corner;
      p.fromBufferAttribute(position!, k).applyMatrix4(full);
      n.fromBufferAttribute(normal!, k).applyMatrix3(turn).normalize();
      if (material.vertexColors && color) c.fromBufferAttribute(color, k); else c.copy(material.color);
      if (!ink) {
        // Painted light and shade, as in the drawings.
        const light = n.y * 0.86 - n.x * 0.31 + n.z * 0.17;
        if (light < -0.16) c.multiplyScalar(0.63).lerp(SHADE, 0.22);
        else if (light > 0.72) c.multiplyScalar(1.09);
        if (light > 0.9) c.lerp(WARM, 0.048);
      } else n.negate();
      out.position.push(p.x, p.y, p.z); out.normal.push(n.x, n.y, n.z); out.color.push(c.r, c.g, c.b);
    }
  });
  return kept.flatMap((data, i) => {
    if (!data.position.length) return [];
    const geometry = new BufferGeometry();
    for (const name of ['position', 'normal', 'color'] as const) geometry.setAttribute(name, new Float32BufferAttribute(data[name], 3));
    return [{ geometry, material: i ? line : body }];
  });
}

export function buildAircraft(choices: AircraftChoices, body: string, line: string): GeneratedBuild {
  const id = AIRCRAFT_KINDS.indexOf(choices.kind) + 1, place = new Matrix4();
  // The shapes look along -X; the window of the rocket along +Z.
  const facing = choices.kind === 'rocket' ? Math.PI : -Math.PI / 2;
  let boxes: { center: readonly number[]; half: readonly number[] }[] = [];
  const levels = [0, 1, 2].map((level) => {
    const { root } = make(id, level) as { root: Object3D };
    root.updateMatrixWorld(true);
    if (level === 0) {
      const all = new Box3().setFromObject(root, true), middle = all.getCenter(new Vector3());
      place.makeTranslation(-middle.x, -all.min.y, -middle.z).premultiply(new Matrix4().makeRotationY(facing)).premultiply(new Matrix4().makeScale(choices.scale, choices.scale, choices.scale));
      all.applyMatrix4(place);
      boxes = (root.userData.colliders as { center: number[]; size: number[] }[]).map(({ center, size }) => {
        const middleOf = new Vector3(...(center as [number, number, number])), half = new Vector3(...(size as [number, number, number])).multiplyScalar(0.5);
        const box = new Box3(middleOf.clone().sub(half), middleOf.clone().add(half)).applyMatrix4(place).intersect(all);
        return { center: box.getCenter(new Vector3()).toArray(), half: box.getSize(new Vector3()).multiplyScalar(0.5).toArray() };
      });
    }
    return flatten(root, place, body, line);
  });
  return { levels, solid: { positions: new Float32Array(), indices: new Uint32Array(), boxes } };
}
