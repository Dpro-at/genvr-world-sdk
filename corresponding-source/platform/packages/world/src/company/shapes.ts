// @ts-nocheck: drawings made of boxes, typed at their border in building.ts.
// A company building made from a list of rooms and a shape. The rooms never change when the shape does.
// building(shape, rooms) -> groups { x, z, deg, boxes }, a group is turned as a whole; parts(groups) -> GenVR place_items entries.
import { b, at, plant, pixels, sofa, begin, finish, raise, items, spot } from './boxes.js';
import { room, ROOMS, INSIDE } from './rooms.js';
const NAMES = { development: ['Development', 'code'], marketing: ['Marketing', 'megaphone'], sales: ['Sales', 'chart'], support: ['Customer support', 'headset'], finance: ['Finance', 'coins'], security: ['Security', 'shield'], operations: ['Operations', 'gear'], hr: ['People and hiring', 'people'], research: ['Research', 'flask'], design: ['Design', 'palette'], legal: ['Legal', 'scale'], infrastructure: ['Infrastructure', 'server'], data: ['Data', 'database'], education: ['Education', 'book'], production: ['Creative production', 'film'], wellness: ['Fitness and wellness', 'heart'], canteen: ['Canteen', 'food'], boss: ["Boss's office", 'crown'], meeting: ['Meeting room', 'table'], reception: ['Reception', 'bell'] };
// a flight of stairs: its length and width, and its steps, low enough to walk up; HALL: half of the way between two rows of rooms
const RUN = 6, STEPS = 19, WIDE = 2.4, SLIDE = 1.6, HOLE = [RUN / 2 + .05, 2.3], ON = RUN / 2;
const N = 'neon', G = 'glass', F = 4, RW = INSIDE.wide + .6, RD = INSIDE.deep, AWAY = RD / 2 + .3, HALL = 4.6, rad = d => d * Math.PI / 180;
const turn = (x, z, deg) => { const c = Math.cos(rad(deg)), s = Math.sin(rad(deg)); return [x * c + z * s, -x * s + z * c]; };
const ring = (n, a, off = 0) => { const R = a / Math.cos(Math.PI / n); return Array.from({ length: n }, (_, i) => { const t = rad(off) + (i - .5) * 2 * Math.PI / n; return [R * Math.sin(t), R * Math.cos(t)]; }); };
const box = (x0, z0, x1, z1) => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]];
const edges = p => p.map((q, i) => [q, p[(i + 1) % p.length]]);
const inner = n => (RW - .2) / 2 / Math.tan(Math.PI / n);
const slotsAround = (n, i0 = 0) => Array.from({ length: n }, (_, i) => { const deg = (i + i0) * 360 / n, [x, z] = turn(0, inner(n) + .2 + RD / 2, deg); return { x, z, deg }; });
const rows = (cols, x0 = 0) => [...Array.from({ length: cols }, (_, i) => ({ x: x0 + (i - (cols - 1) / 2) * RW, z: HALL + AWAY, deg: 0 })), ...Array.from({ length: cols }, (_, i) => ({ x: x0 + (i - (cols - 1) / 2) * RW, z: -HALL - AWAY, deg: 180 }))];
const DEEP = HALL + AWAY + RD / 2 + .5;
const round = (n, sides) => { const a = inner(n) + RD + .7, v = inner(n) - 3; return { slots: slotsAround(n), floor: [ring(sides, sides === n ? a : a + .7)], hole: [ring(n, v)], walls: edges(ring(sides, sides === n ? a : a + .7)), ...Object.fromEntries([['stair', n === 5 ? 144 : 180, v - WIDE / 2 - .1], ['slide', 0, v - SLIDE / 2 - .1], ['board', n === 5 ? 72 : n === 6 ? 60 : 90, v + .4]].map(([name, deg, far]) => { const [x, z] = turn(0, far, deg); return [name, { x, z, deg }]; })), rail: [n, v], yard: true }; };
const STAIR_Z = -HOLE[1] + .1 + WIDE / 2, SLIDE_Z = HOLE[1] - .1 - SLIDE / 2;
const block = (cols, x0 = 0) => { const w = cols * RW / 2 + .4; return { slots: rows(cols, x0), floor: [box(x0 - w, -DEEP, x0 + w, DEEP)], hole: [box(x0 - HOLE[0], -HOLE[1], x0 + HOLE[0], HOLE[1])], walls: edges(box(x0 - w, -DEEP, x0 + w, DEEP)), stair: { x: x0, z: STAIR_Z, deg: 0 }, slide: { x: x0, z: SLIDE_Z, deg: 0 }, board: { x: x0 - w + .9, z: 0, deg: 90 } }; };
export const ROOM_LOOKS = ROOMS.length;
export { F as FLOOR_HEIGHT, RW as ROOM_WIDTH, RD as ROOM_DEPTH, turn };
export const SHAPES = {
  round: () => ({ name: 'Round', c: '#f6f8fc', t: '#2f6bff', ...round(8, 24) }),
  rectangle: () => ({ name: 'Rectangle', c: '#c8694a', t: '#6a4228', ...block(3) }),
  hexagon: () => ({ name: 'Hexagon', c: '#ffd98a', t: '#e87a3a', ...round(6, 6) }),
  pentagon: () => ({ name: 'Pentagon', c: '#d8c8a0', t: '#3d8bb8', ...round(5, 5) }),
  twins: () => { const X = RW / 2 + 4.9, p = block(1, -X), q = block(1, X); return { name: 'Two buildings', c: '#26c0b0', t: '#1d2742', slots: [p.slots[0], q.slots[0], p.slots[1], q.slots[1]], floor: [...p.floor, ...q.floor], hole: [...p.hole, ...q.hole], walls: [...p.walls, ...q.walls], stair: [p.stair, q.stair], slide: [p.slide, q.slide], board: [p.board, { x: X + RW / 2 - .5, z: 0, deg: 270 }], bridge: [-X + RW / 2 + .4, X - RW / 2 - .4], open: [[-X + RW / 2 + .4, 0], [X - RW / 2 - .4, 0]] }; },
  corner: () => { const HX = 5, C = HX + RD + 1, x0 = -27, z0 = -21, mx = x0 + C / 2, mz = z0 + C / 2, far = C + RW * 2 + .4, low = C + RW * 2 + .4, m = HX + AWAY; const L = [[0, 0], [0, low], [C, low], [C, C], [far + RW, C], [far + RW, 0]].map(([x, z]) => [x + x0, z + z0]); return { name: 'L shape', c: '#c9a0ff', t: '#5a3fd0', slots: [...[0, 1, 2].map(i => ({ x: x0 + C + RW * (i + .5) + .2, z: z0 + m, deg: 0 })), ...[0, 1].map(j => ({ x: x0 + m, z: z0 + C + RW * (j + .5) + .2, deg: 90 }))], floor: [box(x0, z0, x0 + far + RW, z0 + C), box(x0, z0 + C, x0 + C, z0 + low)], hole: [box(mx - HOLE[0], mz - HOLE[1], mx + HOLE[0], mz + HOLE[1])], walls: edges(L), stair: { x: mx, z: mz + STAIR_Z, deg: 0 }, slide: { x: mx, z: mz + SLIDE_Z, deg: 0 }, board: { x: x0 + 1, z: mz, deg: 90 } }; },
  tower: () => ({ name: 'Tower', c: '#1b2142', t: '#ff4fa0', ...block(1) }),
  mix: () => { const r = round(8, 24), a = inner(8) + RD + 1.4, off = -15, x0 = a + RW + .6 + off, m = ([x, z]) => [x + off, z], w = block(2, x0); return { name: 'Round and long', c: '#ffb3d1', t: '#e87aa8', slots: [...r.slots.filter(s => Math.round(s.deg) !== 90).map(s => ({ ...s, x: s.x + off })), ...w.slots], floor: [r.floor[0].map(m), w.floor[0]], hole: [r.hole[0].map(m)], walls: [...r.walls.map(e => e.map(m)).filter(([p, q]) => !((p[0] + q[0]) / 2 > off + a - 1.6 && Math.abs(p[1] + q[1]) / 2 < 4)), ...w.walls.filter(([p, q]) => !(p[0] === q[0] && p[0] < x0)), [[x0 - RW - .4, -DEEP], [x0 - RW - .4, -3.4]], [[x0 - RW - .4, 3.4], [x0 - RW - .4, DEEP]]], ...Object.fromEntries(['stair', 'slide', 'board'].map(q => [q, { ...r[q], x: r[q].x + off }])), rail: r.rail, railX: off, yard: true }; },
};
// the parts of the line z that lie inside a polygon
const spans = (poly, z) => { const xs = []; for (const [[x1, z1], [x2, z2]] of edges(poly)) if ((z1 <= z) !== (z2 <= z)) xs.push(x1 + (z - z1) / (z2 - z1) * (x2 - x1)); xs.sort((p, q) => p - q); const res = []; for (let i = 0; i + 1 < xs.length; i += 2) res.push([xs[i], xs[i + 1]]); return res; };
// where agents without work meet: a round of people talking, a pass of a ball, benches to sit on
const round4 = (n, r, use, turn0 = 45) => { for (let i = 0; i < n; i++) { const t = rad(turn0 + i * 360 / n); marks.push([r * Math.sin(t), r * Math.cos(t), turn0 + i * 360 / n + 180, use]); } };
let marks = [];
// spots at any angle: groups of their own, as a group is turned as a whole
const meet = (put, groups, X, Z, y, c, list) => { for (const [x, z, kind, n = 4] of list) { marks = [];
  if (kind === 'ball') { round4(n, 1.9, 'play'); put(X + x, Z + z, 0, () => { b(0, y, 0, 5, .03, 5, '#5fb85a'); for (const a of [-2.4, 2.4]) { b(a, y + .03, 0, .08, .03, 4.9, '#ffffff'); b(0, y + .03, a, 4.9, .03, .08, '#ffffff'); } }); groups.push({ x: X + x, z: Z + z, deg: 0, boxes: [[0, y + .05, 0, .32, .32, .32, '#ff7a3a', undefined, { crew: { use: 'ball' }, q: 0 }]] }); }
  else { round4(n, .85, 'talk'); put(X + x, Z + z, 0, () => { b(0, y, 0, 2.5, .03, 1.5, c); b(0, y, 0, 1.5, .035, 2.5, c); }); }
  for (const [mx, mz, deg, use] of marks) groups.push({ x: X + x + mx, z: Z + z + mz, deg, boxes: [[0, y - .13, 0, .4, .1, .4, '#8a93a5', undefined, { crew: { use }, q: 0 }]] }); } };
