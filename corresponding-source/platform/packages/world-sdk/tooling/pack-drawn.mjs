// Turns the finished Blender files of the Simple style into item files: per level one painted mesh and one line mesh,
// centred, on the ground, with a smaller picture for the levels further away. Writes the size table of the library too.
//   node tooling/pack-drawn.mjs <folder with <slug>/01.glb, middle/, far/> ...   (see ITEMS below)
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

/**
 * Slug → which boxes people bump into: node names, one box each around all that match. `{ name, cell }` follows the
 * shape instead, for bridges and scattered stones: one box per `cell` metres on the ground, leaving out what stays
 * lower than `from` metres (0.2 when not given). An empty list is something people walk through.
 */
export const ITEMS = {
  'simple-small-plane': [/^Fuselage|^Windshield/, /^High wing/, /^Fin$/, /^Horizontal/, /^Propeller|^Spinner/, /^Wheel\.L/, /^Wheel\.R/, /^Wheel\.N/],
  'simple-passenger-plane': [/^Fuselage/, /^Wing$/, /^Fin$/, /^Tailplane$/, /^Engine$/, /^Engine\.001$/, /^Main gear\.L/, /^Main gear\.R/, /^Nose gear/],
  'simple-jet': [/^Fuselage/, /^Canopy/, /^Wing$|^Wing cap$/, /^Wing\.001|^Wing cap\.001/, /^Fin$/, /^Fin\.001/, /^Tailplane/, /^Intake$/, /^Intake\.001/, /^Tank$/, /^Tank\.001/, /^Main gear\.L/, /^Main gear\.R/, /^Nose gear/],
  'simple-biplane': [/^Fuselage/, /^Cowling/, /^Upper/, /^Lower/, /^Stabilizer/, /^Propeller/, /^Pillar$/, /^Pillar\.001/, /^Pillar\.002/, /^Pillar\.003/, /^Wheel\.L/, /^Wheel\.R/],
  'simple-helicopter': [/^Cabin/, /^Boom/, /^Shroud/, /^Fin/, /^Keel/, /^(Mast|Gearbox|Flange)/, /^(Blade|Dome)/, /^(Skid|Brace|Foot)(\.\d+)?$/],
  'simple-drone': [/^Canopy/, /^Undertray/, /^Camera pitch/, /^(Guard|Dome|Motor|Foot) FL/, /^(Guard|Dome|Motor|Foot) FR/, /^(Guard|Dome|Motor|Foot) BL/, /^(Guard|Dome|Motor|Foot) BR/],
  'simple-glider': [/^Fuselage/, /^Canopy/, /^Wing L/, /^Wing R/, /^Fin$/, /^Rudder/, /^Tailplane/, /^Belly wheel/],
  'simple-airship': [/^Envelope/, /^Gondola/, /^Rail$/, /^Cabin/, /^Stabilizer$/, /^Stabilizer.?001/, /^Blade$/, /^Blade.?001/],
  'simple-rocket': [/^Hull/, /^Skirt/, /^Nozzle/, /^Bezel/, /^Fin 1/, /^Fin 2/, /^Fin 3/, /^Fin 4/],
  'simple-sailing-boat': [/^(Keel|Waterline|Gunwale)/, /^Fore cabin/, /^Aft cabin/, /^Mast$/, /^Boom$/, /^Bowsprit$/],
  'simple-rowing-boat': [/^(Keel|Garboard|Gunwale|Lower plank|Upper plank|Sheer plank|Stem)/, /^Oar L$/, /^Oar R$/],
  'simple-fishing-boat': [/^(Hull|Bulwark)$/, /^(Wheelhouse|Roof)$/, /^Crane$/, /^Mast$/, /^(Cord|Net|Float)/],
  'simple-speedboat': [/^Speedboat hull$/, /^(Screen|Quarter glass)/, /^Seat back/],
  'simple-ferry': [/^Ferry hull/, /^Main house/, /^Upper house/, /^Bridge( base)?$/, /^Funnel/],
  'simple-sparrow': [/^Body|^Eye|^Beak/, /^T[AB0-9]/, /^(Leg|Toe|Claw|Foot) R/, /^(Leg|Toe|Claw|Foot) L/],
  'simple-pigeon': [/^Body|^Eye|^Beak/, /^T[AB0-9]/, /^(Leg|Toe|Claw|Foot) R/, /^(Leg|Toe|Claw|Foot) L/],
  'simple-parrot': [/^Body|^Eye|^Beak/, /^T[AB0-9]/, /^(Leg|Toe|Claw|Foot) R/, /^(Leg|Toe|Claw|Foot) L/],
  'simple-owl': [/^Body|^Eye|^Beak/, /^T[AB0-9]/, /^(Leg|Toe|Claw|Foot) R/, /^(Leg|Toe|Claw|Foot) L/],
  'simple-eagle': [/^Body|^Eye|^Beak/, /^T[AB0-9]/, /^(Leg|Toe|Claw|Foot) R/, /^(Leg|Toe|Claw|Foot) L/],
  'simple-falcon': [/^Body|^Eye|^Beak/, /^T[AB0-9]/, /^(Leg|Toe|Claw|Foot) R/, /^(Leg|Toe|Claw|Foot) L/],
  'simple-crow': [/^Body|^Eye|^Beak/, /^T[AB0-9]/, /^(Leg|Toe|Claw|Foot) R/, /^(Leg|Toe|Claw|Foot) L/],
  'simple-seagull': [/^Body|^Eye|^Beak/, /^(Leg|Toe|Claw|Foot) R/, /^(Leg|Toe|Claw|Foot) L/],
  'simple-swan': [/^Body|^Eye|^Beak/, /^T[AB0-9]/, /^(Leg|Toe|Claw|Foot) R/, /^(Leg|Toe|Claw|Foot) L/],
  'simple-flamingo': [/^Body|^Eye|^Beak/, /^(Leg|Toe|Claw|Foot) R/, /^(Leg|Toe|Claw|Foot) L/],
  'simple-peacock': [/^Body|^Eye|^Beak/, /^(Leg|Toe|Claw|Foot) R/, /^(Leg|Toe|Claw|Foot) L/],
  'simple-stork': [/^Body|^Eye|^Beak/, /^(Leg|Toe|Claw|Foot) R/, /^(Leg|Toe|Claw|Foot) L/],
  'simple-penguin': [/^Body|^Eye|^Beak/, /^(Leg|Toe|Claw|Foot) R/, /^(Leg|Toe|Claw|Foot) L/],
  'simple-ostrich': [/^Body|^Eye|^Beak/, /^(Leg|Toe|Claw|Foot) R/, /^(Leg|Toe|Claw|Foot) L/],
  'simple-robin': [/^Body|^Eye|^Beak/, /^T[AB0-9]/, /^(Leg|Toe|Claw|Foot) R/, /^(Leg|Toe|Claw|Foot) L/],
  'simple-hummingbird': [/^Body|^Eye|^Beak/, /^(Leg|Toe|Claw|Foot) R/, /^(Leg|Toe|Claw|Foot) L/],
  'simple-pelican': [/^Body|^Eye|^Beak/, /^T[AB0-9]/, /^(Leg|Toe|Claw|Foot) R/, /^(Leg|Toe|Claw|Foot) L/],
  'simple-woodpecker': [/^Body|^Eye|^Beak/, /^T[AB0-9]/, /^(Leg|Toe|Claw|Foot) R/, /^(Leg|Toe|Claw|Foot) L/],
  'simple-turkey': [/^Body|^Eye|^Beak/, /^(Leg|Toe|Claw|Foot) R/, /^(Leg|Toe|Claw|Foot) L/],
  'simple-toucan': [/^Body|^Eye|^Beak/, /^T[AB0-9]/, /^(Leg|Toe|Claw|Foot) R/, /^(Leg|Toe|Claw|Foot) L/],
  'simple-fox': [/^Body/, /^Head/, /^(Fore|Paw F|Hoof F)/, /^(Hind|Paw H|Hoof H|Foot)/, /^(Tail|Brush)/],
  'simple-wolf': [/^Body/, /^Head/, /^(Fore|Paw F|Hoof F)/, /^(Hind|Paw H|Hoof H|Foot)/, /^(Tail|Brush)/],
  'simple-bear': [/^Body/, /^Head/, /^(Fore|Paw F|Hoof F)/, /^(Hind|Paw H|Hoof H|Foot)/],
  'simple-deer': [/^Body/, /^Head/, /^(Fore|Paw F|Hoof F)/, /^(Hind|Paw H|Hoof H|Foot)/, /^(Tail|Brush)/, /^Antler/],
  'simple-fawn': [/^Body/, /^Head/, /^(Fore|Paw F|Hoof F)/, /^(Hind|Paw H|Hoof H|Foot)/, /^(Tail|Brush)/],
  'simple-squirrel': [/^Body/, /^Head/, /^(Hind|Paw H|Hoof H|Foot)/, /^(Tail|Brush)/],
  'simple-hedgehog': [/^Body/, /^Head/, /^(Fore|Paw F|Hoof F)/, /^(Hind|Paw H|Hoof H|Foot)/],
  'simple-raccoon': [/^Body/, /^Head/, /^(Fore|Paw F|Hoof F)/, /^(Hind|Paw H|Hoof H|Foot)/, /^(Tail|Brush)/],
  'simple-lion': [/^Body/, /^Head/, /^(Fore|Paw F|Hoof F)/, /^(Hind|Paw H|Hoof H|Foot)/, /^(Tail|Brush)/],
  'simple-tiger': [/^Body/, /^Head/, /^(Fore|Paw F|Hoof F)/, /^(Hind|Paw H|Hoof H|Foot)/, /^(Tail|Brush)/],
  'simple-elephant': [/^Body/, /^Head/, /^(Fore|Paw F|Hoof F)/, /^(Hind|Paw H|Hoof H|Foot)/, /^(Tail|Brush)/, /^Trunk/],
  'simple-giraffe': [/^Body/, /^Head/, /^(Fore|Paw F|Hoof F)/, /^(Hind|Paw H|Hoof H|Foot)/, /^(Tail|Brush)/],
  'simple-zebra': [/^Body/, /^Head/, /^(Fore|Paw F|Hoof F)/, /^(Hind|Paw H|Hoof H|Foot)/, /^(Tail|Brush)/],
  'simple-monkey': [/^Body/, /^Head/, /^(Fore|Paw F|Hoof F)/, /^(Hind|Paw H|Hoof H|Foot)/, /^(Tail|Brush)/],
  'simple-panda': [/^Body/, /^Head/, /^(Fore|Paw F|Hoof F)/, /^(Hind|Paw H|Hoof H|Foot)/, /^(Tail|Brush)/],
  'simple-koala': [/^Body/, /^Head/, /^(Fore|Paw F|Hoof F)/, /^(Hind|Paw H|Hoof H|Foot)/],
  'simple-kangaroo': [/^Body/, /^Head/, /^(Fore|Paw F|Hoof F)/, /^(Hind|Paw H|Hoof H|Foot)/, /^(Tail|Brush)/],
  'simple-crocodile': [/^Body/, /^Head/, /^(Fore|Paw F|Hoof F)/, /^(Hind|Paw H|Hoof H|Foot)/, /^(Tail|Brush)/],
  'simple-turtle': [/^Head/, /^(Fore|Paw F|Hoof F)/, /^(Hind|Paw H|Hoof H|Foot)/, /^Dome/],
  'simple-snake': [/^Body/, /^Head/],
  'simple-clownfish': [/^(Body|Chest|Shell|Bell|Rear|Star)/, /^Tail/],
  'simple-goldfish': [/^(Body|Chest|Shell|Bell|Rear|Star)/],
  'simple-shark': [/^(Body|Chest|Shell|Bell|Rear|Star)/, /^Tail/],
  'simple-dolphin': [/^(Body|Chest|Shell|Bell|Rear|Star)/],
  'simple-whale': [/^(Body|Chest|Shell|Bell|Rear|Star)/],
  'simple-octopus': [/^(Body|Chest|Shell|Bell|Rear|Star)/],
  'simple-jellyfish': [/^(Body|Chest|Shell|Bell|Rear|Star)/],
  'simple-crab': [/^(Body|Chest|Shell|Bell|Rear|Star)/],
  'simple-starfish': [/^(Body|Chest|Shell|Bell|Rear|Star)/],
  'simple-seahorse': [/^(Body|Chest|Shell|Bell|Rear|Star)/, /^(Head|Face)/],
  'simple-manta-ray': [/^(Body|Chest|Shell|Bell|Rear|Star)/, /^Tail/],
  'simple-seal': [/^(Body|Chest|Shell|Bell|Rear|Star)/, /^(Head|Face)/],
  'simple-frog': [/^(Body|Chest|Shell|Bell|Rear|Star)/, /^(Head|Face)/],
  'simple-snail': [/^(Body|Chest|Shell|Bell|Rear|Star)/],
  'simple-butterfly': [/^(Body|Chest|Shell|Bell|Rear|Star)/, /^(Head|Face)/],
  'simple-bee': [/^(Body|Chest|Shell|Bell|Rear|Star)/, /^(Head|Face)/],
  'simple-ladybird': [/^(Body|Chest|Shell|Bell|Rear|Star)/, /^(Head|Face)/],
  'simple-dragonfly': [/^(Body|Chest|Shell|Bell|Rear|Star)/, /^(Head|Face)/, /^Tail/],
  'simple-ant': [/^(Body|Chest|Shell|Bell|Rear|Star)/, /^(Head|Face)/, /^Tail/],
  'simple-spider': [/^(Body|Chest|Shell|Bell|Rear|Star)/, /^(Head|Face)/],
  'simple-small-cloud': [],
  'simple-medium-cloud': [],
  'simple-large-cloud': [],
  'simple-flat-cloud': [],
  'simple-long-cloud': [],
  'simple-cloud-ring': [],
  'simple-rain-cloud': [],
  'simple-thunderstorm': [],
  'simple-snow-cloud': [],
  'simple-sunset-clouds': [],
  'simple-sun': [],
  'simple-crescent-moon': [],
  'simple-full-moon': [],
  'simple-stars': [],
  'simple-rainbow': [],
  'simple-hot-air-balloon': [/^Bag/, /^Basket/],
  'simple-kite': [],
  'simple-mist-bank': [],
  'simple-wind-swirl': [],
  'simple-shooting-star': [],
  'simple-pond': [{ name: /^Rock/, cell: 0.4 }],
  'simple-lake': [{ name: /^Rock/, cell: 0.7, from: 0.35 }],
  'simple-straight-river': [{ name: /^Rock/, cell: 0.7, from: 0.35 }],
  'simple-river-bend': [{ name: /^Rock/, cell: 0.7, from: 0.35 }],
  'simple-river-fork': [{ name: /^Rock/, cell: 0.7, from: 0.35 }],
  'simple-waterfall': [{ name: /^Rock/, cell: 0.7, from: 0.35 }],
  'simple-tall-waterfall': [{ name: /^Rock/, cell: 1, from: 0.4 }],
  'simple-spring': [{ name: /^Rock/, cell: 0.4 }],
  'simple-stream-with-stones': [{ name: /^Rock/, cell: 0.7, from: 0.35 }],
  'simple-beach-edge': [{ name: /^Rock/, cell: 0.4 }],
  'simple-sea-waves': [],
  'simple-sea-foam': [],
  'simple-fountain': [{ name: /^(Rim|Block|Rock|Foot|Dish)/, cell: 0.3 }],
  'simple-well': [/^(Block|Rim)/, /^Tile/, { name: /^Wood/, cell: 0.2 }],
  'simple-puddle': [{ name: /^Rock/, cell: 0.4 }],
  'simple-ice-sheet': [{ name: /^Ice/, cell: 0.8, from: 0 }],
  'simple-wooden-bridge': [{ name: /^Deck/, cell: 0.4, from: 0 }, { name: /^Wood/, cell: 0.3 }, { name: /^Rock/, cell: 0.7 }],
  'simple-stone-bridge': [{ name: /^(Block|Rim)/, cell: 0.4, from: 0 }, { name: /^Rock/, cell: 0.7 }],
  'simple-jetty': [{ name: /^Deck/, cell: 0.4, from: 0 }],
  'simple-lotus-pond': [{ name: /^Rock/, cell: 0.4 }],
};
/**
 * How a model stands on the ground when its file shows it flying: `name` and `rotation` turn out folded parts
 * (wheels down, axle across), `pitch` lifts the nose by that many degrees, for planes that rest on a tail skid.
 */
