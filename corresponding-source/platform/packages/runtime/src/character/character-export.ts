import {
  AnimationClip, Bone, BufferAttribute, BufferGeometry, Group, Matrix4, Mesh, Object3D, Skeleton, SkinnedMesh,
  type Material,
} from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

/**
 * Board A25 Export character: the character as one GLB file, in its own rest pose, with the same skeleton, its face
 * shapes, its clothes and hair, and its idle move. Built beside the live avatar from its bind matrices, so the stage
 * is never posed or changed while exporting. Our own code; the exporter is the one in three.
 */

export type ExportDetail = 'full' | 'medium' | 'light';
export const EXPORT_DETAILS: readonly ExportDetail[] = ['full', 'medium', 'light'];
/** Share of the triangles each detail keeps. */
export const EXPORT_DETAIL_SHARE: Record<ExportDetail, number> = { full: 1, medium: 0.5, light: 0.25 };
/** The largest model, the same as the largest body the import takes. It goes to the folder in parts. */
export const MAX_EXPORT_BYTES = 64 * 1024 * 1024;
/** Pictures in the file are made no larger than this (px), by detail. */
export const EXPORT_TEXTURE_SIZE: Record<ExportDetail, number> = { full: 4096, medium: 1024, light: 512 };

export interface ExportOptions {
  detail: ExportDetail;
  /** Face shapes (morph targets) kept. */
  face: boolean;
  /** Clothes kept (the skin under them is left out, as on the stage). */
  clothes: boolean;
  /** The idle move kept as an animation. */
  idle: boolean;
}

export interface ExportCount {
  bones: number;
  triangles: number;
  faceShapes: number;
  meshes: number;
  /** The move kept with the model, or null. */
  move: string | null;
}

const trianglesOf = (geometry: BufferGeometry) => (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3;

/**
 * Fewer triangles by vertex clustering: vertices in one grid cell (and facing the same way) become one, the vertex
 * nearest the cell's middle, with all its own values (skin weights, face shape offsets, UVs) kept. Material groups stay.
 * `share` is the part of the triangles to keep (0..1); the grid is searched until the count is near it.
 */
export function simplifyGeometry(geometry: BufferGeometry, share: number): BufferGeometry {
  const position = geometry.getAttribute('position');
  const total = trianglesOf(geometry);
  if (share >= 0.999 || total < 64) return geometry;
  const count = position.count;
  const index = geometry.index ? Array.from(geometry.index.array as ArrayLike<number>) : Array.from({ length: count }, (_, i) => i);
  const normal = geometry.getAttribute('normal');
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    if (x < minX) minX = x; if (y < minY) minY = y; if (z < minZ) minZ = z;
    if (x > maxX) maxX = x; if (y > maxY) maxY = y; if (z > maxZ) maxZ = z;
  }
  const span = Math.max(maxX - minX, maxY - minY, maxZ - minZ, 1e-6);
  // Which way a vertex faces (6 ways), so thin parts (lips, eyelids, a sleeve's two sides) are not merged through.
  const facing = new Uint8Array(count);
  if (normal) for (let i = 0; i < count; i++) {
    const x = normal.getX(i), y = normal.getY(i), z = normal.getZ(i), ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
    facing[i] = ax >= ay && ax >= az ? (x > 0 ? 0 : 1) : ay >= az ? (y > 0 ? 2 : 3) : z > 0 ? 4 : 5;
  }
  const cluster = (cells: number) => {
    const size = span / cells;
    const keys = new Map<string, number>();
    const of = new Int32Array(count);
    for (let i = 0; i < count; i++) {
      const key = `${Math.floor((position.getX(i) - minX) / size)},${Math.floor((position.getY(i) - minY) / size)},${Math.floor((position.getZ(i) - minZ) / size)},${facing[i]}`;
      let id = keys.get(key);
      if (id === undefined) { id = keys.size; keys.set(key, id); }
      of[i] = id;
    }
    let kept = 0;
    for (let t = 0; t < index.length; t += 3) {
      const a = of[index[t]!]!, b = of[index[t + 1]!]!, c = of[index[t + 2]!]!;
      if (a !== b && b !== c && a !== c) kept++;
    }
    return { of, clusters: keys.size, kept };
  };
  // The finest grid that still gets down to the share.
  const want = total * share;
  let low = 4, high = 2048, best = cluster(low);
  while (high - low > 2) {
    const middle = Math.floor((low + high) / 2);
    const tried = cluster(middle);
    if (tried.kept <= want) { best = tried; low = middle; } else high = middle;
  }
  if (best.kept === 0) return geometry;
  // Each cluster's vertex: the one nearest its middle.
  const sum = new Float64Array(best.clusters * 4);
  for (let i = 0; i < count; i++) {
    const c = best.of[i]! * 4;
    sum[c] = sum[c]! + position.getX(i); sum[c + 1] = sum[c + 1]! + position.getY(i); sum[c + 2] = sum[c + 2]! + position.getZ(i); sum[c + 3] = sum[c + 3]! + 1;
  }
  const pick = new Int32Array(best.clusters).fill(-1), near = new Float64Array(best.clusters).fill(Infinity);
  for (let i = 0; i < count; i++) {
    const c = best.of[i]!, n = sum[c * 4 + 3]!;
    const d = (position.getX(i) - sum[c * 4]! / n) ** 2 + (position.getY(i) - sum[c * 4 + 1]! / n) ** 2 + (position.getZ(i) - sum[c * 4 + 2]! / n) ** 2;
    if (d < near[c]!) { near[c] = d; pick[c] = i; }
  }
  // New vertices in the order they are first used; triangles group by group.
  const newOf = new Int32Array(best.clusters).fill(-1);
  const from: number[] = [];
  const out: number[] = [];
  const groups = geometry.groups.length ? geometry.groups : [{ start: 0, count: index.length, materialIndex: 0 }];
  const outGroups: Array<{ start: number; count: number; materialIndex?: number }> = [];
  for (const group of groups) {
    const start = out.length;
    for (let t = group.start; t + 2 < Math.min(index.length, group.start + group.count); t += 3) {
      const corners = [best.of[index[t]!]!, best.of[index[t + 1]!]!, best.of[index[t + 2]!]!];
      if (corners[0] === corners[1] || corners[1] === corners[2] || corners[0] === corners[2]) continue;
      for (const c of corners) {
        if (newOf[c] === -1) { newOf[c] = from.length; from.push(pick[c]!); }
        out.push(newOf[c]!);
      }
    }
    outGroups.push({ start, count: out.length - start, ...(group.materialIndex !== undefined ? { materialIndex: group.materialIndex } : {}) });
  }
  const copy = (attribute: BufferAttribute) => {
    const size = attribute.itemSize;
    const array = new (attribute.array.constructor as new (length: number) => typeof attribute.array)(from.length * size);
    from.forEach((old, i) => { for (let k = 0; k < size; k++) (array as unknown as number[])[i * size + k] = (attribute.array as unknown as number[])[old * size + k]!; });
    return new BufferAttribute(array, size, attribute.normalized);
  };
  const made = new BufferGeometry();
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    if (attribute instanceof BufferAttribute) made.setAttribute(name, copy(attribute));
  }
  const morphsIn = geometry.morphAttributes as Record<string, Array<BufferAttribute | unknown> | undefined>;
  const morphsOut = made.morphAttributes as Record<string, BufferAttribute[]>;
  for (const [name, list] of Object.entries(morphsIn)) {
    if (!list) continue;
    morphsOut[name] = list.filter((one): one is BufferAttribute => one instanceof BufferAttribute).map((one) => { const c = copy(one); c.name = one.name; return c; });
  }
  made.morphTargetsRelative = geometry.morphTargetsRelative;
  made.setIndex(from.length > 65535 ? new BufferAttribute(new Uint32Array(out), 1) : new BufferAttribute(new Uint16Array(out), 1));
  for (const group of outGroups) made.addGroup(group.start, group.count, group.materialIndex);
  made.computeBoundingBox();
  made.computeBoundingSphere();
  return made;
}

