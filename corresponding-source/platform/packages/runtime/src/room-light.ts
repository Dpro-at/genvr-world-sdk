import type { WorldDocument } from '@genvr/contracts';
import { buildingInside } from '@genvr/world';
import { AmbientLight, DataTexture, LinearFilter, RedFormat, TSL, UnsignedByteType, Vector2, type Node } from 'three/webgpu';

/** Squares of the plan along one side. */
const PLAN = 256;
/** How strong the light of the rooms is, on top of the light from the sky. */
const STRENGTH = 1.9;
/** A face takes the light of the place it looks at, this far in front of it (meters). */
const REACH = 0.35;

/**
 * The lights that are on in the rooms of a company's building. The sun and the sky do not reach a room, so everything
 * under the roof gets a soft warm light of its own, seen from inside and through the windows. One light for all rooms:
 * a plan of the building tells each point whether it lies inside, so it costs one look-up and works for every shape.
 */
export class RoomLight {
  readonly light = new AmbientLight(0xffffff, 1);
  readonly #plan = new DataTexture(new Uint8Array(PLAN * PLAN), PLAN, PLAN, RedFormat, UnsignedByteType);
  readonly #corner = TSL.uniform(new Vector2());
  readonly #size = TSL.uniform(new Vector2(1, 1));
  readonly #heights = TSL.uniform(new Vector2(0, 0));

  #drawn = '';

  constructor() {
    this.light.name = 'room-light';
    this.#plan.minFilter = this.#plan.magFilter = LinearFilter;
    const at = TSL.positionWorld.add(TSL.normalWorld.mul(REACH)), uv = at.xz.sub(this.#corner).div(this.#size);
    const inside = TSL.texture(this.#plan, uv).r
      .mul(TSL.step(0, uv.x)).mul(TSL.step(uv.x, 1)).mul(TSL.step(0, uv.y)).mul(TSL.step(uv.y, 1))
      .mul(TSL.step(this.#heights.x, at.y)).mul(TSL.step(at.y, this.#heights.y));
    // Light comes from the ceiling: floors and tables are brighter than what looks down.
    const shade = TSL.normalWorld.y.mul(0.14).add(0.86);
    (this.light as AmbientLight & { colorNode?: Node }).colorNode = TSL.vec3(1, 0.95, 0.88).mul(STRENGTH).mul(shade).mul(inside);
    this.light.visible = false;
  }

  /** Call after the place's items changed. */
  sync(doc: Pick<WorldDocument, 'instances'>): void {
    const building = buildingInside(doc);
    this.light.visible = building !== null;
    const drawn = JSON.stringify(building?.size ?? null);
    if (!building || drawn === this.#drawn) return;
    this.#drawn = drawn;
    const { minX, maxX, minZ, maxZ, bottom, top } = building.size, data = this.#plan.image.data as Uint8Array;
    this.#corner.value.set(minX, minZ);
    this.#size.value.set(maxX - minX, maxZ - minZ);
    this.#heights.value.set(bottom, top);
    for (let j = 0; j < PLAN; j += 1)
      for (let i = 0; i < PLAN; i += 1)
        data[j * PLAN + i] = building.contains(minX + ((i + 0.5) / PLAN) * (maxX - minX), (bottom + top) / 2, minZ + ((j + 0.5) / PLAN) * (maxZ - minZ)) ? 255 : 0;
    this.#plan.needsUpdate = true;
  }

  dispose(): void { this.#plan.dispose(); this.light.dispose(); }
}