export function building(key, rooms) {
  const names = {}, s = SHAPES[key](), per = s.slots.length, floors = Math.ceil(rooms.length / per), groups = [], put = (x, z, deg, f, seed = 7) => { begin(0, 0, 0, seed); f(); groups.push({ x, z, deg, boxes: finish() }); };
  const minZ = Math.min(...s.floor.flat().map(p => p[1])), maxZ = Math.max(...s.floor.flat().map(p => p[1])), step = .8;
  for (let k = 0; k < floors; k++) {
    const y = k * F;
    put(0, 0, 0, () => { const nz = Math.ceil((maxZ - minZ) / step); for (const f of s.floor) for (let i = 0; i < nz; i++) { const z = minZ + (i + .5) * (maxZ - minZ) / nz; for (let [p, q] of spans(f, z)) { const cut = k ? s.hole.flatMap(h => spans(h, z)).filter(([u, v]) => u > p && v < q) : []; for (const [u, v] of cut) { b((p + u) / 2, y, z, u - p, .2, (maxZ - minZ) / nz, '#cfd6e2'); p = v; } b((p + q) / 2, y, z, q - p, .2, (maxZ - minZ) / nz, '#cfd6e2'); } } });
    s.slots.forEach((o, i) => { const n = rooms[k * per + i];
      if (n) { const [mx, mz] = turn(INSIDE.wide / 2 - INSIDE.door / 2, .65 - RD / 2, o.deg), d = ROOMS[n - 1].dep; groups.push({ room: k * per + i, x: o.x + mx, z: o.z + mz, deg: o.deg, boxes: [[0, y + .28, 0, .9, .1, .8, s.t, undefined, { travel: { use: 'place', name: NAMES[d][0] + ((names[d] = (names[d] ?? 0) + 1) > 1 ? ' ' + names[d] : ''), icon: NAMES[d][1], note: `Floor ${k + 1}` } }]] }); groups.push({ room: k * per + i, x: o.x, z: o.z, deg: o.deg, boxes: room(n - 1, 0, 0, 0, true).map(q => [q[0], +(q[1] + y + .2).toFixed(3), ...q.slice(2)]) }); return; }
      put(o.x, o.z, o.deg, () => raise(() => { b(0, 0, 0, RW - 1.2, .06, RD - .8, '#e4e9f2'); b(0, .06, 0, 3, .06, .9, s.t); b(0, .06, 0, .9, .07, 3, s.t); at(-5.2, 4.2, 0, () => plant(0, s.t)); at(5.2, 4.2, 0, () => plant(1, s.t)); }, y + .2)); });
    s.walls.forEach(([p, q]) => { const len = Math.hypot(q[0] - p[0], q[1] - p[1]), deg = Math.atan2(-(q[1] - p[1]), q[0] - p[0]) * 180 / Math.PI, mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
      let gap = null; if (k) for (const [ox, oz] of s.open ?? []) if (Math.hypot(ox - mx, oz - mz) < .5) gap = 0; if (!k) { const o = s.slots[0], [dx, dz] = turn(.4, RD / 2 + .5, o.deg), [ux, uz] = [(q[0] - p[0]) / len, (q[1] - p[1]) / len], rx = o.x + dx - mx, rz = o.z + dz - mz, t = rx * ux + rz * uz; if (Math.abs(rx * uz - rz * ux) < 1.4 && Math.abs(t) < len / 2) gap = t; }
      put(mx, mz, deg, () => { const top = k === floors - 1; const run = (a0, a1) => { const w = a1 - a0, c = (a0 + a1) / 2; if (w < .05) return; b(c, y - (k ? .2 : 0), 0, w, k ? .75 : .55, .3, s.c); b(c, y + .55, 0, w, F - .75, .1, '#a8dcff', G); const m = Math.max(1, Math.round(w / 3.4)); for (let i = 0; i <= m; i++) b(a0 + i * w / m, y + .55, 0, .2, F - .75, .24, s.c); };
        if (gap === null) run(-len / 2, len / 2); else { run(-len / 2, gap - 1.4); run(gap + 1.4, len / 2); b(gap, y + 2.7, 0, 2.8, F - 2.9, .3, s.c); if (!k) b(gap, 2.8, 0, 3.4, .2, 2.4, s.t); }
        b(0, y + F - .22, 0, len + .1, top ? .5 : .1, .36, s.t); });
      if (gap !== null && !k) { const o = s.slots[0], [ex, ez] = turn(.4, RD / 2 + 2, o.deg); put(o.x + ex, o.z + ez, o.deg, () => { b(0, -.06, 0, 3.4, .16, 3, s.t); for (const a of [-2.1, 2.1]) at(a, 1, 0, () => plant(0, s.t)); }); } });
    const flights = [s.stair].flat();
    if (k < floors - 1) flights.forEach(o => put(o.x, o.z, o.deg, () => { const n = STEPS, run = RUN; for (let i = 0; i < n; i++) { b(-run / 2 + (i + .5) * run / n, y + .2 + (i + 1) * F / n - .22, 0, run / n + .04, .22, WIDE, i % 2 ? s.t : s.c); } }));
    if (k) flights.forEach(o => { if (!s.rail) put(o.x, o.z - STAIR_Z, o.deg, () => { for (const a of [-HOLE[1] - .07, HOLE[1] + .07]) { b(0, y + 1.05, a, 4.2, .08, .1, s.t); for (const x of [-2, 0, 2]) b(x, y + .2, a, .08, .9, .08, s.t); } if (k === floors - 1) b(-HOLE[0] - .05, y + 1.05, STAIR_Z, .1, .08, WIDE + .2, s.t); }); });
    if (k && s.rail) { const [n, v] = s.rail; for (let i = 0; i < n; i++) { const deg = i * 360 / n, [x, z] = turn(0, v + .06, deg), len = 2 * v * Math.tan(Math.PI / n), gates = [];
      // people get on and off a flight on small landings over the yard: the rail opens there
      if (s.stair.deg === deg) gates.push([ON, ON + 1.5], ...(k < floors - 1 ? [[-ON - 1.5, -ON]] : []));
      if (s.slide.deg === deg) gates.push([-ON - .9, .3 - ON], ...(k < floors - 1 ? [[ON, ON + 1.5]] : []));
      put(x + (s.railX ?? 0), z, deg, () => { b(0, y - .12, .12, len + .2, .34, .5, s.c);
        let from = -len / 2; for (const [g0, g1] of [...gates.sort((p, q) => p[0] - q[0]), [len / 2, len / 2]]) { const w = g0 - from; if (w > .3) { const c = from + w / 2; b(c, y + 1.05, 0, w, .08, .1, s.t); b(c, y + .25, 0, w, .8, .05, '#cfe9ff', G); for (const a of [from + .06, g0 - .06]) b(a, y + .2, 0, .08, .9, .08, s.t); } from = g1; }
        for (const [g0, g1] of gates) if (g1 - g0 > 1.3) { const c = (g0 + g1) / 2, out = Math.sign(c) * (ON + 1.46), deep = (s.stair.deg === deg ? WIDE : SLIDE) + .1; b(c, y, -.11 - deep / 2, g1 - g0, .2, deep, s.c); b(c, y + 1.05, -.07 - deep, g1 - g0, .08, .1, s.t); b(out, y + 1.05, -.11 - deep / 2, .1, .08, deep, s.t); for (const q of [-.07 - deep, -.2]) b(out, y + .2, q, .08, .9, .08, s.t); } }); } }
    // a slide from every upper floor to the one below, and a board on every floor: both take people to any room
    if (k) [s.slide].flat().forEach(o => { const run = RUN, wide = SLIDE - .1, side = SLIDE / 2, long = Math.hypot(run, F), lean = +(Math.atan2(F, run) * 180 / Math.PI).toFixed(2), mid = y + .2 - F / 2; groups.push({ x: o.x, z: o.z, deg: o.deg + 90, boxes: [
      [0, mid - .1, 0, wide, .12, long, '#ffcf3f', N, { lean }], [-side, mid - .1, 0, .12, .42, long, '#ff5a8a', N, { lean }], [side, mid - .1, 0, .12, .42, long, '#ff5a8a', N, { lean }],
      [0, y + .02, -run / 2 - .3, SLIDE + .1, .2, .8, '#ff5a8a', undefined, { travel: { use: 'slide', icon: 'pin', path: [[0, .25, 0], [0, .3, .4], [0, .3 - F, .4 + run], [0, .25 - F, .9 + run]] } }] ] });
      put(o.x, o.z, o.deg + 90, () => { for (const a of [-side, side]) b(a, y + .2, -run / 2 - .1, .12, 2.2, .12, '#ff5a8a'); b(0, y + 2.3, -run / 2 - .1, SLIDE + .3, .5, .14, '#ff5a8a'); pixels(0, y + 2.36, -run / 2 - .18, .1, ['00100', '01110', '11111'].reverse(), { 1: '#ffffff' }, N, .04); }); });
    [s.board].flat().forEach(o => { groups.push({ x: o.x, z: o.z, deg: o.deg, boxes: [[0, y + 1, 0, 2.5, 1.7, .12, '#1d2742', undefined, { travel: { use: 'board', icon: 'pin' } }]] });
      put(o.x, o.z, o.deg, () => { b(0, y + 2.7, 0, 2.7, .12, .2, s.t); for (const a of [-1.1, 1.1]) b(a, y + .2, -.02, .14, .8, .14, s.t); const c = ['#45d8ff', '#ff9a3c', '#3fcf8e', '#ff7eb6', '#ffd34d', '#8a5cf0', '#ff5a5f']; for (let i = 0; i < rooms.length && i < 20; i++) b(-.94 + (i % 5) * .47, y + 2.24 - Math.floor(i / 5) * .38, .08, .36, .28, .05, c[(i * 3) % 7], N); }); });
    if (s.bridge && k) put(0, 0, 0, () => { const [p, q] = s.bridge, w = q - p + .6; b(0, y, 0, w, .2, 3.4, s.t); for (const a of [-1.6, 1.6]) { b(0, y + .2, a, w, 1.1, .08, '#a8dcff', G); b(0, y + 1.3, a, w, .1, .14, s.t); } });
  }
  {
    if (s.yard) { const v = s.rail[1], X = s.railX ?? 0, far = v * .52; put(X, 0, 0, () => { b(0, .2, 0, 1.6, .3, 1.6, '#7fc45c'); b(0, .5, 0, .4, 2.6, .4, '#7a5232'); b(0, 3, 0, 2.2, 1.1, 2.2, '#3f9e4a'); b(0, 4.1, 0, 1.4, .8, 1.4, '#55b95a'); });
      meet(put, groups, X, 0, .2, s.t, [[v < 7 ? 2.6 : far, 0, 'ball', v < 7 ? 2 : 4], [-far, 0, 'talk'], ...(v > 7 ? [[-far * .45, far * .72, 'talk', 3]] : []), ...(v > 10 ? [[-far * .3, -far * .72, 'talk', 3], [far * .2, far * .85, 'talk', 3]] : [])]);
      if (v > 7) for (const [x, z, d] of [[0, 1.25, 0], [-1.25, 0, 270], [0, -1.25, 180]]) { put(X + x, z, d, () => raise(() => { sofa(s.c, s.t); }, .2)); for (const a of [-.45, .45]) { const [sx, sz] = turn(a, .08, d); groups.push({ x: X + x + sx, z: z + sz, deg: d, boxes: [[0, .13, 0, .4, .1, .4, '#8a93a5', undefined, { crew: { use: 'rest', seat: .6 }, q: 0 }]] }); } } }
    // no yard inside: the place to meet is in front of the entrance
    else { const o = s.slots[0], [ex, ez] = turn(.4, RD / 2 + 8, o.deg); put(o.x + ex, o.z + ez, o.deg, () => b(0, -.06, 0, 13, .12, 8, '#d8d2c4')); meet(put, groups, o.x + ex, o.z + ez, .06, s.t, [[3.6, 0, 'ball'], [-2.4, -1.6, 'talk'], [-4.6, 1.8, 'talk', 3]]); }
  }
  return { ...s, per, floors, groups };
}
// `travel` entries carry what set_travel needs and come last, so their ids can be read from the end of the list
const exact = ([x, y, z, w, h, d, color, material, { lean = .6, travel, crew, q = 0 }]) => ({ itemId: 'genvr.core.part.box', x, y, z, stretch: [w, h, d].map(v => +Math.max(.1, v).toFixed(3)), turn: q * 90, lean, params: { color, ...(material ? { material } : {}) }, ...(travel ? { travel } : {}), ...(crew ? { crew } : {}) });
export const parts = (groups, X = 0, Z = 0, look = 0) => groups.flatMap(g => [...items(g.boxes.filter(q => !q[8])), ...g.boxes.filter(q => q[8]).map(exact)].map(o => { const [x, z] = turn(o.x, o.z, g.deg), [px, pz] = turn(x + g.x, z + g.z, look); return { ...o, room: g.room, x: +(px + X).toFixed(3), z: +(pz + Z).toFixed(3), turn: +(((o.turn + g.deg + look) % 360 + 360) % 360).toFixed(2) }; })).sort((p, q) => !!(p.travel || p.crew) - !!(q.travel || q.crew));
const lum = c => [1, 3, 5].reduce((a, q, i) => a + parseInt(c.slice(q, q + 2), 16) * [.3, .59, .11][i], 0), bright = r => lum(r.world.f[0]) + lum(r.world.wall) * 1.2;
/** Rooms for a real company: enough rooms of six desks for every department, and the shared rooms. */
export function roomsFor(counts) {
  const of = (d, i) => { const own = ROOMS.filter(r => r.dep === d), all = (own.length ? own : ROOMS.filter(r => r.dep === 'operations')).sort((p, q) => bright(q) - bright(p)); return all[i % all.length].n; }, people = Object.values(counts).reduce((a, n) => a + n, 0), res = [61, 8];
  for (const [d, n] of Object.entries(counts)) for (let i = 0; i < Math.ceil(n / 6); i++) res.push(of(d, i));
  res.splice(6, 0, 46); res.push(99); if (people > 60) res.push(8); return res;
}