/** A geometry for the file: shared attributes, another index, and face shapes kept or left out. */
function fileGeometry(source: BufferGeometry, options: ExportOptions, index?: BufferAttribute | null, groups?: ReadonlyArray<{ start: number; count: number; materialIndex?: number | undefined }>, reduce = true): BufferGeometry {
  const made = new BufferGeometry();
  for (const [name, attribute] of Object.entries(source.attributes)) made.setAttribute(name, attribute);
  if (options.face) {
    const morphsOut = made.morphAttributes as Record<string, unknown>;
    for (const [name, list] of Object.entries(source.morphAttributes)) if (list) morphsOut[name] = list;
    made.morphTargetsRelative = source.morphTargetsRelative;
  }
  const useIndex = index === undefined ? source.index : index;
  if (useIndex) made.setIndex(useIndex);
  for (const group of groups ?? source.groups) made.addGroup(group.start, group.count, group.materialIndex);
  return reduce ? simplifyGeometry(made, EXPORT_DETAIL_SHARE[options.detail]) : made;
}

export interface ExportInput {
  /** The avatar's root (identity, at the origin). */
  root: Object3D;
  /** The skeleton every skinned part uses. */
  skeleton: Skeleton;
  /** The drawn body: its shaped geometry, its own material (not a view mode's), and the index without clothes. */
  body?: { mesh: SkinnedMesh; geometry: BufferGeometry; material: Material | Material[]; undressed?: { index: BufferAttribute | null; groups: ReadonlyArray<{ start: number; count: number; materialIndex?: number | undefined }> } | null };
  options: ExportOptions;
  /** The idle move, when it is kept. */
  idle?: AnimationClip | null;
}

