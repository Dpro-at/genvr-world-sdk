import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicNodeMaterial, type Scene } from 'three/webgpu';

const PARTS = 72, WIDTH = 0.14;
/** A ring lying on the ground: where a group of people or animals stays. Shown only while building, never recorded. */
export class GroundRing {
  readonly #material = new MeshBasicNodeMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, side: DoubleSide, fog: false });
  #mesh: Mesh | null = null;
  #key = '';
  constructor(readonly scene: Scene, readonly heightAt: (x: number, z: number) => number) {}
  set(ring: { x: number; z: number; radius: number } | null): void {
    const key = ring ? `${ring.x}:${ring.z}:${ring.radius}` : '';
    if (key === this.#key) return;
    this.#key = key;
    if (this.#mesh) { this.scene.remove(this.#mesh); this.#mesh.geometry.dispose(); this.#mesh = null; }
    if (!ring) return;
    const points: number[] = [], faces: number[] = [];
    for (let i = 0; i <= PARTS; i++) {
      const a = (i / PARTS) * Math.PI * 2;
      for (const r of [ring.radius - WIDTH / 2, ring.radius + WIDTH / 2]) { const x = ring.x + Math.cos(a) * r, z = ring.z + Math.sin(a) * r; points.push(x, this.heightAt(x, z) + 0.06, z); }
      if (i < PARTS) { const n = i * 2; faces.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(points, 3)); geometry.setIndex(faces);
    this.#mesh = new Mesh(geometry, this.#material); this.#mesh.name = 'ground-ring'; this.#mesh.renderOrder = 900; this.#mesh.frustumCulled = false;
    this.scene.add(this.#mesh);
  }
  dispose(): void { this.set(null); this.#material.dispose(); }
}
