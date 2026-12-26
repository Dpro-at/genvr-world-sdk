import { FrontSide, MeshBasicNodeMaterial, MeshStandardNodeMaterial, TSL, type BufferGeometry, type Material, type Texture } from 'three/webgpu';
import type { LoadedPackage } from '../item-packages.js';

/**
 * Models painted like a drawing carry their light in the paint. Unlit they would shine at night, fully lit their
 * paint would get dark twice: so the whole model takes the light a flat ground takes there, by day and by night,
 * and keeps its painted light and shade. It throws a shadow but takes none. The line stays plain.
 */
export function paintedModel(model: LoadedPackage): void {
  const made = new Map<Material, Material>();
  for (const mesh of [...model.meshes, ...model.lods.flat()]) {
    const old = mesh.material as Material & { map?: Texture | null; color?: { getHex(): number } };
    let next = made.get(old);
    if (!next) {
      if (old.map) {
        const paint = new MeshStandardNodeMaterial({ roughness: 0.85, side: FrontSide });
        const color = TSL.texture(old.map).rgb.mul(1.2);
        paint.colorNode = (mesh.geometry as BufferGeometry).hasAttribute('color') ? color.mul(TSL.vertexColor().rgb) : color;
        paint.normalNode = TSL.cameraViewMatrix.mul(TSL.vec4(0, 1, 0, 0)).xyz.normalize();
        paint.receivedShadowNode = TSL.Fn(() => TSL.float(1)) as never;
        next = paint;
      } else {
        next = new MeshBasicNodeMaterial({ color: old.color?.getHex() ?? 0, side: FrontSide });
        // Its near side would put the whole thing in its own shadow.
        next.shadowSide = FrontSide;
      }
      made.set(old, next);
    }
    mesh.material = next;
  }
  for (const old of made.keys()) old.dispose();
}