/** The character as a tree of its own (new bones in the rest pose, new meshes on shared geometry), and its counts. */
export function exportTree({ root, skeleton, body, options, idle }: ExportInput): { tree: Group; count: ExportCount; animations: AnimationClip[] } {
  root.updateMatrixWorld(true);
  const tree = new Group();
  tree.name = root.name || 'character';
  // Bones in the rest pose: each bind matrix is the bone's place at rest, in the avatar's space.
  const rootInverse = root.matrixWorld.clone().invert();
  const rest = skeleton.boneInverses.map((inverse) => rootInverse.clone().multiply(inverse.clone().invert()));
  const bones = skeleton.bones.map((old) => { const bone = new Bone(); bone.name = old.name; return bone; });
  skeleton.bones.forEach((old, i) => {
    const parent = skeleton.bones.indexOf(old.parent as Bone);
    const local = parent >= 0 ? rest[parent]!.clone().invert().multiply(rest[i]!) : rest[i]!.clone();
    local.decompose(bones[i]!.position, bones[i]!.quaternion, bones[i]!.scale);
    (parent >= 0 ? bones[parent]! : tree).add(bones[i]!);
  });
  const boneOf = new Map(skeleton.bones.map((old, i) => [old, bones[i]!]));
  let triangles = 0, meshes = 0;
  const faceShapes = new Set<string>();
  const skip = (object: Object3D) => object.name === 'avatar-outline' || (!options.clothes && object.name === 'avatar-clothes');
  // Hair cards are thin cards: fewer of them would leave holes, so they keep their detail.
  const visit = (object: Object3D, inHair = false): void => {
    if (!object.visible || skip(object)) return;
    const hair = inHair || object.name === 'avatar-hair-cards';
    if (object instanceof SkinnedMesh) {
      const own = object.skeleton;
      const mapped = own.bones.map((bone) => boneOf.get(bone));
      if (mapped.every(Boolean)) {
        const isBody = body?.mesh === object;
        const geometry = isBody
          ? fileGeometry(body!.geometry, options, options.clothes ? undefined : body!.undressed?.index ?? undefined, options.clothes ? undefined : body!.undressed?.groups)
          : fileGeometry(object.geometry, options, undefined, undefined, !hair);
        const mesh = new SkinnedMesh(geometry, isBody ? body!.material : object.material);
        mesh.name = object.name;
        if (options.face && object.morphTargetDictionary && Object.keys(geometry.morphAttributes).length) {
          mesh.morphTargetDictionary = { ...object.morphTargetDictionary };
          for (const name of Object.keys(object.morphTargetDictionary)) faceShapes.add(name);
        }
        tree.add(mesh);
        mesh.bind(new Skeleton(mapped as Bone[], own.boneInverses.map((m) => m.clone())), object.bindMatrix.clone());
        triangles += trianglesOf(geometry);
        meshes++;
      }
    } else if (object instanceof Mesh && object.geometry) {
      // A part held by a bone (glasses, a block body's blocks): on the same bone, at the same place to it.
      let holder: Object3D | null = object.parent;
      while (holder && !boneOf.has(holder as Bone)) holder = holder.parent;
      const mesh = new Mesh(object.geometry, object.material);
      mesh.name = object.name;
      const local = holder ? holder.matrixWorld.clone().invert().multiply(object.matrixWorld) : rootInverse.clone().multiply(object.matrixWorld);
      local.decompose(mesh.position, mesh.quaternion, mesh.scale);
      (holder ? boneOf.get(holder as Bone)! : tree).add(mesh);
      triangles += trianglesOf(object.geometry);
      meshes++;
    }
    for (const child of object.children) visit(child, hair);
  };
  visit(root);
  const animations = options.idle && idle ? [idle] : [];
  return { tree, count: { bones: bones.length, triangles: Math.round(triangles), faceShapes: faceShapes.size, meshes, move: animations[0]?.name ?? null }, animations };
}

/** The tree as GLB bytes; refuses a file larger than the import takes (64 MB). */
export async function exportGlb(tree: Group, animations: AnimationClip[], detail: ExportDetail = 'full'): Promise<ArrayBuffer> {
  const result = await new GLTFExporter().parseAsync(tree, { binary: true, onlyVisible: true, animations, maxTextureSize: EXPORT_TEXTURE_SIZE[detail] });
  if (!(result instanceof ArrayBuffer)) throw new Error('The model could not be written.');
  if (result.byteLength > MAX_EXPORT_BYTES) throw new Error(`The model is ${(result.byteLength / 1048576).toFixed(1)} MB; at most ${MAX_EXPORT_BYTES / 1048576} MB. Choose Medium or Light detail, or leave the face shapes out.`);
  return result;
}

/** For tests: the rest matrix of each bone of a tree, in the tree's space. */
export function restMatrices(tree: Group): Map<string, Matrix4> {
  tree.updateMatrixWorld(true);
  const out = new Map<string, Matrix4>();
  tree.traverse((object) => { if (object instanceof Bone) out.set(object.name, object.matrixWorld.clone()); });
  return out;
}
