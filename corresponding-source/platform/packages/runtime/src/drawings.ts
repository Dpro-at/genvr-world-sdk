import type { Material, Object3D, Texture } from 'three/webgpu';

/**
 * A drawn figure that moves in whole drawings, like the cels of an animated film. All drawings lie in one picture, in
 * a grid counted from the top left; the model shows one cell and this moves the picture under it.
 */
export interface DrawingSheet {
  columns: number;
  rows: number;
  /** Drawings shown again and again between two movements: one resting drawing, or breathing, or typing. */
  rest: number[];
  /** `release`: the place in the order where something leaves the hand; the page around the world hears of it as `genvr-release`. */
  plays: { name: string; order: number[]; release?: number }[];
  /** Drawings of an order shown in one second. */
  fps: number;
  /** Shortest and longest rest between two movements, in seconds. */
  pause: [number, number];
}
/** Where a material of the model keeps its sheet (glTF `extras`). */
export const DRAWINGS_KEY = 'genvrDrawings';

const whole = (n: unknown, min: number, max: number): n is number => Number.isInteger(n) && (n as number) >= min && (n as number) <= max;
/** A saved world may come from anywhere: what is not a sound sheet is not played. */
export function readSheet(value: unknown): DrawingSheet | null {
  const s = value as DrawingSheet | null | undefined;
  if (!s || typeof s !== 'object' || !whole(s.columns, 1, 16) || !whole(s.rows, 1, 16) || !Array.isArray(s.plays) || s.plays.length > 16) return null;
  const order = (o: unknown) => Array.isArray(o) && o.length > 0 && o.length <= 600 && o.every((n) => whole(n, 0, s.columns * s.rows - 1));
  if (!order(s.rest) || !s.plays.every((p) => p && typeof p.name === 'string' && order(p.order) && (p.release === undefined || whole(p.release, 0, p.order.length - 1)))) return null;
  if (!(s.fps >= 1 && s.fps <= 30) || !Array.isArray(s.pause) || !(s.pause[0] >= 0 && s.pause[1] >= s.pause[0] && s.pause[1] <= 600)) return null;
  return s;
}

/** Plays a sheet: rests, then one movement by chance, never the same twice in a row, always back to the rest. */
export class DrawnFigure {
  #order: readonly number[];
  #at = 0;
  #time = 0;
  #wait: number;
  #last = -1;

  constructor(readonly sheet: DrawingSheet, private readonly show: (drawing: number) => void, private readonly random: () => number = Math.random, private readonly released: (name: string) => void = () => {}) {
    this.#order = sheet.rest;
    this.#wait = this.#pause();
    show(sheet.rest[0]!);
  }

  #pause(): number {
    const [min, max] = this.sheet.pause;
    return min + (max - min) * this.random();
  }

  update(dt: number): void {
    // A page that slept must not run through everything it missed.
    const step = Math.min(dt, 0.25), before = this.#order[this.#at];
    if (this.#order === this.sheet.rest) this.#wait -= step;
    for (this.#time += step; this.#time >= 1 / this.sheet.fps - 1e-9; this.#time -= 1 / this.sheet.fps) this.#next();
    if (this.#order[this.#at] !== before) this.show(this.#order[this.#at]!);
  }

  #next(): void {
    this.#at += 1;
    if (this.#at < this.#order.length) {
      const play = this.#order === this.sheet.rest ? undefined : this.sheet.plays[this.#last];
      if (play?.release === this.#at) this.released(play.name);
      return;
    }
    this.#at = 0;
    const { rest, plays } = this.sheet;
    if (this.#order !== rest) {
      this.#order = rest;
      this.#wait = this.#pause();
    } else if (plays.length && this.#wait <= 0) {
      let pick = Math.floor(this.random() * (this.#last < 0 || plays.length === 1 ? plays.length : plays.length - 1));
      if (plays.length > 1 && this.#last >= 0 && pick >= this.#last) pick += 1;
      this.#last = pick;
      this.#order = plays[pick]!.order;
    }
  }
}

/** The figures of a loaded model; none when it has no sheet. With less motion wanted, the resting drawing stays. */
export function drawnFigures(scene: Object3D): DrawnFigure[] {
  const seen = new Set<Material>(), figures: DrawnFigure[] = [];
  scene.traverse((object) => {
    const own = (object as Object3D & { material?: Material | Material[] }).material;
    for (const material of Array.isArray(own) ? own : own ? [own] : []) {
      const map = (material as Material & { map?: Texture | null }).map, sheet = readSheet(material.userData[DRAWINGS_KEY]);
      if (seen.has(material) || !map || !sheet) continue;
      seen.add(material);
      const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
      const cut = material.alphaTest || 0.5;
      figures.push(new DrawnFigure(still ? { ...sheet, rest: [sheet.rest[0]!], plays: [] } : sheet, (n) => {
        map.offset.set((n % sheet.columns) / sheet.columns, Math.floor(n / sheet.columns) / sheet.rows);
        // The renderer refreshes a still item only when a value it watches changes, and it does not watch the offset.
        // So each drawing gets its own cut-out limit, far too close to the others to be seen.
        material.alphaTest = cut + n * 1e-6;
      }, Math.random, (name) => { if (typeof CustomEvent === 'function') globalThis.dispatchEvent?.(new CustomEvent('genvr-release', { detail: { name } })); }));
    }
  });
  return figures;
}