const GROUND = { 'simple-jet': { name: /gear/, rotation: [0, -Math.SQRT1_2, 0, Math.SQRT1_2] }, 'simple-biplane': { pitch: 18.7 } };
/** Items look toward +z in a place (`turn` 0). The files look toward -z; the first aircraft and boats were published that way and stay so. */
const AWAY = /^simple-(small-plane|passenger-plane|jet|biplane|helicopter|drone|glider|airship|rocket|sailing-boat|rowing-boat|fishing-boat|speedboat|ferry)$/;
const root = fileURLToPath(new URL('../../../apps/web/public/models/drawn/', import.meta.url));
const table = fileURLToPath(new URL('../../core-library/src/3d-models/cartoon/_drawn-sizes.ts', import.meta.url));
const TYPES = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

function read(file) {
  const all = readFileSync(file), jsonSize = all.readUInt32LE(12), json = JSON.parse(all.subarray(20, 20 + jsonSize)), bin = all.subarray(28 + jsonSize);
  const accessor = (i) => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], T = TYPES[a.componentType], w = WIDTH[a.type], step = v.byteStride ?? w * T.BYTES_PER_ELEMENT;
    const out = new Float64Array(a.count * w), view = new DataView(bin.buffer, bin.byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0));
    const get = { 5121: 'getUint8', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
    const scale = a.normalized ? 1 / (2 ** (8 * T.BYTES_PER_ELEMENT) - 1) : 1;
    for (let k = 0; k < a.count; k += 1) for (let c = 0; c < w; c += 1) out[k * w + c] = view[get](k * step + c * T.BYTES_PER_ELEMENT, true) * scale;
    return { data: out, count: a.count, width: w };
  };
  const image = json.images?.[0], iv = image && json.bufferViews[image.bufferView];
  return { json, accessor, picture: iv ? bin.subarray(iv.byteOffset ?? 0, (iv.byteOffset ?? 0) + iv.byteLength) : null };
}

