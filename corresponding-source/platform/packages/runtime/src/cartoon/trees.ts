import {fitLevels} from './fit.js'
import { BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, IcosahedronGeometry, Vector3 } from 'three/webgpu';
import type { GeneratedBuild, GeneratedMesh } from '../generators.js';

/**
 * Trees of the Simple style, built from a few choices: a shape (oak, pine, palm, ...), how the crown is drawn (single
 * leaves, soft anime clouds, or low poly planes), a leaf colour, snow, holiday lights, height and width. Own
 * procedural code; the same choices always give the same tree. Leaves are lit with the normal of the round mass they
 * sit on, so a crown reads as soft shapes: light on top, dark below. A solid core under them closes the gaps.
 */
export const TREE_SHAPES = ['river','coastal','oak', 'tall', 'birch', 'umbrella', 'willow', 'layers', 'pine', 'cypress', 'palm', 'bare', 'bush'] as const;
export const TREE_FINISHES = ['leaves', 'anime', 'low-poly'] as const;
export const LEAF_COLORS = {
  green: ['#1f6b3a', '#3fa03c', '#8fcf3f', '#d8ee6a'],
  teal: ['#14604f', '#2a9560', '#66c45a', '#c2ea72'],
  pine: ['#12503f', '#1f7a4c', '#4aa956', '#a6d766'],
  gold: ['#a8480f', '#e07b1c', '#ffb02e', '#ffe27a'],
  red: ['#7d1d2a', '#c2362f', '#ee6a3c', '#ffb066'],
  pink: ['#a83c78', '#e26aa6', '#ffa6cb', '#ffe0ee'],
  purple: ['#4b2c7a', '#7a4bc0', '#ae84ea', '#e2cbff'],
  white: ['#8da3b8', '#bccbda', '#e6eef5', '#ffffff'],
} as const;
/** Fruit on the branches; `none` leaves them out. */
export const TREE_FRUITS = ['none', 'apple', 'mandarin', 'pear', 'lemon', 'dates', 'pomegranate'] as const;
export type TreeFruit = Exclude<(typeof TREE_FRUITS)[number], 'none'>;
export type TreeShape = (typeof TREE_SHAPES)[number];
export type TreeFinish = (typeof TREE_FINISHES)[number];
export type LeafColor = keyof typeof LEAF_COLORS;
export interface TreeChoices {
  fruit?: TreeFruit;
  shape: TreeShape; finish: TreeFinish; leaves: LeafColor;
  /** 0 none, 1 covered. */
  snow: number;
  /** Holiday lights and a star. */
  lights: boolean;
  /** Metres to the top. */
  height: number;
  /** 1 is the shape's own width. */
  width: number;
  seed: number;
}

type Point = [number, number, number];
/** A leafy mass: an ellipsoid, or a skirt of a conifer that narrows to its top. */
interface Mass { x: number; y: number; z: number; rx: number; ry: number; cone?: boolean }
interface Limb { points: Point[]; thick: number; thin: number; roots?: number }
interface Plan { limbs: Limb[]; masses: Mass[]; strands?: Point[]; fronds?: Point; white?: boolean; tall: number }

const TURN = Math.PI * 2, SNOW = new Color('#f6faff'), SNOW_SHADE = new Color('#b9d2ec');
const BARK = [new Color('#6b4430'), new Color('#b98257')] as const, BIRCH = [new Color('#c9c4bb'), new Color('#fbf8f1')] as const, BIRCH_MARK = new Color('#4a4440');
const LIGHTS = ['#ff4d4d', '#ffd23f', '#4dc3ff', '#ff7ad1', '#ffffff'].map((c) => new Color(c));

export function dice(seed: number): () => number {
  let n = (Math.floor(Math.abs(seed)) % 2147483645) + 1;
  for (let i = 0; i < 3; i += 1) n = (n * 48271) % 2147483647;
  return () => (n = (n * 48271) % 2147483647) / 2147483647;
}

