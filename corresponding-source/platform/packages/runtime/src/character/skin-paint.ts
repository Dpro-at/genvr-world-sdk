import {
  CanvasTexture,
  type Material,
  type MeshStandardMaterial,
  type SkinnedMesh,
  type Texture,
} from 'three';
import { FACE_LANDMARKS as L, SKIN_FINISH_ROUGHNESS, type CharacterMakeup } from '@genvr/contracts';
import { faceFrame, type FaceSculptInput } from './face-sculpt.js';
import { jointKey } from './measure.js';

/**
 * Skin tone, eye colour, lips, blush and eye shadow on a mesh body with its own texture (board A21). The body's
 * texture is often one picture for skin, eyes and clothes, so the painter finds which parts of the picture are skin
 * (the colour of the face), which are the eyes (skinned to the eye bones) and where the lips, cheeks and lids are
 * (the head's own frame, the same one face points use), and repaints only those pixels. Works in sRGB bytes.
 */

/** Region weights of one triangle: 0..1 each. */
export interface TriangleRegions {
  skin: Float32Array;
  eye: Float32Array;
  lips: Float32Array;
  blush: Float32Array;
  shadow: Float32Array;
}

export interface PaintMesh extends FaceSculptInput {
  uv: ArrayLike<number>;
  /** Vertex indices, three per triangle. */
  index: ArrayLike<number>;
}

type Rgb = [number, number, number];

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Inside an ellipse: 1 in the middle, fading to 0 at its edge. */
const ellipse = (u: number, v: number, cu: number, cv: number, ru: number, rv: number) =>
  1 - smoothstep(0.55, 1, Math.hypot((u - cu) / ru, (v - cv) / rv));

/** Where makeup goes on a face, in the head's frame (`u` half eye widths, `v` head heights from the eye line). */
export function makeupWeights(u: number, v: number): { lips: number; blush: number; shadow: number } {
  const mouthV = (L.upperLip.v + L.lowerLip.v) / 2;
  const lips = ellipse(u, v, 0, mouthV, L.mouthCorner.u * 1.05, ((L.upperLip.v - L.lowerLip.v) / 2) * 1.35);
  const side = Math.abs(u);
  const blush = ellipse(side, v, (L.cheek.u + L.cheekBone.u) / 2, (L.cheek.v + L.cheekBone.v) / 2, 0.55, 0.09);
  const lid = L.upperLid.v, brow = L.browMiddle.v;
  // On the lid, below the brow (the crease is about a quarter of the way from the lid to the brow).
  const shadow = v < lid - 0.01 ? 0 : ellipse(side, v, L.upperLid.u, lid + (brow - lid) * 0.25, 0.62, (brow - lid) * 0.34);
  return { lips, blush, shadow };
}

const chroma = ([r, g, b]: Rgb): [number, number] => {
  const sum = r + g + b || 1;
  return [r / sum, g / sum];
};
const luma = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/**
 * How much a texel is the face's skin (0..1): the same hue family as `ref`, in its range of light and shade; beards,
 * brows, clothes, teeth and the mouth fall off smoothly, so the tone change has no hard edges.
 */
export function skinLikeness(color: Rgb, ref: Rgb): number {
  const [cr, cg] = chroma(color), [rr, rg] = chroma(ref);
  const hue = Math.max(Math.abs(cr - rr) / 0.05, Math.abs(cg - rg) / 0.04);
  const light = luma(color) / Math.max(1e-3, luma(ref));
  return (1 - smoothstep(0.6, 1.05, hue)) * smoothstep(0.22, 0.45, light) * (1 - smoothstep(1.7, 2.2, light));
}

/** True when a colour reads as the same skin as `ref` (same hue family, lighter or darker shading allowed). */
export function looksLikeSkin(color: Rgb, ref: Rgb): boolean {
  const [cr, cg] = chroma(color), [rr, rg] = chroma(ref);
  const light = luma(color) / Math.max(1e-3, luma(ref));
  return Math.abs(cr - rr) < 0.045 && Math.abs(cg - rg) < 0.035 && light > 0.35 && light < 1.9;
}

/**
 * Region weights per triangle: skin by colour (compared with the face's own skin, sampled on the forehead and
 * cheekbones), eyes by the eye bones, makeup areas by the head's frame. `sample` reads the texture at a UV (0..1 sRGB).
 * Null for a body without a head.
 */