const multiply = (a, b) => { const o = Array(16).fill(0); for (let c = 0; c < 4; c += 1) for (let r = 0; r < 4; r += 1) for (let k = 0; k < 4; k += 1) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
function local(node) {
  if (node.matrix) return node.matrix;
  const [x, y, z, w] = node.rotation ?? [0, 0, 0, 1], [sx, sy, sz] = node.scale ?? [1, 1, 1], [tx, ty, tz] = node.translation ?? [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0, 2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0, 2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1];
}

/** Everything in one level: painted parts, line parts and a box per part. */
function gather(file, ground, turned) {
  const { json, accessor, picture } = read(file), out = [0, 1].map(() => ({ position: [], normal: [], uv: [], color: [], index: [] })), boxes = [];
  if (ground?.name) for (const node of json.nodes) if (ground.name.test(node.name ?? '')) node.rotation = ground.rotation;
  const walk = (i, parent, names) => {
    const node = json.nodes[i], m = multiply(parent, local(node)), path = [...names, node.name ?? ''];
    for (const p of node.mesh === undefined ? [] : json.meshes[node.mesh].primitives) {
      const ink = /ink/i.test(json.materials[p.material]?.name ?? ''), to = out[ink ? 1 : 0], base = to.position.length / 3;
      const pos = accessor(p.attributes.POSITION), nor = accessor(p.attributes.NORMAL), uv = p.attributes.TEXCOORD_0 === undefined ? null : accessor(p.attributes.TEXCOORD_0), col = p.attributes.COLOR_0 === undefined ? null : accessor(p.attributes.COLOR_0);
      const box = { path, ink, first: to.index.length, last: 0, min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] };
      for (let k = 0; k < pos.count; k += 1) {
        const [x, y, z] = pos.data.subarray(k * 3, k * 3 + 3), [a, b, c] = nor.data.subarray(k * 3, k * 3 + 3);
        const q = [0, 1, 2].map((r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]), n = [0, 1, 2].map((r) => m[r] * a + m[4 + r] * b + m[8 + r] * c), l = Math.hypot(...n) || 1;
        to.position.push(...q); to.normal.push(...n.map((v) => v / l));
        q.forEach((v, r) => { box.min[r] = Math.min(box.min[r], v); box.max[r] = Math.max(box.max[r], v); });
        if (!ink) { to.uv.push(uv ? uv.data[k * 2] : 0, uv ? uv.data[k * 2 + 1] : 0); for (let c2 = 0; c2 < 3; c2 += 1) to.color.push(col ? col.data[k * col.width + c2] : 1); }
      }
      // A mirrored part (negative scale) turns its triangles inside out: turn them back.
      const order = p.indices === undefined ? Array.from({ length: pos.count }, (_, k) => k) : accessor(p.indices).data;
      const mirrored = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]) < 0;
      for (let k = 0; k < order.length; k += 3) to.index.push(base + order[k], base + order[k + (mirrored ? 2 : 1)], base + order[k + (mirrored ? 1 : 2)]);
      box.last = to.index.length; boxes.push(box);
    }
    for (const child of node.children ?? []) walk(child, m, path);
  };
  const c = Math.cos((ground?.pitch ?? 0) * Math.PI / 180), d = Math.sin((ground?.pitch ?? 0) * Math.PI / 180);
  for (const i of json.scenes[json.scene ?? 0].nodes) walk(i, turned ? [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1] : [1, 0, 0, 0, 0, c, d, 0, 0, -d, c, 0, 0, 0, 0, 1], []);
  return { out, boxes, picture };
}

