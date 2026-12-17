import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Group,
  Matrix4,
  MeshStandardNodeMaterial,
  SkinnedMesh,
  SRGBColorSpace,
  type Material,
  type Skeleton,
} from 'three/webgpu';
import type { HairCards, HairCardsMesh } from './hair-cards.js';

/**
 * The cards of `hairCards` as skinned meshes on a body's head bone (board A22). The strand picture is drawn here
 * (our own: many thin strands with soft edges, thinning to the tip), so no hair file is needed; the colour is in
 * the vertices, root to tip.
 */

let strandPicture: CanvasTexture | null = null;
function strands(): CanvasTexture | null {
  if (strandPicture) return strandPicture;
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  if (!g) return null;
  const image = g.createImageData(size, size);
  let s = 12345;
  const rand = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
  // Two variants side by side (u 0–0.25 and 0.5–0.75), each a bundle of strands of random width and length.
  const alpha = new Float32Array(size * size);
  const shade = new Float32Array(size * size).fill(1);
  for (const start of [0, 0.5])
    for (let k = 0; k < 46; k++) {
      const x0 = (start + 0.01 + rand() * 0.23) * size;
      const width = 0.6 + rand() * 1.4;
      const end = 0.7 + rand() * 0.3;
      const tone = 0.75 + rand() * 0.45;
      const sway = (rand() - 0.5) * 6;
      for (let y = 0; y < size; y++) {
        const t = y / (size - 1);
        if (t > end) break;
        const x = x0 + sway * t * t;
        const w = width * (1 - 0.6 * (t / end));
        for (let px = Math.floor(x - w - 1); px <= Math.ceil(x + w + 1); px++) {
          if (px < 0 || px >= size) continue;
          const a = Math.max(0, 1 - Math.abs(px + 0.5 - x) / (w + 0.5)) * (t > end - 0.1 ? (end - t) / 0.1 : 1);
          const i = y * size + px;
          if (a > alpha[i]!) {
            alpha[i] = a;
            shade[i] = tone;
          }
        }
      }
    }
  for (let i = 0; i < size * size; i++) {
    const v = Math.round(Math.min(1, shade[i]!) * 255);
    image.data.set([v, v, v, Math.round(alpha[i]! * 255)], i * 4);
  }
  g.putImageData(image, 0, 0);
  strandPicture = new CanvasTexture(canvas);
  strandPicture.colorSpace = SRGBColorSpace;
  return strandPicture;
}

function geometryOf(part: HairCardsMesh, bone: number): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(part.position, 3));
  geometry.setAttribute('normal', new BufferAttribute(part.normal, 3));
  geometry.setAttribute('uv', new BufferAttribute(part.uv, 2));
  geometry.setAttribute('color', new BufferAttribute(part.color, 3));
  const count = part.position.length / 3;
  const index = new Uint16Array(count * 4);
  const weight = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    index[i * 4] = bone;
    weight[i * 4] = 1;
  }
  geometry.setAttribute('skinIndex', new BufferAttribute(index, 4));
  geometry.setAttribute('skinWeight', new BufferAttribute(weight, 4));
  geometry.setIndex(new BufferAttribute(part.index, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

/** The hair as one group of skinned meshes bound to `skeleton`; dispose with `disposeHair`. */
export function hairObject(cards: HairCards, skeleton: Skeleton, bindMatrix: Matrix4, headBone: number): Group {
  const group = new Group();
  group.name = 'avatar-hair-cards';
  const add = (part: HairCardsMesh | null, material: Material, name: string) => {
    if (!part) return;
    const mesh = new SkinnedMesh(geometryOf(part, headBone), material);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.bind(skeleton, bindMatrix);
    group.add(mesh);
  };
  const picture = strands();
  const cardMaterial = new MeshStandardNodeMaterial({ side: DoubleSide, vertexColors: true, roughness: 0.55, metalness: 0 });
  if (picture) {
    cardMaterial.map = picture;
    cardMaterial.alphaTest = 0.35;
    cardMaterial.alphaToCoverage = true;
  }
  add(cards.cards, cardMaterial, 'avatar-hair-strands');
  add(cards.cords, new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6, metalness: 0 }), 'avatar-hair-cords');
  add(cards.cap, new MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 }), 'avatar-hair-scalp');
  return group;
}

export function disposeHair(group: Group): void {
  group.removeFromParent();
  group.traverse((child) => {
    if (child instanceof SkinnedMesh) {
      child.geometry.dispose();
      (child.material as Material).dispose();
    }
  });
}