export function triangleRegions(
  mesh: PaintMesh,
  sample: (u: number, v: number) => Rgb,
  knownRef?: Rgb,
): { regions: TriangleRegions; ref: Rgb } | null {
  const found = faceFrame(mesh);
  if (!found) return null;
  const { frame, mask } = found;
  const { positions, uv, index, skinIndex, skinWeight, bones } = mesh;
  const count = positions.length / 3;
  const eyeBone = bones.map((bone) => Boolean(bone.name && /^(Left|Right)Eye$/.test(jointKey(bone.name))));
  const U = new Float32Array(count), V = new Float32Array(count), front = new Uint8Array(count), eyeOf = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    U[i] = (positions[i * 3]! - frame.centre) / frame.half;
    V[i] = (positions[i * 3 + 1]! - frame.eyeY) / frame.height;
    front[i] = mask[i]! >= 0.5 && positions[i * 3 + 2]! > frame.front - frame.height * 0.32 ? 1 : 0;
    for (let k = 0; k < 4; k++) if (eyeBone[skinIndex[i * 4 + k]!]) eyeOf[i]! += skinWeight[i * 4 + k]!;
  }
  // The face's own skin: forehead and both cheekbones (beards and brows sit elsewhere).
  const spots: Rgb[] = [];
  for (let i = 0; i < (knownRef ? 0 : count); i++) {
    if (!front[i] || eyeOf[i]! > 0.1) continue;
    const u = U[i]!, v = V[i]!;
    const forehead = Math.abs(u) < 0.4 && v > 0.17 && v < 0.27;
    const cheekBone = Math.abs(Math.abs(u) - L.cheekBone.u) < 0.25 && Math.abs(v - L.cheekBone.v) < 0.05;
    if (forehead || cheekBone) spots.push(sample(uv[i * 2]!, uv[i * 2 + 1]!));
  }
  if (!spots.length && !knownRef) return null;
  // The median of each channel resists stray dark or bright texels.
  const median = (c: 0 | 1 | 2) => spots.map((s) => s[c]).sort((a, b) => a - b)[spots.length >> 1]!;
  const ref: Rgb = knownRef ?? [median(0), median(1), median(2)];
  const triangles = index.length / 3;
  const regions: TriangleRegions = {
    skin: new Float32Array(triangles), eye: new Float32Array(triangles), lips: new Float32Array(triangles),
    blush: new Float32Array(triangles), shadow: new Float32Array(triangles),
  };
  for (let t = 0; t < triangles; t++) {
    const a = index[t * 3]!, b = index[t * 3 + 1]!, c = index[t * 3 + 2]!;
    const eye = (eyeOf[a]! + eyeOf[b]! + eyeOf[c]!) / 3;
    if (eye >= 0.5) {
      regions.eye[t] = 1;
      continue;
    }
    const cu = (uv[a * 2]! + uv[b * 2]! + uv[c * 2]!) / 3, cv = (uv[a * 2 + 1]! + uv[b * 2 + 1]! + uv[c * 2 + 1]!) / 3;
    if (looksLikeSkin(sample(cu, cv), ref)) regions.skin[t] = 1;
    if (!(front[a] && front[b] && front[c])) continue;
    let lips = 0, blush = 0, shadow = 0;
    for (const i of [a, b, c]) {
      const w = makeupWeights(U[i]!, V[i]!);
      lips += w.lips / 3; blush += w.blush / 3; shadow += w.shadow / 3;
    }
    regions.lips[t] = lips; regions.blush[t] = blush; regions.shadow[t] = shadow;
  }
  return { regions, ref };
}

// sRGB byte -> linear and back.
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});
const toByte = (linear: number) => {
  const c = Math.max(0, Math.min(1, linear));
  return Math.round((c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055) * 255);
};
const hexLinear = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16);
  return [LINEAR[(n >> 16) & 255]!, LINEAR[(n >> 8) & 255]!, LINEAR[n & 255]!];
};
const lumLinear = (c: Rgb) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

export interface SkinPaint {
  /** Skin tone (hex), or null to keep the texture's own. */
  skin: string | null;
  /** Iris colour (hex), or null. */
  eyes: string | null;
  makeup: CharacterMakeup;
}