/** Boxes that follow a shape seen from above: the lowest and highest point in every cell, equal neighbours joined. */
function cells(part, boxes, { cell, from = 0.2 }, shift) {
  const columns = new Map(), point = (i) => [0, 1, 2].map((r) => part.position[i * 3 + r] + shift[r]);
  for (const box of boxes) for (let k = box.first; k < box.last; k += 3) {
    const [a, b, c] = [0, 1, 2].map((n) => point(part.index[k + n])), longest = Math.max(Math.hypot(a[0] - b[0], a[2] - b[2]), Math.hypot(b[0] - c[0], b[2] - c[2]), Math.hypot(c[0] - a[0], c[2] - a[2])), n = Math.ceil(longest / cell * 3) + 1;
    for (let i = 0; i <= n; i += 1) for (let j = 0; j <= n - i; j += 1) {
      const [x, y, z] = [0, 1, 2].map((r) => a[r] + (b[r] - a[r]) * i / n + (c[r] - a[r]) * j / n), key = `${Math.floor(x / cell)},${Math.floor(z / cell)}`, now = columns.get(key);
      if (now) { now[0] = Math.min(now[0], y); now[1] = Math.max(now[1], y); } else columns.set(key, [y, y]);
    }
  }
  const out = [];
  for (const [key, [low, high]] of [...columns].map(([k, v]) => [k.split(',').map(Number), v]).sort((p, q) => p[0][1] - q[0][1] || p[0][0] - q[0][0])) {
    if (high < from) continue;
    const last = out.at(-1), min = [key[0] * cell, low, key[1] * cell], max = [min[0] + cell, high, min[2] + cell];
    if (last && last.min[2] === min[2] && Math.abs(last.max[0] - min[0]) < 1e-6 && Math.abs(last.max[1] - high) < 0.06 && Math.abs(last.min[1] - low) < 0.2) { last.max[0] = max[0]; last.max[1] = Math.max(last.max[1], high); last.min[1] = Math.min(last.min[1], low); } else out.push({ min, max });
  }
  // Then the same strips of the rows behind each other.
  const joined = [];
  for (const box of out) {
    const same = joined.find((b) => Math.abs(b.max[2] - box.min[2]) < 1e-6 && Math.abs(b.min[0] - box.min[0]) < 1e-6 && Math.abs(b.max[0] - box.max[0]) < 1e-6 && Math.abs(b.max[1] - box.max[1]) < 0.12 && Math.abs(b.min[1] - box.min[1]) < 0.3);
    if (same) { same.max[2] = box.max[2]; same.max[1] = Math.max(same.max[1], box.max[1]); same.min[1] = Math.min(same.min[1], box.min[1]); } else joined.push(box);
  }
  return joined;
}

