import { Color, type Material, type Texture } from 'three/webgpu';
import { BODY_PARTS, type BodyPart, type PartColors } from '@genvr/contracts';

type Painted = Material & { color?: Color; emissive?: Color; emissiveMap?: Texture | null };
interface OwnPaint { color: Color; emissive: Color; map: Texture | null }
const own = new WeakMap<Material, OwnPaint>();

/** The part a complete character's material names (`extras.part`), when people may recolour it. */
export function materialPart(material: Material): BodyPart | null {
  const { part, tint } = material.userData as { part?: unknown; tint?: unknown };
  return tint === true && BODY_PARTS.includes(part as BodyPart) ? (part as BodyPart) : null;
}

/** The parts of a character people may recolour, with the colour each was made in. */
export function bodyParts(materials: readonly Material[]): PartColors {
  const out: PartColors = {};
  for (const material of materials) {
    const part = materialPart(material), made = (material.userData as { color?: unknown }).color;
    if (part && typeof made === 'string' && /^#[0-9a-f]{6}$/i.test(made)) out[part] ??= made;
  }
  return out;
}

/**
 * Paints the parts of a complete character. Its picture holds the shading and `extras.picture` the picture's usual
 * value there, so a new colour keeps folds and strands. A nearly black part (eyes) gets a plain colour under its
 * own reflections, since nothing times black stays black. A part without a new colour goes back to its own.
 */
export function paintParts(materials: readonly Material[], colors: PartColors | undefined): void {
  for (const one of materials) {
    const material = one as Painted, part = materialPart(material);
    if (!part || !material.color || !material.emissive) continue;
    let made = own.get(material);
    if (!made) own.set(material, (made = { color: material.color.clone(), emissive: material.emissive.clone(), map: material.emissiveMap ?? null }));
    const wanted = colors?.[part], usual = (material.userData as { picture?: unknown }).picture;
    material.color.copy(made.color); material.emissive.copy(made.emissive);
    let map = made.map;
    if (wanted && Array.isArray(usual) && usual.length === 3 && usual.every((value) => typeof value === 'number' && value > 0)) {
      const target = new Color(wanted), [r, g, b] = usual as [number, number, number];
      if (Math.max(r, g, b) < 0.05) { material.emissive.copy(target).multiplyScalar(0.8); material.color.copy(made.color).multiplyScalar(5); map = null; }
      else {
        const paint = new Color(target.r / r, target.g / g, target.b / b);
        material.color.copy(paint).multiplyScalar(0.2); material.emissive.copy(paint).multiplyScalar(0.8);
      }
    }
    if ((material.emissiveMap ?? null) !== map) { material.emissiveMap = map; material.needsUpdate = true; }
  }
}