/** Per-pixel masks of one texture (0..255): skin, eye, lips, blush, shadow; with the pixels any mask touches. */
export interface PixelMasks {
  skin: Uint8Array;
  eye: Uint8Array;
  lips: Uint8Array;
  blush: Uint8Array;
  shadow: Uint8Array;
  touched: Uint32Array;
  /** The face's own skin (sRGB 0..1) and the eyes' mean iris brightness (linear). */
  ref: Rgb;
  iris: number;
}

/** How much a pixel of the eye is iris (not the white, not the pupil), from its colour (linear). */
const irisOf = (r: number, g: number, b: number) => {
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b, max = Math.max(r, g, b);
  const sat = max > 0 ? (max - Math.min(r, g, b)) / max : 0;
  return Math.max(1 - smoothstep(0.35, 0.55, lum), smoothstep(0.15, 0.35, sat)) * smoothstep(0.004, 0.02, lum);
};

/** The mean brightness of the iris pixels (linear), for keeping the eye's pattern when its colour changes. */
export function irisBrightness(src: ArrayLike<number>, eye: Uint8Array): number {
  let sum = 0, weight = 0;
  for (let p = 0; p < eye.length; p++) {
    if (!eye[p]) continue;
    const r = LINEAR[src[p * 4]!]!, g = LINEAR[src[p * 4 + 1]!]!, b = LINEAR[src[p * 4 + 2]!]!;
    const w = irisOf(r, g, b);
    sum += w * (0.2126 * r + 0.7152 * g + 0.0722 * b);
    weight += w;
  }
  return weight > 0 ? sum / weight : 0.05;
}

/** Repaints the masked pixels of `src` into `out` (both RGBA bytes). Untouched pixels are copied as they are. */
export function paintPixels(src: ArrayLike<number>, out: Uint8ClampedArray, masks: PixelMasks, paint: SkinPaint): void {
  out.set(src as ArrayLike<number>);
  const ref = masks.ref.map((c) => LINEAR[Math.round(c * 255)]!) as Rgb;
  const skin = paint.skin ? hexLinear(paint.skin) : null;
  const ratio = skin ? (skin.map((c, k) => Math.max(0.03, Math.min(8, c / Math.max(1e-4, ref[k]!)))) as Rgb) : null;
  const eyes = paint.eyes ? hexLinear(paint.eyes) : null;
  const eyeScale = eyes ? 1 / Math.max(1e-4, masks.iris) : 0;
  const layer = (part: 'lips' | 'blush' | 'eyes') => {
    const one = paint.makeup[part];
    return one && one.amount > 0 ? { color: hexLinear(one.color), amount: one.amount } : null;
  };
  const lips = layer('lips'), blush = layer('blush'), shadow = layer('eyes');
  const refLum = lumLinear(ref);
  const tint = (c: Rgb): Rgb => {
    const l = Math.max(1e-4, lumLinear(c));
    return [c[0] / l, c[1] / l, c[2] / l];
  };
  const blushTint = blush ? tint(blush.color) : null;
  const lipsLum = lips ? Math.max(1e-4, lumLinear(lips.color)) : 1;
  for (const p of masks.touched) {
    const o = p * 4;
    let r = LINEAR[src[o]!]!, g = LINEAR[src[o + 1]!]!, b = LINEAR[src[o + 2]!]!;
    const s = masks.skin[p]! / 255;
    if (ratio && s > 0) {
      r += (r * ratio[0] - r) * s; g += (g * ratio[1] - g) * s; b += (b * ratio[2] - b) * s;
    }
    const e = masks.eye[p]! / 255;
    if (eyes && e > 0) {
      const w = irisOf(r, g, b) * e;
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) * eyeScale;
      r += (eyes[0] * lum - r) * w; g += (eyes[1] * lum - g) * w; b += (eyes[2] * lum - b) * w;
    }
    const lw = lips ? (masks.lips[p]! / 255) * lips.amount * 0.9 : 0;
    if (lw > 0) {
      // Lip colour with the texture's own shading (a "colour" blend).
      const k = (0.2126 * r + 0.7152 * g + 0.0722 * b) / lipsLum;
      r += (lips!.color[0] * k - r) * lw; g += (lips!.color[1] * k - g) * lw; b += (lips!.color[2] * k - b) * lw;
    }
    const bw = blush ? (masks.blush[p]! / 255) * blush.amount * 0.7 : 0;
    if (bw > 0) {
      r *= 1 + (blushTint![0] - 1) * bw; g *= 1 + (blushTint![1] - 1) * bw; b *= 1 + (blushTint![2] - 1) * bw;
    }
    const sw = shadow ? (masks.shadow[p]! / 255) * shadow.amount * 0.7 : 0;
    if (sw > 0) {
      const k = (0.2126 * r + 0.7152 * g + 0.0722 * b) / Math.max(1e-4, refLum);
      r += (shadow!.color[0] * k - r) * sw; g += (shadow!.color[1] * k - g) * sw; b += (shadow!.color[2] * k - b) * sw;
    }
    out[o] = toByte(r); out[o + 1] = toByte(g); out[o + 2] = toByte(b);
  }
}