function write(file, level, shift, picture) {
  const chunks = [], views = [], accessors = [];
  let size = 0;
  const add = (array, target) => { const b = Buffer.from(array.buffer, array.byteOffset, array.byteLength), pad = (4 - (b.length % 4)) % 4; views.push({ buffer: 0, byteOffset: size, byteLength: b.length, ...(target ? { target } : {}) }); chunks.push(b, Buffer.alloc(pad)); size += b.length + pad; return views.length - 1; };
  const attribute = (values, type, componentType, array, extra = {}) => { accessors.push({ bufferView: add(array, 34962), componentType, count: values.length / WIDTH[type], type, ...extra }); return accessors.length - 1; };
  const drawn = level.filter((part) => part.index.length), meshes = drawn.map((part) => {
    const i = level.indexOf(part);
    const position = Float32Array.from(part.position, (v, k) => v + shift[k % 3]), min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
    position.forEach((v, k) => { min[k % 3] = Math.min(min[k % 3], v); max[k % 3] = Math.max(max[k % 3], v); });
    const attributes = { POSITION: attribute(part.position, 'VEC3', 5126, position, { min, max }), NORMAL: attribute(part.normal, 'VEC3', 5126, Float32Array.from(part.normal)) };
    if (!i) { attributes.TEXCOORD_0 = attribute(part.uv, 'VEC2', 5126, Float32Array.from(part.uv)); attributes.COLOR_0 = attribute(part.color, 'VEC3', 5126, Float32Array.from(part.color)); }
    const wide = part.position.length / 3 > 65535;
    accessors.push({ bufferView: add(wide ? Uint32Array.from(part.index) : Uint16Array.from(part.index), 34963), componentType: wide ? 5125 : 5123, count: part.index.length, type: 'SCALAR' });
    return { name: i ? 'Line' : 'Paint', primitives: [{ attributes, indices: accessors.length - 1, material: i }] };
  });
  const image = add(new Uint8Array(picture)), unlit = { KHR_materials_unlit: {} };
  const json = { asset: { version: '2.0', generator: 'Genvr' }, scene: 0, scenes: [{ nodes: meshes.map((_, i) => i) }], nodes: meshes.map(({ name }, mesh) => ({ mesh, name })), meshes, accessors, bufferViews: views, buffers: [{ byteLength: size }],
    images: [{ bufferView: image, mimeType: 'image/png' }], samplers: [{ magFilter: 9729, minFilter: 9987 }], textures: [{ source: 0, sampler: 0 }], extensionsUsed: ['KHR_materials_unlit'],
    materials: [{ name: 'Paint', extensions: unlit, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 1 } }, { name: 'Line', extensions: unlit, pbrMetallicRoughness: { baseColorFactor: [0.018, 0.003, 0.006, 1], metallicFactor: 0, roughnessFactor: 1 } }] };
  let text = Buffer.from(JSON.stringify(json)); text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 32)]);
  const bin = Buffer.concat(chunks), head = Buffer.alloc(20), mid = Buffer.alloc(8);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + bin.length, 8); head.writeUInt32LE(text.length, 12); head.writeUInt32LE(0x4e4f534a, 16); mid.writeUInt32LE(bin.length, 0); mid.writeUInt32LE(0x004e4942, 4);
  const all = Buffer.concat([head, text, mid, bin]); writeFileSync(file, all); return all.length;
}