export class Sheet {
  readonly #flex:number[]=[];
  readonly #position: number[] = [];
  get coordinateCount(){return this.#position.length}
  readonly #normal: number[] = [];
  readonly #color: number[] = [];
  add(p: Vector3, n: Vector3, c: Color, shade = 1, flex=0): void {
    this.#flex.push(flex)
    this.#position.push(p.x, Math.max(0, p.y), p.z);
    this.#normal.push(n.x, n.y, n.z);
    this.#color.push(c.r * shade, c.g * shade, c.b * shade);
  }
  /** One flat triangle, its normal turned away from `inside`. */
  face(a: Vector3, b: Vector3, c: Vector3, inside: Vector3, colorOf: (normal: Vector3) => Color): void {
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    const turned = normal.dot(a.clone().add(b).add(c).divideScalar(3).sub(inside)) < 0;
    if (turned) normal.negate();
    const color = colorOf(normal);
    // The front is always outside, so shadows and corner shading read the surface the right way.
    for (const p of turned ? [a, c, b] : [a, b, c]) this.add(p, normal, color);
  }
  geometry(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('flex', new Float32BufferAttribute(this.#flex,1));
    geometry.setAttribute('position', new Float32BufferAttribute(this.#position, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.#normal, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.#color, 3));
    return geometry;
  }
}

/** Colours of one tree: its leaf ramp from dark and low (0) to light and high (1), with snow on what faces up. */
class Paint {
  readonly #ramp: Color[];
  readonly #out = new Color();
  constructor(readonly choices: TreeChoices) { this.#ramp = LEAF_COLORS[choices.leaves].map((c) => new Color(c)); }
  leaf(t: number, up: number, high: number): Color {
    const { snow, finish } = this.choices;
    if (snow > 0 && up * 0.75 + high * 0.35 > 1.02 - snow * 0.95) return this.#out.copy(SNOW_SHADE).lerp(SNOW, Math.min(1, Math.max(0, 0.35 + up * 0.8)));
    // Anime crowns have three clear tones instead of a soft change.
    t+=Math.sin(high*14+up*2)*.034;
    const step = finish === 'anime' ? [0.12, 0.46, 0.81][Math.min(2, Math.floor(Math.max(0, t) * 2.7))]! : t;
    const at = Math.min(2.999, Math.max(0, step * 3)), low = Math.floor(at);
    return this.#out.copy(this.#ramp[low]!).lerp(this.#ramp[low + 1]!, at - low);
  }
  bark(up: number, t: number, white: boolean, mark: boolean): Color {
    if (this.choices.snow > 0 && up > 0.52 - this.choices.snow * 0.5) return this.#out.copy(SNOW);
    if (white && mark) return this.#out.copy(BIRCH_MARK);
    const [dark, light] = white ? BIRCH : BARK;
    return this.#out.copy(dark).lerp(light, t);
  }
}

/** A point on a mass in a direction, `reach` 1 is its surface. */
function onMass(m: Mass, d: Vector3, reach: number, out: Vector3): Vector3 {
  if (!m.cone) return out.set(m.x + d.x * m.rx * reach, m.y + d.y * m.ry * reach, m.z + d.z * m.rx * reach);
  const up = (d.y + 1) / 2, flat = Math.hypot(d.x, d.z) || 1, wide = d.y < -0.9 ? 0 : (1 - up) * m.rx * reach;
  return out.set(m.x + (d.x / flat) * wide, m.y - m.ry + up * m.ry * 2, m.z + (d.z / flat) * wide);
}

/** One folded leaf from `from` towards `out`. */
function leaf(sheet: Sheet, from: Vector3, out: Vector3, lit: Vector3, color: Color, long: number, wide: number, random: () => number): void {
  const side = new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).cross(out).normalize(), up = out.clone().cross(side);
  const tip = from.clone().addScaledVector(out, long), middle = from.clone().addScaledVector(out, long * 0.45).addScaledVector(up, wide * 0.4);
  const a = middle.clone().addScaledVector(side, wide), b = middle.clone().addScaledVector(side, -wide);
  const front = up.dot(lit) < 0 ? [a, b] : [b, a];
  sheet.add(from, lit, color, 0.84); sheet.add(front[0]!, lit, color); sheet.add(tip, lit, color, 1.08,1);
  sheet.add(from, lit, color, 0.84); sheet.add(tip, lit, color, 1.08,1); sheet.add(front[1]!, lit, color, 0.94);
}

function crown(sheet: Sheet, masses: readonly Mass[], paint: Paint, random: () => number, level: number, small: boolean): void {
  if (!masses.length) return;
  const low = Math.min(...masses.map((m) => m.y - m.ry)), high = Math.max(...masses.map((m) => m.y + m.ry));
  const rise = (y: number) => (y - low) / (high - low), { finish, snow } = paint.choices, planes = finish === 'low-poly';
  const leafy = !planes && level < 2, d = new Vector3(), p = new Vector3();
  for (const m of masses) {
    const core = new IcosahedronGeometry(1, planes ? (level ? 0 : 1) : level > 0 ? 1 : 2), at = core.getAttribute('position'), middle = new Vector3(m.x, m.y, m.z);
    if (planes) {
      // Corners shared by several planes move together, so the surface stays closed.
      const moved = new Map<string, Vector3>();
      const corner = (i: number) => {
        const key = [at.getX(i), at.getY(i), at.getZ(i)].map((v) => v.toFixed(3)).join();
        let v = moved.get(key);
        if (!v) moved.set(key, (v = onMass(m, d.fromBufferAttribute(at, i).normalize(), m.cone ? 0.96 + random() * 0.1 : 0.9 + random() * 0.22, new Vector3())));
        return v;
      };
      for (let i = 0; i < at.count; i += 3) {
        const a = corner(i), b = corner(i + 1), c = corner(i + 2), tone = (random() - 0.5) * 0.16;
        sheet.face(a, b, c, middle, (n) => paint.leaf(rise((a.y + b.y + c.y) / 3) * 0.45 + n.y * 0.24 + 0.24 + tone, n.y, rise(a.y)));
      }
    } else for (let i = 0; i < at.count; i += 1) {
      d.fromBufferAttribute(at, i).normalize();
      // Without leaves the core grows to where their tips were, so the outline stays the same from far away.
      onMass(m, d, leafy ? (finish === 'anime' ? 0.93 : 0.74) : 1 + (small ? 0.11 : finish === 'anime' ? 0.11 : 0.19) / m.rx, p);
      if(finish==='anime' && !m.cone){
        const ripple=Math.sin(d.x*8+m.y)*Math.cos(d.z*9+d.y*5)
        p.addScaledVector(d,ripple*.049)
        d.y+=ripple*.17
        d.normalize()
      }
      if (m.cone) d.setY(leafy ? .55 : .13+.56*d.y).normalize();
      sheet.add(p, d, paint.leaf(leafy && finish === 'leaves' ? rise(p.y) * 0.3 : rise(p.y) * 0.5 + d.y * 0.26 + (leafy ? 0.18 : finish === 'anime' ? 0.08 : 0), d.y, leafy && finish === 'leaves' ? snow - 1 : rise(p.y)));
    }
    core.dispose();
    if (!leafy) continue;
    const size = (small ? 0.24 : finish === 'anime' ? 0.27 : m.cone ? 0.4 : 0.37) * (level ? 1.9 : 1);
    const count = Math.round(((finish === 'anime' ? (paint.choices.fruit ? 6 : 8) : small ? 11 : 16) * m.rx * (m.rx + m.ry)) / (size * size));
    for (let i = 0; i < count; i += 1) {
      const u = random() * 2 - 1, turn = random() * TURN, ring = Math.sqrt(1 - u * u), depth = Math.pow(random(), 0.6);
      d.set(ring * Math.cos(turn), u, ring * Math.sin(turn));
      if (m.cone) {
        // More leaves low on a skirt, where it is wide, and a scalloped edge.
        const up = 1 - Math.sqrt(random()), wide = (1 - up) * m.rx * (0.84 + random() * 0.2);
        p.set(m.x + Math.cos(turn) * wide, m.y - m.ry + up * m.ry * 2 - (1 - up) * m.rx * 0.2 * Math.abs(Math.cos(turn * 3.5 + m.y)), m.z + Math.sin(turn) * wide);
        d.set(Math.cos(turn), 0.55, Math.sin(turn)).normalize();
      } else onMass(m, d, finish === 'anime' ? 0.945 + depth * 0.07 : 0.76 + depth * 0.28, p);
      // Big middle leaves start deeper and lie flatter: they cover the crown without making it wider.
      if (level) p.lerp(middle, Math.min(0.3, (small ? 0.1 : 0.17) / m.rx));
      const out = d.clone().multiplyScalar(level ? 0.55 : 1).add(new Vector3(random() - 0.5, random() - 0.75, random() - 0.5).multiplyScalar(1.1)).normalize();
      if(finish==='anime'){
        const tangent=new Vector3(-d.z,.18,d.x).normalize()
        out.lerp(tangent,.42).normalize()
      }
      const long = size * (0.75 + random() * 0.6)*(finish==='anime'?.69:1), tone = finish === 'anime' ? 0.06 : 0.2;
      const color = paint.leaf(rise(p.y) * 0.5 + d.y * 0.26 + (m.cone ? 0.24 : depth * 0.2 + 0.04) + (random() - 0.5) * tone, d.y + (random() - 0.5) * 0.3, rise(p.y));
      leaf(sheet, p.clone(), out, d.clone().lerp(out, 0.2).normalize(), color, long, long * (finish === 'anime' ? 0.55 : 0.36), random);
    }
  }
}

/** A bent, tapering limb with a few flat sides, so the bark catches the light in planes. `roots` widens its foot. */
function limb(sheet: Sheet, l: Limb, paint: Paint, white: boolean, steps: number, sides: number): void {
  const curve = new CatmullRomCurve3(l.points.map((p) => new Vector3(...p))), frames = curve.computeFrenetFrames(steps, false), roots = l.roots ?? 0;
  const rings: Vector3[][] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps, middle = curve.getPoint(t);
    const x = l.roots !== undefined ? new Vector3(1, 0, 0) : frames.normals[i]!, z = l.roots !== undefined ? new Vector3(0, 0, 1) : frames.binormals[i]!;
    rings.push(Array.from({ length: sides }, (_, j) => {
      const turn = (j / sides) * TURN, flare = roots * .39 * Math.pow(1 - Math.min(1, t * 3.4), 2) * (1 + 0.75 * Math.cos(turn * 4 + 0.6));
      const radius = l.thick + (l.thin - l.thick) * Math.pow(t, 0.7) + l.thick * flare;
      return middle.clone().addScaledVector(x, Math.cos(turn) * radius).addScaledVector(z, Math.sin(turn) * radius);
    }));
  }
  for (let i = 0; i < steps; i += 1)
    for (let j = 0; j < sides; j += 1) {
      const next = (j + 1) % sides, a = rings[i]![j]!, b = rings[i]![next]!, c = rings[i + 1]![next]!, d = rings[i + 1]![j]!, inside = curve.getPoint((i + 0.5) / steps);
      const tone = 0.13 + 0.38 * (((j * 5) % sides) / sides) + (i / steps) * 0.2, mark = (i * 7 + j * 5) % 11 < 2;
      const colorOf = (n: Vector3) => paint.bark(n.y, tone, white, mark);
      sheet.face(a, c, d, inside, colorOf); sheet.face(a, b, c, inside, colorOf);
    }
}

/** Hanging strands of a willow. */
function strand(sheet: Sheet, from: Point, paint: Paint, random: () => number, level: number): void {
  const long = from[1] * (0.45 + random() * 0.3), away = new Vector3(from[0], 0, from[2]).normalize(), step = [0.26, 0.55, 0.9][level]!;
  for (let y = 0; y < long; y += step) {
    const t = y / long, p = new Vector3(from[0], from[1] - y, from[2]).addScaledVector(away, Math.sin(t * 2.2) * 0.35), color = paint.leaf(0.82 - t * 0.6 + (random() - 0.5) * 0.12, 0.3 - t, 0.5).clone();
    const lit = away.clone().setY(0.3).normalize();
    for (let k = 0; k < (level ? 1 : 2); k += 1) leaf(sheet, p, new Vector3((random() - 0.5) * 0.9, -1, (random() - 0.5) * 0.9).normalize(), lit, color, step * 1.7, [0.1, 0.2, 0.3][level]!, random);
  }
}

/** The arching leaves of a palm, and its coconuts. */
function fronds(sheet: Sheet, top: Point, paint: Paint, random: () => number, level: number): void {
  const count = 11, planes = paint.choices.finish === 'low-poly' || level === 2, wide = paint.choices.width, center = new Vector3(...top);
  for (let i = 0; i < count; i += 1) {
    const pose=dice(paint.choices.seed+200+i*937); const turn = (i / count) * TURN + pose() * 0.3, lift = 0.35 + (i % 3) * 0.42, long = (2.7 + pose() * 0.5) * wide, out = new Vector3(Math.cos(turn), 0, Math.sin(turn)), side = new Vector3(-out.z, 0, out.x);
    const at = (t: number) => center.clone().addScaledVector(out, long * t * (1 - t * 0.12)).add(new Vector3(0, lift * Math.sin(t * 2.4) * 1.5 - t * t * (2.2 - lift * 0.7), 0));
    const n = planes ? (level ? 3 : 5) : level ? 8 : 15;
    for (let j = 0; j < n; j += 1) {
      const t = j / n, u = (j + 1) / n, a = at(t), b = at(u), half = (s: number) => (0.12 + Math.sin(Math.min(1, s * 1.08) * Math.PI) * 0.52) * wide;
      for (const s of [-1, 1]) {
        const tone = paint.leaf(0.16 + t * 0.34 + lift * 0.16 + (s > 0 ? 0.07 : 0) + (random() - 0.5) * 0.08, 0.95 - t * 0.55, 0.5 + lift * 0.4).clone();
        const up = side.clone().multiplyScalar(s * 0.5).add(new Vector3(0, 1, 0)).addScaledVector(out, t * 0.6).normalize();
        const edge = (p: Vector3, h: number) => p.clone().addScaledVector(side, s * h).add(new Vector3(0, -h * 0.45, 0));
        if (planes) { for (const p of [a, edge(a, half(t)), edge(b, half(u)), a, edge(b, half(u)), b]) sheet.add(p, up, tone); continue; }
        // One narrow blade per step, pointing out and forward.
        for(const v of [a,edge(a,half(t)*.77),edge(b,half(u)*.77),a,edge(b,half(u)*.77),b])sheet.add(v,up,tone,.87)
        const tip = edge(b, half(t) * 1.52).addScaledVector(out, 0.34);
        sheet.add(a, up, tone, 0.86); sheet.add(b, up, tone, 0.95); sheet.add(tip, up, tone, 1.1,1);
      }
    }
  }
  if (level === 2 || paint.choices.fruit) return;
  for (let i = 0; i < 3; i += 1) ball(sheet, center.clone().add(new Vector3(Math.cos(i * 2.1) * 0.27, -0.22, Math.sin(i * 2.1) * 0.27)), 0.17, new Color('#7a4a2b'));
}

export function ball(sheet: Sheet, at: Vector3, radius: number, color: Color, detail = 1): void {
  const shape = new IcosahedronGeometry(1, detail), points = shape.getAttribute('position');
  for (let i = 0; i < points.count; i += 1) { const n = new Vector3().fromBufferAttribute(points, i).normalize(); sheet.add(at.clone().addScaledVector(n, radius), n, color); }
  shape.dispose();
}

/** Coloured lights around the crown and a star on top. */
function lights(masses: readonly Mass[], top: number, random: () => number, level: number): BufferGeometry {
  const sheet = new Sheet(), d = new Vector3(), p = new Vector3();
  let n = 0;
  for (const m of masses) {
    const count = level===2?3:Math.max(5, Math.round(m.rx * 8));
    for (let i = 0; i < count; i += 1) {
      const turn = (i / count) * TURN + m.y * 2, u = m.cone ? -0.75 + (i % 2) * 0.6 : -0.3 + random() * 0.9;
      onMass(m, d.set(Math.cos(turn) * Math.sqrt(1 - u * u), u, Math.sin(turn) * Math.sqrt(1 - u * u)), 1.09, p);
      ball(sheet, p.clone(), 0.13, LIGHTS[n++ % LIGHTS.length]!, level ? 0 : 1);
    }
  }
  const gold = new Color('#ffd84a'), at = new Vector3(0, top + 0.18, 0);
  const point = (i: number) => { const turn = (i / 10) * TURN + Math.PI / 2, r = i % 2 ? 0.17 : 0.42; return at.clone().add(new Vector3(Math.cos(turn) * r, Math.sin(turn) * r, 0)); };
  for (let i = 0; i < 10; i += 1) for (const z of [-0.13, 0.13]) sheet.face(at.clone().add(new Vector3(0, 0, z)), point(i), point(i + 1), at, () => gold);
  return sheet.geometry();
}

/** The limbs and masses of a shape at its own size; `treeOf` brings it to the chosen height. */
function harvest(sheet:Sheet,plan:Plan,c:TreeChoices,level:number){
  const rand=dice(c.seed+82), f=c.fruit!, accents=dice(c.seed+40)
  const skin=new Color(({apple:'#e63732',mandarin:'#ff8212',pear:'#d2ce3c',lemon:'#ffe132',pomegranate:'#cc2347',dates:'#aa4818'})[f])
  const date=f==='dates', count=date?5:plan.masses.length-1
  const sphere=new IcosahedronGeometry(1,level||date?0:1), points=sphere.getAttribute('position')
  for(let i=0;i<count;i++){
    const m=plan.masses[i+1], base=date?i*TURN/count:Math.atan2(m!.z,m!.x)
    const bunch=date?new Vector3(...plan.fronds!).add(new Vector3(.56*Math.cos(base),-.42,.56*Math.sin(base))):null
    if(bunch) limb(sheet,{points:[plan.fronds!,bunch.toArray(),bunch.clone().setY(bunch.y-.56).toArray()],thick:.05,thin:.02},new Paint(c),false,3,4)
    for(let j=0;j<(date?22:4);j++){
      const a=base+(date?j*2.4:(j-1.5)*.81+rand()*.28),y=(j%3===0?.37:-.06)-rand()*.78
      const r=date?.21*(1-j/30):m!.rx*Math.sqrt(1-y*y)+.095
      const at=bunch?bunch.clone().add(new Vector3(r*Math.cos(a),-j*.029,r*Math.sin(a))):new Vector3(m!.x+r*Math.cos(a),m!.y+y*m!.ry,m!.z+r*Math.sin(a))
      const size=(date?.082:.15)*(1+rand()*.24),tone=skin.clone().lerp(new Color('#ffb324'),rand()*(date?.68:.18))
      if(level===2 && j%(date?3:2))continue
      for(let k=0;k<points.count;k++){
        const n=new Vector3().fromBufferAttribute(points,k)
        const w=f==='pear'?.85-.35*n.y:f==='lemon'?.79:1
        const v=new Vector3(n.x*w,n.y*(date?1.55:f==='pear'?1.32:f==='mandarin'?.86:1),n.z*w)
        if(f==='apple')v.y*=1-.16*n.y**6
        sheet.add(at.clone().addScaledVector(v,size),n,tone,.83+.27*n.y)
      }
      if(!level&&!date){
        const stalk=at.clone().add(new Vector3(-.18*Math.cos(a),size*1.34,-.18*Math.sin(a)))
        limb(sheet,{points:[at.toArray(),stalk.toArray()],thick:.021,thin:.012},new Paint(c),false,2,3)
        leaf(sheet,stalk,new Vector3(-Math.sin(a),.21,Math.cos(a)).normalize(),new Vector3(0,1,0),new Color('#539440'),.23,.085,accents)
        if(f==='pomegranate')for(let k=0;k<5;k++){
          for(const [t,h] of [[k,-.87],[k+.5,-1.34],[k+1,-.87]])sheet.add(at.clone().addScaledVector(new Vector3(.38*Math.sin(t!*TURN/5),h!,.38*Math.cos(t!*TURN/5)),size),new Vector3(0,-1,0),tone)
        }
      }
    }
  }
  sphere.dispose()
}

function planOf(shape: TreeShape, random: () => number, wide: number): Plan {
  const trunk = (tall: number, lean: number, thick: number, thin: number, roots = 1): Limb => ({ points: [[0, 0, 0], [lean * 0.1, tall * 0.35, 0], [lean * 0.6, tall * 0.7, 0.06], [lean, tall, 0]], thick, thin, roots });
  const lean = (random() - 0.5) * 0.7;
  if (shape === 'bush')
    return { tall: 1.05, limbs: [], masses: [{ x: 0, y: 0.52, z: 0, rx: 0.62 * wide, ry: 0.5 }, ...[0, 1, 2].map((i) => {
      const turn = (i / 3) * TURN + random() * 0.9, r = 0.36 + random() * 0.1;
      return { x: Math.cos(turn) * 0.46 * wide, y: r * 0.82, z: Math.sin(turn) * 0.46 * wide, rx: r * wide, ry: r * 0.8 };
    })] };
  if(shape==='river'||shape==='coastal'){
    const pine=shape==='coastal'
    const limbs:Limb[]=[{points:[[0,0,0],[-.44,1.3,0],[.28,2.4,.15],[.17,3.55,0],[1.33,4.62,-.1]],roots:.66,thick:.34,thin:.07}]
    const masses:Mass[]=[]
    for(let i=0;i<7;i++){
      const a=i*2.41+random()*.29,y=2.28+.41*i,r=(2.65-i*.32)*wide
      const x=Math.cos(a)*r+(pine?1.13:.42),z=Math.sin(a)*r
      const start:Point=i<3?[.28,2.4,.15]:i<6?[.17,3.55,0]:[1.33,4.62,-.1]
      limbs.push({points:[start,[(start[0]+x)*.5,y-.56,z*.58],[x,y,z]],thick:.155-i*.012,thin:.048})
      masses.push({x,y:y+.13,z,rx:1.04+random()*.32,ry:pine?.35:.68})
      masses.push({x:x-.61,y:y+.47,z:z+.35,rx:.68+random()*.24,ry:pine?.28:.49})
    }
    return {limbs,masses,tall:5.8}
  }
  if (shape === 'pine')
    return { tall: 7.9, limbs: [trunk(7, 0, 0.34, 0.06, 0.9)], masses: Array.from({ length: 5 }, (_, i) => ({ x: 0, y: 2.3 + i * 1.15, z: 0, rx: (2.1 - i * 0.34) * (0.94 + random() * 0.12) * wide, ry: 1, cone: true })) };
  if (shape === 'cypress')
    return { tall: 7.2, limbs: [trunk(5, 0, 0.26, 0.1, 0.7)], masses: [[1.7, 0.78, 1.1], [2.9, 0.86, 1.3], [4.2, 0.76, 1.3], [5.4, 0.56, 1.2], [6.3, 0.34, 0.9]].map(([y, r, h]) => ({ x: 0, y: y!, z: 0, rx: r! * wide, ry: h! })) };
  if (shape === 'palm') {
    const bend = 0.9 + random() * 0.7, top: Point = [bend, 5.6, 0];
    return { tall: 6.7, limbs: [{ points: [[0, 0, 0], [0.08, 1.8, 0], [bend * 0.45, 3.9, 0], top], thick: 0.3, thin: 0.17, roots: 0.7 }], masses: [], fronds: top };
  }
  if (shape === 'bare') {
    const limbs = [trunk(2.9, lean, 0.36, 0.2)];
    const grow = (from: Vector3, way: Vector3, long: number, thick: number, depth: number) => {
      const to = from.clone().addScaledVector(way, long);
      limbs.push({ points: [from.toArray(), from.clone().lerp(to, 0.5).add(new Vector3(0, long * 0.07, 0)).toArray(), to.toArray()], thick, thin: thick * 0.5 });
      if (depth) for (let i = 0; i < 3; i += 1) grow(from.clone().lerp(to, 0.55 + i * 0.22), way.clone().add(new Vector3((random() - 0.5) * 1.7, random() * 0.5, (random() - 0.5) * 1.7)).normalize(), long * 0.58, thick * 0.55, depth - 1);
    };
    for (let i = 0; i < 5; i += 1) { const turn = (i / 5) * TURN + random() * 0.6; grow(new Vector3(lean * 0.8, 2.1 + i * 0.18, 0), new Vector3(Math.cos(turn) * wide, 0.95 + random() * 0.5, Math.sin(turn) * wide).normalize(), 2, 0.17, 2); }
    return { tall: 6, limbs, masses: [] };
  }
  if (shape === 'layers') {
    // Flat clouds on side branches, like an old garden pine.
    const limbs: Limb[] = [{ points: [[0, 0, 0], [0.5, 1.3, 0.1], [-0.15, 2.7, 0], [0.3, 4.1, 0]], thick: 0.36, thin: 0.14, roots: 0.9 }], masses: Mass[] = [{ x: 0.3, y: 4.55, z: 0, rx: 1.15 * wide, ry: 0.5 }];
    for (let i = 0; i < 5; i += 1) {
      const turn = i * 2.4 + random() * 0.4, y = 1.9 + i * 0.48, far = (1.75 - i * 0.16) * wide, r = (1.15 - i * 0.07 + random() * 0.12) * wide, x = Math.cos(turn) * far, z = Math.sin(turn) * far;
      limbs.push({ points: [[0.1, y - 0.35, 0], [x * 0.5, y - 0.12, z * 0.5], [x, y, z]], thick: 0.14, thin: 0.06 });
      masses.push({ x, y: y + 0.25, z, rx: r, ry: 0.42 });
    }
    return { tall: 5.05, limbs, masses };
  }
  const kind = { oak: [2.9, 1.6, 5, 1, 0.4], tall: [4.1, 1.25, 4, 1, 0.34], birch: [3.9, 0.85, 4, 0.78, 0.2], umbrella: [3.7, 2.05, 6, 0.95, 0.3], willow: [3.1, 1.5, 5, 1, 0.42] }[shape]!;
  const [tall, spread, count, big, thick] = kind as [number, number, number, number, number], flat = shape === 'umbrella' ? 0.42 : 0.72, slim = shape === 'tall' || shape === 'birch';
  const limbs = [trunk(tall, lean, thick, thick * 0.5, shape === 'birch' ? 0.5 : 1)], masses: Mass[] = [];
  masses.push({ x: lean, y: tall + (slim ? 2.6 * big : shape === 'umbrella' ? 1.05 : 1.9), z: 0, rx: (slim ? 1.15 : 1.45) * big * wide, ry: (slim ? 1.1 : 1.05) * (shape === 'umbrella' ? 0.5 : big) });
  for (let i = 0; i < count; i += 1) {
    const turn = (i / count) * TURN + random() * 0.5, far = spread * wide * (0.8 + random() * 0.25), y = tall + 0.45 + random() * (slim ? 1 : shape === 'umbrella' ? 0.25 : 0.7), r = (1.05 + random() * 0.28) * big;
    const x = lean + Math.cos(turn) * far, z = Math.sin(turn) * far;
    masses.push({ x, y, z, rx: r * wide, ry: r * flat });
    limbs.push({ points: [[lean * 0.7, tall * 0.72 + random() * 0.4, 0], [lean + Math.cos(turn) * far * 0.45, tall * 0.96, Math.sin(turn) * far * 0.45], [x, y, z]], thick: thick * 0.36, thin: 0.05 });
  }
  if (shape !== 'umbrella') masses.push({ x: lean + 0.5 * big * wide, y: tall + 1.3, z: 0.65 * big * wide, rx: 1.12 * big * wide, ry: 0.8 * big }, { x: lean - 0.6 * big * wide, y: tall + 1.4, z: -0.45 * big * wide, rx: 1.06 * big * wide, ry: 0.78 * big });
  const strands: Point[] = [];
  if (shape === 'willow') for (let i = 0; i < 46; i += 1) { const turn = (i / 46) * TURN, m = masses[1 + (i % count)]!, near = 0.62 + random() * 0.55; strands.push([lean + Math.cos(turn) * (spread * wide + m.rx * 0.8) * near, m.y + 0.35 - near * 0.35, Math.sin(turn) * (spread * wide + m.rx * 0.8) * near]); }
  return { tall: Math.max(...masses.map((m) => m.y + m.ry)) , limbs, masses, ...(strands.length ? { strands } : {}), ...(shape === 'birch' ? { white: true } : {}) };
}

/** Three levels: everything, fewer and bigger leaves, and round masses without leaves. */
export function buildTree(choices: TreeChoices, material: string, glow: string): GeneratedBuild {
  const { shape, seed, finish } = choices, plan = planOf(shape, dice(seed + 1), choices.width), paint = new Paint(choices), size = choices.height / plan.tall, planes = finish === 'low-poly';
  const levels = [0, 1, 2].map((level): GeneratedMesh[] => {
    const sheet = new Sheet(), random = dice(seed + 7);
    // Far copies keep the trunk, and a bare tree its big branches.
    const kept = level === 2 ? plan.limbs.filter((l) => l.roots !== undefined || (shape!=='bare' && l.thick>.05) || (shape === 'bare' && l.thick > 0.08)) : plan.limbs;
    for (const l of kept) { const main = l.roots !== undefined; limb(sheet, l, paint, !!plan.white, main ? [planes ? 5 : 12, planes ? 4 : 8, 4][level]! : level ? 2 : 4, main ? [planes ? 6 : 9, planes ? 5 : 7, 5][level]! : level ? 3 : l.thick < 0.08 ? 3 : 5); }
    crown(sheet, plan.masses, paint, random, level, shape === 'bush');
    if (plan.strands) for (const from of plan.strands.filter((_, i) => i % [1, 2, 4][level]! === 0)) strand(sheet, from, paint, random, level);
    if (plan.fronds) fronds(sheet, plan.fronds, paint, random, level);
    if(choices.fruit)harvest(sheet,plan,choices,level)
    const meshes: GeneratedMesh[] = [{ geometry: sheet.geometry(), material }];
    if (choices.lights && plan.masses.length) meshes.push({ geometry: lights(plan.masses, plan.tall - (shape === 'pine' ? 0 : 0.1), random, level), material: glow });
    for (const mesh of meshes) mesh.geometry.scale(size, size, size);
    return meshes;
  });
  fitLevels(levels,choices.height)
  if (shape === 'bush') return { levels };
  // Players bump into the trunk and walk under the crown.
  const half = Math.max(0.2, plan.limbs[0]!.thick * 1.05 * size);
  return { levels, blocks: { min: [-half, 0, -half], max: [half, plan.tall * 0.55 * size, half] } };
}