/** True when the paint changes nothing (the texture as made is drawn). */
export const paintIsPlain = (paint: SkinPaint) =>
  !paint.skin && !paint.eyes && paint.makeup.finish === 'as-made' && !(['lips', 'blush', 'eyes'] as const).some((part) => (paint.makeup[part]?.amount ?? 0) > 0);

// ---------------------------------------------------------------------------------------------------------------
// In the browser: the texture's pixels, the masks drawn in UV space, and a canvas texture that replaces the map.

type Painted = MeshStandardMaterial & { roughnessMap: Texture | null };

interface MaterialPaint {
  material: Painted;
  map: Texture;
  roughnessMap: Texture | null;
  roughness: number;
  src: Uint8ClampedArray;
  out: ImageData;
  canvas: HTMLCanvasElement;
  texture: CanvasTexture;
  masks: PixelMasks;
  roughSrc: Uint8ClampedArray | null;
  roughOut: ImageData | null;
  roughCanvas: HTMLCanvasElement | null;
  roughTexture: CanvasTexture | null;
}

export interface SkinPainter {
  apply(paint: SkinPaint): void;
  /** Puts the body's own textures back. */
  dispose(): void;
}

const MAX_SIZE = 2048;

function pixelsOf(texture: Texture): { data: Uint8ClampedArray; width: number; height: number } | null {
  const image = texture.image as (CanvasImageSource & { width: number; height: number }) | undefined;
  if (!image || !image.width || !image.height || typeof document === 'undefined') return null;
  const scale = Math.min(1, MAX_SIZE / Math.max(image.width, image.height));
  const width = Math.round(image.width * scale), height = Math.round(image.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(image, 0, 0, width, height);
  return { data: context.getImageData(0, 0, width, height).data, width, height };
}

/** A canvas texture with the same sampling settings as the texture it stands for. */
function standIn(of: Texture, canvas: HTMLCanvasElement): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.flipY = of.flipY;
  texture.colorSpace = of.colorSpace;
  texture.wrapS = of.wrapS;
  texture.wrapT = of.wrapT;
  texture.channel = of.channel;
  texture.anisotropy = of.anisotropy;
  texture.offset.copy(of.offset);
  texture.repeat.copy(of.repeat);
  texture.rotation = of.rotation;
  texture.center.copy(of.center);
  return texture;
}

/**
 * Masks of one material's triangles drawn in its texture's UV space: skin and eyes sharp (a pixel wider than the
 * triangles, so seams are covered), makeup blurred so it fades into the skin.
 */
