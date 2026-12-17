import { BufferAttribute, BufferGeometry, DoubleSide, Group, MeshStandardNodeMaterial, SkinnedMesh, type Material, type Matrix4, type Skeleton } from 'three/webgpu';
import type { GarmentMesh } from './clothes.js';

/** The garments of `makeClothes` as skinned meshes on the body's skeleton (board A23). */
export function clothesObject(garments: GarmentMesh[], skeleton: Skeleton, bindMatrix: Matrix4): Group {
  const group = new Group();
  group.name = 'avatar-clothes';
  for (const garment of garments) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(garment.position, 3));
    geometry.setAttribute('normal', new BufferAttribute(garment.normal, 3));
    geometry.setAttribute('skinIndex', new BufferAttribute(garment.skinIndex, 4));
    geometry.setAttribute('skinWeight', new BufferAttribute(garment.skinWeight, 4));
    geometry.setIndex(new BufferAttribute(garment.index, 1));
    geometry.computeBoundingSphere();
    const lens = garment.kind === 'lens';
    const material = new MeshStandardNodeMaterial({
      color: garment.color,
      side: DoubleSide,
      roughness: lens ? 0.08 : garment.slot === 'glasses' ? 0.35 : 0.88,
      metalness: garment.slot === 'glasses' && !lens ? 0.3 : 0,
      ...(lens ? { transparent: true, opacity: 0.82 } : {}),
    });
    const mesh = new SkinnedMesh(geometry, material);
    mesh.name = `avatar-${garment.slot}${lens ? '-lens' : ''}`;
    mesh.frustumCulled = false;
    mesh.castShadow = !lens;
    mesh.userData.slot = garment.slot;
    mesh.bind(skeleton, bindMatrix);
    group.add(mesh);
  }
  return group;
}

export function disposeClothes(group: Group): void {
  group.removeFromParent();
  group.traverse((child) => {
    if (child instanceof SkinnedMesh) {
      child.geometry.dispose();
      (child.material as Material).dispose();
    }
  });
}
