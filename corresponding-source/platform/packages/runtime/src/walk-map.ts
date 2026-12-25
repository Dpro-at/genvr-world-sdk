/**
 * Where people can walk in a built place, read from the boxes of its solid items: floors on several levels, doors,
 * stairs. A coarse grid, made once and used for the ways of the agents of a company (crew.ts).
 */
export interface Solid { x: number; y: number; z: number; qx: number; qy: number; qz: number; qw: number; min: readonly number[]; max: readonly number[] }
export interface WalkPoint { x: number; y: number; z: number }
export interface WalkArea { minX: number; maxX: number; minZ: number; maxZ: number }

const CELL = 0.3, RADIUS = 0.2, STEP = 0.36, TALL = 1.65;
const NEAR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

export class WalkMap {
  readonly #area: WalkArea; readonly #nx: number; readonly #nz: number;
  /** Nodes of column c are first[c] .. first[c + 1]. */
  readonly #first: Int32Array; readonly #y: Float32Array; readonly #col: Int32Array; readonly #next: Int32Array;
  /** 1 for every node of the largest connected part: a table top or a closed roof is no place to start from. */
  readonly #main: Uint8Array;

  constructor(solids: Iterable<Solid>, area: WalkArea, ground: (x: number, z: number) => number) {
    this.#area = area;
    const nx = (this.#nx = Math.max(1, Math.ceil((area.maxX - area.minX) / CELL)));
    const nz = (this.#nz = Math.max(1, Math.ceil((area.maxZ - area.minZ) / CELL)));
    const tops: number[][] = Array.from({ length: nx * nz }, () => []);
    const blocks: number[][] = Array.from({ length: nx * nz }, () => []);
    for (const s of solids) {
      const { qx, qy, qz, qw } = s, hx = (s.max[0]! - s.min[0]!) / 2, hy = (s.max[1]! - s.min[1]!) / 2, hz = (s.max[2]! - s.min[2]!) / 2;
      // The box's own axes in the world.
      const ax = [1 - 2 * (qy * qy + qz * qz), 2 * (qx * qy + qz * qw), 2 * (qx * qz - qy * qw)];
      const ay = [2 * (qx * qy - qz * qw), 1 - 2 * (qx * qx + qz * qz), 2 * (qy * qz + qx * qw)];
      const az = [2 * (qx * qz + qy * qw), 2 * (qy * qz - qx * qw), 1 - 2 * (qx * qx + qy * qy)];
      const mx = s.min[0]! + hx, my = s.min[1]! + hy, mz = s.min[2]! + hz;
      const cx = s.x + ax[0]! * mx + ay[0]! * my + az[0]! * mz, cy = s.y + ax[1]! * mx + ay[1]! * my + az[1]! * mz, cz = s.z + ax[2]! * mx + ay[2]! * my + az[2]! * mz;
      const ex = Math.abs(ax[0]!) * hx + Math.abs(ay[0]!) * hy + Math.abs(az[0]!) * hz, ez = Math.abs(ax[2]!) * hx + Math.abs(ay[2]!) * hy + Math.abs(az[2]!) * hz;
      const flat = ay[1]! > 0.985, ey = flat ? hy : Math.abs(ax[1]!) * hx + Math.abs(ay[1]!) * hy + Math.abs(az[1]!) * hz;
      // Leaning over one level edge, like the rail of a flight of stairs: it takes a narrow strip however it is turned.
      const level = flat || Math.abs(ax[1]!) < 0.02, wide = flat ? hz : Math.abs(az[2]! * ax[0]! - az[0]! * ax[2]!) * hz + Math.abs(ay[2]! * ax[0]! - ay[0]! * ax[2]!) * hy;
      const i0 = Math.max(0, Math.floor((cx - ex - RADIUS - area.minX) / CELL)), i1 = Math.min(nx - 1, Math.floor((cx + ex + RADIUS - area.minX) / CELL));
      const j0 = Math.max(0, Math.floor((cz - ez - RADIUS - area.minZ) / CELL)), j1 = Math.min(nz - 1, Math.floor((cz + ez + RADIUS - area.minZ) / CELL));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const dx = area.minX + (i + 0.5) * CELL - cx, dz = area.minZ + (j + 0.5) * CELL - cz;
        const u = level ? Math.abs(dx * ax[0]! + dz * ax[2]!) - hx : Math.abs(dx) - ex, v = level ? Math.abs(dz * ax[0]! - dx * ax[2]!) - wide : Math.abs(dz) - ez;
        if (u > RADIUS || v > RADIUS) continue;
        blocks[j * nx + i]!.push(cy - ey, cy + ey);
        if (flat && u <= 0.02 && v <= 0.02) tops[j * nx + i]!.push(cy + ey);
      }
    }
    const first = (this.#first = new Int32Array(nx * nz + 1)), ys: number[] = [], cols: number[] = [];
    for (let c = 0; c < nx * nz; c++) {
      first[c] = ys.length;
      const all = tops[c]!; all.push(ground(area.minX + ((c % nx) + 0.5) * CELL, area.minZ + (Math.floor(c / nx) + 0.5) * CELL));
      all.sort((a, b) => a - b);
      const wall = blocks[c]!;
      for (let k = 0; k < all.length; k++) {
        const t = all[k]!;
        if (k + 1 < all.length && all[k + 1]! - t <= STEP) continue; // a mat or step on top of it counts instead
        let free = true;
        for (let w = 0; w < wall.length && free; w += 2) free = wall[w]! >= t + TALL || wall[w + 1]! <= t + STEP;
        if (free) { ys.push(t); cols.push(c); }
      }
    }
    first[nx * nz] = ys.length;
    this.#y = Float32Array.from(ys); this.#col = Int32Array.from(cols);
    const next = (this.#next = new Int32Array(ys.length * 8).fill(-1));
    for (let n = 0; n < ys.length; n++) {
      const c = cols[n]!, i = c % nx, j = (c - i) / nx;
      for (let k = 0; k < 8; k++) {
        const a = i + NEAR[k]![0], b = j + NEAR[k]![1];
        if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
        // Diagonal only when both straight ways are open: nobody cuts a corner.
        if (k > 3 && (next[n * 8 + (NEAR[k]![0] > 0 ? 0 : 1)]! < 0 || next[n * 8 + (NEAR[k]![1] > 0 ? 2 : 3)]! < 0)) continue;
        for (let m = first[b * nx + a]!; m < first[b * nx + a + 1]!; m++) if (Math.abs(ys[m]! - ys[n]!) <= STEP) { next[n * 8 + k] = m; break; }
      }
    }
    const part = new Int32Array(ys.length).fill(-1), stack: number[] = [];
    let best = -1, size = 0;
    for (let s = 0; s < ys.length; s++) {
      if (part[s]! >= 0) continue;
      let count = 0; part[s] = s; stack.push(s);
      while (stack.length) { const n = stack.pop()!; count++; for (let k = 0; k < 4; k++) { const m = next[n * 8 + k]!; if (m >= 0 && part[m]! < 0) { part[m] = s; stack.push(m); } } }
      if (count > size) { size = count; best = s; }
    }
    this.#main = Uint8Array.from(part, (v) => Number(v === best));
  }

  get size(): number { return this.#y.length; }
  at(n: number): WalkPoint {
    const c = this.#col[n]!, i = c % this.#nx;
    return { x: this.#area.minX + (i + 0.5) * CELL, y: this.#y[n]!, z: this.#area.minZ + ((c - i) / this.#nx + 0.5) * CELL };
  }
  neighbours(n: number, k: number): number { return this.#next[n * 8 + k]!; }

  /** The node nearest to a point on its own floor that `ok` takes, or -1. */
  near(p: WalkPoint, reach: number, ok: (n: number) => boolean = () => true): number {
    const i = Math.floor((p.x - this.#area.minX) / CELL), j = Math.floor((p.z - this.#area.minZ) / CELL), r = Math.ceil(reach / CELL);
    let best = -1, far = Infinity;
    for (let b = Math.max(0, j - r); b <= Math.min(this.#nz - 1, j + r); b++) for (let a = Math.max(0, i - r); a <= Math.min(this.#nx - 1, i + r); a++) {
      const c = b * this.#nx + a;
      for (let n = this.#first[c]!; n < this.#first[c + 1]!; n++) {
        const q = this.at(n), d = Math.hypot(q.x - p.x, q.z - p.z);
        if (this.#main[n] && Math.abs(q.y - p.y) < 0.6 && d < far && d <= reach && ok(n)) { best = n; far = d; }
      }
    }
    return best;
  }

  /** True when the straight line between two nodes stays on walkable ground. */
  #straight(a: number, b: number): boolean {
    const p = this.at(a), q = this.at(b), steps = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / (CELL / 2));
    let y = p.y, end = a;
    for (let s = 1; s <= steps; s++) {
      const x = p.x + ((q.x - p.x) * s) / steps, z = p.z + ((q.z - p.z) * s) / steps;
      const c = Math.floor((z - this.#area.minZ) / CELL) * this.#nx + Math.floor((x - this.#area.minX) / CELL);
      let found = -1;
      for (let n = this.#first[c]!; n < this.#first[c + 1]!; n++) if (Math.abs(this.#y[n]! - y) <= STEP) { found = n; break; }
      // Only level ground is cut short, so a flight of stairs keeps every step.
      if (found < 0 || Math.abs(this.#y[found]! - p.y) > 0.06) return false;
      y = this.#y[found]!; end = found;
    }
    return end === b; // not the floor above or below it
  }

  /** The same way with its stairs walked at another place across their width: `lane` 0 at one side, 1 at the other. */
  lanes(way: readonly WalkPoint[], lane: number): WalkPoint[] {
    const steep = (a: WalkPoint | undefined, b: WalkPoint | undefined) => !!a && !!b && Math.abs(a.y - b.y) > 0.06 && Math.hypot(a.x - b.x, a.z - b.z) < 1.5;
    return way.map((p, i) => {
      const a = steep(way[i - 1], p) ? way[i - 1]! : p, b = steep(p, way[i + 1]) ? way[i + 1]! : p, dx = b.x - a.x, dz = b.z - a.z, long = Math.hypot(dx, dz);
      if (long < 0.05) return p;
      // Measured the same way up and down, so a lane stays a lane.
      const side = b.y > a.y ? 1 : -1, ux = (-dz / long) * side, uz = (dx / long) * side;
      const reach = (s: number) => { let d = 0; while (d < 12 && this.near({ x: p.x + ux * s * (d + CELL), y: p.y, z: p.z + uz * s * (d + CELL) }, CELL * 0.75, (n) => Math.abs(this.#y[n]! - p.y) < 0.06) >= 0) d += CELL; return d; };
      const left = reach(-1), right = reach(1), at = -left + (left + right) * lane;
      return { x: p.x + ux * at, y: p.y, z: p.z + uz * at };
    });
  }

  smooth(nodes: readonly number[]): WalkPoint[] {
    const points: WalkPoint[] = [];
    for (let i = 0; i < nodes.length; ) {
      points.push(this.at(nodes[i]!));
      let j = Math.min(nodes.length - 1, i + 40);
      while (j > i + 1 && !this.#straight(nodes[i]!, nodes[j]!)) j--;
      if (i === nodes.length - 1) break;
      i = j;
    }
    return points;
  }
}

/** Every shortest way to one goal. The work is done in small portions so no frame waits for it. */
export class WalkField {
  readonly #far: Float32Array; readonly #to: Int32Array; readonly #heap: number[] = [];
  constructor(readonly map: WalkMap, readonly goal: number) {
    this.#far = new Float32Array(map.size).fill(Infinity); this.#to = new Int32Array(map.size).fill(-1);
    if (goal >= 0) { this.#far[goal] = 0; this.#heap.push(goal); }
  }
  get done(): boolean { return this.#heap.length === 0; }
  reached(n: number): boolean { return this.#far[n]! < Infinity; }
  /** Looks at up to `count` more nodes; true when finished. */
  advance(count: number): boolean {
    const heap = this.#heap, far = this.#far;
    while (count-- > 0 && heap.length) {
      const n = heap[0]!, last = heap.pop()!;
      if (heap.length) {
        let i = 0;
        for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && far[heap[c + 1]!]! < far[heap[c]!]!) c++; if (far[heap[c]!]! >= far[last]!) break; heap[i] = heap[c]!; i = c; }
        heap[i] = last;
      }
      let edge = 1;
      for (let k = 0; k < 4; k++) if (this.map.neighbours(n, k) < 0) edge = 1.6; // rather through the middle than along a wall
      for (let k = 0; k < 8; k++) {
        const m = this.map.neighbours(n, k);
        if (m < 0) continue;
        const d = far[n]! + (k > 3 ? 1.414 : 1) * edge;
        if (d >= far[m]! - 1e-6) continue;
        far[m] = d; this.#to[m] = n;
        let i = heap.push(m) - 1;
        while (i > 0) { const p = (i - 1) >> 1; if (far[heap[p]!]! <= d) break; heap[i] = heap[p]!; i = p; }
        heap[i] = m;
      }
    }
    return this.done;
  }
  /** The way from a node to the goal, or null when there is none. */
  from(n: number): WalkPoint[] | null {
    if (n < 0 || !this.reached(n)) return null;
    const nodes = [n];
    while (nodes.at(-1) !== this.goal) nodes.push(this.#to[nodes.at(-1)!]!);
    return this.map.smooth(nodes);
  }
}