function drawMasks(
  mesh: PaintMesh,
  regions: TriangleRegions,
  triangles: number[],
  width: number,
  height: number,
  flipY: boolean,
): { skin: Uint8Array; eye: Uint8Array; lips: Uint8Array; blush: Uint8Array; shadow: Uint8Array } {
  const at = (i: number) => [mesh.uv[i * 2]! * width, (flipY ? 1 - mesh.uv[i * 2 + 1]! : mesh.uv[i * 2 + 1]!) * height] as const;
  const layer = (weight: (t: number) => number, blur: number, grow: number) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    context.fillStyle = '#000';
    context.fillRect(0, 0, width, height);
    // "lighten" keeps the strongest weight where triangles meet (no seams from edges drawn twice).
    context.globalCompositeOperation = 'lighten';
    context.lineJoin = 'round';
    context.lineWidth = grow;
    for (const t of triangles) {
      const w = weight(t);
      if (w < 0.02) continue;
      const g = Math.round(w * 255);
      context.fillStyle = context.strokeStyle = `rgb(${g},${g},${g})`;
      const [a, b, c] = [at(mesh.index[t * 3]!), at(mesh.index[t * 3 + 1]!), at(mesh.index[t * 3 + 2]!)];
      context.beginPath();
      context.moveTo(a[0], a[1]);
      context.lineTo(b[0], b[1]);
      context.lineTo(c[0], c[1]);
      context.closePath();
      context.fill();
      if (grow) context.stroke();
    }
    let source: HTMLCanvasElement = canvas;
    if (blur) {
      const soft = document.createElement('canvas');
      soft.width = width;
      soft.height = height;
      const ctx = soft.getContext('2d', { willReadFrequently: true })!;
      ctx.filter = `blur(${blur}px)`;
      ctx.drawImage(canvas, 0, 0);
      source = soft;
    }
    const data = source.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, width, height).data;
    const out = new Uint8Array(width * height);
    for (let p = 0; p < out.length; p++) out[p] = data[p * 4]!;
    return out;
  };
  const soft = Math.max(1, Math.round(width / 512));
  return {
    // Every part of the body may be skin; each texel's own colour decides how much (skinLikeness).
    skin: layer((t) => (regions.eye[t] ? 0 : 1), 0, 1.5),
    eye: layer((t) => regions.eye[t]!, 0, 1.5),
    lips: layer((t) => regions.lips[t]!, soft * 2, 0),
    blush: layer((t) => regions.blush[t]!, soft * 4, 0),
    shadow: layer((t) => regions.shadow[t]!, soft * 2, 0),
  };
}

/**
 * A painter for a mesh body's own textures, or null when the body has no textured head (block bodies, our generated
 * body, a body without a picture). `materialOf(t)` gives the material index of triangle `t`.
 */