const known = existsSync(table) ? JSON.parse(readFileSync(table, 'utf8').match(/= (\{[\s\S]*\});/)[1]) : {}, round = (v) => Math.round(v * 1000) / 1000;
for (const pair of process.argv.slice(2)) {
  const [slug, folder, number] = pair.split('='), files = [`${number}.glb`, `middle/${number}.glb`, `far/${number}.glb`].map((f) => `${folder}/${f}`), levels = [];
  if (!ITEMS[slug]) throw new Error(`${slug}: add its boxes to ITEMS first`);
  let shift, bounds, solid;
  mkdirSync(root + slug, { recursive: true });
  for (const [i, file] of files.entries()) {
    const { out, boxes, picture } = gather(file, GROUND[slug], !AWAY.test(slug)), around = (list) => ({ min: [0, 1, 2].map((r) => Math.min(...list.map((b) => b.min[r]))), max: [0, 1, 2].map((r) => Math.max(...list.map((b) => b.max[r]))) });
    if (!i) {
      const all = around(boxes); shift = [-(all.min[0] + all.max[0]) / 2, -all.min[1], -(all.min[2] + all.max[2]) / 2];
      const move = (b) => ({ min: b.min.map((v, r) => round(v + shift[r])), max: b.max.map((v, r) => round(v + shift[r])) }); bounds = move(all);
      solid = ITEMS[slug].flatMap((one) => {
        const name = one.name ?? one, hit = boxes.filter((b) => !b.ink && b.path.some((p) => name.test(p)));
        if (!hit.length) throw new Error(`${slug}: nothing is called ${name}`);
        return one.cell ? cells(out[0], hit, one, shift).map((b) => ({ min: b.min.map((v, r) => round(Math.max(v, bounds.min[r]))), max: b.max.map((v, r) => round(Math.min(v, bounds.max[r]))) })) : [move(around(hit))];
      });
    }
    const small = await sharp(picture).resize(1024 >> i).png({ palette: true, quality: 95 }).toBuffer();
    levels.push({ bytes: write(`${root}${slug}/lod${i}.glb`, out, shift, small), triangles: (out[0].index.length + out[1].index.length) / 3 });
  }
  known[slug] = { levels, ...bounds, solid }; console.log(slug, JSON.stringify(levels), JSON.stringify(bounds));
}
writeFileSync(table, `/** Written by world-sdk/tooling/pack-drawn.mjs: file sizes, triangles, bounds and the boxes people bump into. */\nexport interface DrawnSize { levels: { bytes: number; triangles: number }[]; min: number[]; max: number[]; solid: { min: number[]; max: number[] }[] }\nexport const DRAWN_SIZES: Record<string, DrawnSize> = {\n${Object.entries(known).map(([slug, size]) => ` ${JSON.stringify(slug)}: ${JSON.stringify(size)}`).join(',\n')}\n};\n`);