export function skinPainter(mesh: SkinnedMesh, input: PaintMesh, materialOf: (triangle: number) => number): SkinPainter | null {
  if (typeof document === 'undefined') return null;
  const materials = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as Material[];
  const textures = materials.map((material) => (material as Painted).map ?? null);
  const pixels = new Map<Texture, ReturnType<typeof pixelsOf>>();
  const read = (texture: Texture) => {
    if (!pixels.has(texture)) pixels.set(texture, pixelsOf(texture));
    return pixels.get(texture)!;
  };
  // Sampling follows the triangle's own material; the face's skin is read from the head's texture.
  const triangles = input.index.length / 3;
  let current = -1;
  const sample = (u: number, v: number): [number, number, number] => {
    const texture = textures[current];
    const image = texture ? read(texture) : null;
    if (!image) return [0, 0, 0];
    const x = Math.min(image.width - 1, Math.max(0, Math.floor(u * image.width)));
    const y = Math.min(image.height - 1, Math.max(0, Math.floor((texture!.flipY ? 1 - v : v) * image.height)));
    const o = (y * image.width + x) * 4;
    return [image.data[o]! / 255, image.data[o + 1]! / 255, image.data[o + 2]! / 255];
  };
  // The head's material: the one most front-of-head triangles use.
  const frame = faceFrame(input);
  if (!frame) return null;
  const votes = new Map<number, number>();
  for (let t = 0; t < triangles; t++) {
    const a = input.index[t * 3]!;
    if (frame.mask[a]! < 0.9) continue;
    const m = materialOf(t);
    if (textures[m]) votes.set(m, (votes.get(m) ?? 0) + 1);
  }
  const head = [...votes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (head === undefined) return null;
  current = head;
  // Regions with sampling per triangle's material: classify one material at a time.
  const byMaterial = new Map<number, number[]>();
  for (let t = 0; t < triangles; t++) {
    const m = materialOf(t);
    if (!textures[m]) continue;
    (byMaterial.get(m) ?? byMaterial.set(m, []).get(m)!).push(t);
  }
  const found = triangleRegions(input, sample);
  if (!found) return null;
  const { ref } = found;
  const paints: MaterialPaint[] = [];
  for (const [m, list] of byMaterial) {
    current = m;
    const regions = m === head ? found.regions : triangleRegions(input, sample, ref)?.regions;
    if (!regions) continue;
    // Keep a texture only if some of its triangles are skin or eyes.
    if (!list.some((t) => regions.skin[t] || regions.eye[t])) continue;
    const material = materials[m] as Painted;
    const map = textures[m]!;
    const image = read(map);
    if (!image) continue;
    const drawn = drawMasks(input, regions, list, image.width, image.height, map.flipY);
    for (let p = 0; p < drawn.skin.length; p++) {
      if (!drawn.skin[p]) continue;
      const o = p * 4;
      drawn.skin[p] = Math.round(drawn.skin[p]! * skinLikeness([image.data[o]! / 255, image.data[o + 1]! / 255, image.data[o + 2]! / 255], ref));
    }
    const touched: number[] = [];
    for (let p = 0; p < drawn.skin.length; p++)
      if (drawn.skin[p] || drawn.eye[p] || drawn.lips[p] || drawn.blush[p] || drawn.shadow[p]) touched.push(p);
    const masks: PixelMasks = { ...drawn, touched: Uint32Array.from(touched), ref, iris: irisBrightness(image.data, drawn.eye) };
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const out = canvas.getContext('2d')!.createImageData(image.width, image.height);
    const rough = material.roughnessMap ? read(material.roughnessMap) : null;
    let roughCanvas: HTMLCanvasElement | null = null;
    if (rough && rough.width === image.width && rough.height === image.height) {
      roughCanvas = document.createElement('canvas');
      roughCanvas.width = rough.width;
      roughCanvas.height = rough.height;
    }
    paints.push({
      material,
      map,
      roughnessMap: material.roughnessMap ?? null,
      roughness: material.roughness ?? 1,
      src: image.data,
      out,
      canvas,
      texture: standIn(map, canvas),
      masks,
      roughSrc: roughCanvas ? rough!.data : null,
      roughOut: roughCanvas ? roughCanvas.getContext('2d')!.createImageData(rough!.width, rough!.height) : null,
      roughCanvas,
      roughTexture: roughCanvas ? standIn(material.roughnessMap!, roughCanvas) : null,
    });
  }
  if (!paints.length) return null;
  const restore = (one: MaterialPaint) => {
    if (one.material.map !== one.map) { one.material.map = one.map; one.material.needsUpdate = true; }
    if (one.material.roughnessMap !== one.roughnessMap) { one.material.roughnessMap = one.roughnessMap; one.material.needsUpdate = true; }
    one.material.roughness = one.roughness;
  };
  return {
    apply(paint) {
      for (const one of paints) {
        if (paintIsPlain(paint)) {
          restore(one);
          continue;
        }
        paintPixels(one.src, one.out.data, one.masks, paint);
        one.canvas.getContext('2d')!.putImageData(one.out, 0, 0);
        one.texture.needsUpdate = true;
        if (one.material.map !== one.texture) { one.material.map = one.texture; one.material.needsUpdate = true; }
        // The finish scales the skin's roughness (its own map when it has one).
        const factor = SKIN_FINISH_ROUGHNESS[paint.makeup.finish];
        if (one.roughSrc && one.roughOut && one.roughCanvas && one.roughTexture) {
          const data = one.roughOut.data;
          data.set(one.roughSrc);
          if (factor !== 1)
            for (const p of one.masks.touched) {
              const s = one.masks.skin[p]! / 255;
              if (s > 0) data[p * 4 + 1] = Math.min(255, Math.round(data[p * 4 + 1]! * (1 + (factor - 1) * s)));
            }
          one.roughCanvas.getContext('2d')!.putImageData(one.roughOut, 0, 0);
          one.roughTexture.needsUpdate = true;
          if (one.material.roughnessMap !== one.roughTexture) { one.material.roughnessMap = one.roughTexture; one.material.needsUpdate = true; }
        } else one.material.roughness = Math.min(1, one.roughness * factor);
      }
    },
    dispose() {
      for (const one of paints) {
        restore(one);
        one.texture.dispose();
        one.roughTexture?.dispose();
      }
    },
  };
}
