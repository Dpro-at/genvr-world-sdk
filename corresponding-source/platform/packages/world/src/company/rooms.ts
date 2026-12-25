// @ts-nocheck: drawings made of boxes, typed at their border in building.ts.
// One hundred offices: twenty-five worlds, four rooms in each, every room for one of Girru's sixteen departments
// (six rooms per department, plus four shared rooms).
import { b, at, pixels, word, person, chair, desk, sitter, stander, sofa, workplace, bookcase, plant, spot, table, kitchen, cooler, begin, finish, raise, items, workIn } from './boxes.js';
import { DEPARTMENTS } from './departments.js';
import { WORLDS } from './worlds.js';
const N = 'neon', D = 8.4;
const ids = Object.keys(DEPARTMENTS);
const SHARED = { boss: ['1010101', '1111111', '1111111', '0111110', '0111110'], meeting: ['0100010', '1110111', '0000000', '1111111', '0100010'], reception: ['0001000', '0011100', '0111110', '0111110', '1111111', '0001000'], canteen: ['1111100', '1111111', '1111101', '1111111', '0111000'] };
const SHARED_AT = { 7: 'canteen', 45: 'boss', 60: 'reception', 98: 'meeting' };
// the list of rooms; a step of 5 keeps the four rooms of a world in four different departments
const GROUPS = ['Cool', 'Cute', 'Scary', 'Nature', 'World'];
export const ROOMS = [];
{
  // always the least used department that the world does not have yet; ties go in the order of the list, moved on per world
  const used = Object.fromEntries(ids.map(d => [d, 0]));
  for (let w = 0; w < 25; w++) { const mine = new Set(); for (let j = 0; j < 4; j++) { const i = w * 4 + j; let dep = SHARED_AT[i]; if (!dep) { dep = ids.map((d, q) => [d, used[d] * 100 + (q * 5 + w * 3 + j) % 16]).filter(([d]) => !mine.has(d)).sort((p, q) => p[1] - q[1])[0][0]; used[dep]++; } mine.add(dep); ROOMS.push({ n: i + 1, world: recolour(WORLDS[w], j), w, dep, layout: (i + w) % 4, wide: [10, 11, 10.6, 9.6][(i + w * 2) % 4], swap: (i >> 1) % 2 }); } }
  // after the hundred: three more rooms for every department and shared room in each of the five kinds of world
  const all = [...ids, 'boss', 'meeting', 'reception', 'canteen'];
  for (const group of GROUPS) { const own = WORLDS.map((k, w) => ({ k, w })).filter(o => o.k.group === group); all.forEach((dep, d) => { for (let v = 0; v < 3; v++) { const { k, w } = own[(d + v * 2) % own.length], i = ROOMS.length; ROOMS.push({ n: i + 1, world: recolour(k, (d + v) % 4), w, dep, layout: (d + v) % 4, wide: 10, swap: (d + v) % 2 }); } }); }
}
// the four rooms of a world share its things, not its colours
function shift(hex, dh, ds, dl) { const [r, g, bl] = [1, 3, 5].map(q => parseInt(hex.slice(q, q + 2), 16) / 255), mx = Math.max(r, g, bl), mn = Math.min(r, g, bl), d = mx - mn; let h = 0, l = (mx + mn) / 2, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0; if (d) h = 60 * (mx === r ? ((g - bl) / d + 6) % 6 : mx === g ? (bl - r) / d + 2 : (r - g) / d + 4); h = (h + dh + 360) % 360; s = Math.min(1, Math.max(0, s + ds)); l = Math.min(.97, Math.max(.06, l + dl)); const f = n => { const q = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(q - 3, 9 - q, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); }
function recolour(k, j) { if (!j) return k; const [dh, ds, dl, fh, fl] = [, [38, .06, .02, 0, -.05], [-42, .05, -.03, 24, .03], [150, -.04, .03, -30, -.02]][j]; const f = [...k.f]; f[0] = shift(f[0], fh, .04, fl); f[1] = shift(f[1], fh, .04, fl); const flip = j % 2; return { ...k, f, wall: shift(k.wall, dh, ds + .1, dl), trim: j === 2 ? k.acc2 : k.trim, acc: flip ? k.acc2 : k.acc, acc2: flip ? k.acc : k.acc2, chair: j === 3 ? k.acc : k.chair, sh: [...k.sh.slice(j % k.sh.length), ...k.sh.slice(0, j % k.sh.length)] }; }
function shell(k, W, r) {
  const e = k.edge, H = k.h, [c0, c1, m, kind] = k.f, door = .4;
  b(0, -.02, 0, W + .4, .1, D + .4, e); b(0, .06, 0, W, .06, D, c0, m);
  if (kind === 'planks') for (let i = 0; i < D / .6; i += 2) b(0, .08, -D / 2 + .3 + i * .6, W - .04, .06, .58, c1, m);
  if (kind === 'tiles') { const t = 1.2, nx = Math.floor(W / t), nz = Math.floor(D / t); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if ((i + j) % 2) b((i + .5 - nx / 2) * t, .08, (j + .5 - nz / 2) * t, t, .06, t, c1, m); }
  if (k.studs) for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) if ((i + j) % 2) b(-W / 2 + .8 + i * 1.05, .1, -D / 2 + .8 + j * 1.1, .4, .1, .4, c1);
  const side = (len, put) => { const holes = k.win === '' ? [] : r.layout % 2 ? [[-.36, -.14], [.14, .36]] : [[-.3, .02]]; const sill = .95, topY = 2.15; put(0, 0, len, sill, k.wall); put(0, topY, len, H - topY, k.wall); let x = -.5; for (const [f, t] of [...holes, [.5, .5]]) { if (f > x) put((x + f) / 2 * len, sill, (f - x) * len, topY - sill, k.wall); if (t > f) { put((f + t) / 2 * len, sill, (t - f) * len, topY - sill, k.win, k.group === 'Scary' || k.trimM ? N : 'glass', .06); put((f + t) / 2 * len, sill, .09, topY - sill, k.trim, k.trimM, .14); put((f + t) / 2 * len, sill + .55, (t - f) * len, .09, k.trim, k.trimM, .14); } x = t; } put(0, H, len, .12, k.trim, k.trimM, .3); put(0, .12, len, .1, k.trim, k.trimM, .26); };
  side(W + .4, (a, y, w, h, c, mt, dep = .2) => b(a, y, -D / 2 - .1, w, h, dep, c, mt)); side(D, (a, y, w, h, c, mt, dep = .2) => b(-W / 2 - .1, y, a, dep, h, w, c, mt));
  const L = W / 2 + door - .9, R = W / 2 - door - .9; b(-W / 2 + L / 2, .1, D / 2 + .1, L, .4, .2, e); b(W / 2 - R / 2, .1, D / 2 + .1, R, .4, .2, e); b(W / 2 + .1, .1, 0, .2, .4, D, e);
  for (const s of [-1, 1]) { b(door + s * .95, .1, D / 2 + .1, .26, 1.1, .26, k.trim, k.trimM); }
  b(door, .02, D / 2 + .7, 1.7, .06, 1, k.trim === '#ffffff' ? k.edge : k.wall);
  k.top(W, -D / 2 - .1);
  const t = String(r.n), sx = W / 2 - 1.2, sz = D / 2 + .7; b(sx, 0, sz, .12, .8, .12, '#5b6479'); b(sx, .7, sz, .5 + t.length * .48, 1, .12, '#1d2742'); word(t, sx, .85, sz + .08, .14, '#ffd34d', N);
}
// a room of a building is a place to work in: no floor or wall is darker than this
const DARKEST = .42, light = hex => { const [r, g, bl] = [1, 3, 5].map(q => parseInt(hex.slice(q, q + 2), 16) / 255), l = (Math.max(r, g, bl) + Math.min(r, g, bl)) / 2; return l < DARKEST ? shift(hex, 0, -.08, DARKEST - l * .85) : hex; };
const lit = k => ({ ...k, f: [light(k.f[0]), light(k.f[1]), ...k.f.slice(2)], wall: light(k.wall) });
/** The place of a department in a building: 18 by 14 m, open on every side, with a gate at the hall. */
export const INSIDE = { wide: 18, deep: 14, door: 4, doorHigh: 2.9, beside: 2.4 };
const pale = (hex, t = .22) => '#' + [1, 3, 5].map(q => Math.round(parseInt(hex.slice(q, q + 2), 16) * (1 - t) + 255 * t).toString(16).padStart(2, '0')).join('');
// its own floor and gate tell where a department begins: there are no walls, a low green edge at most
function open(k) {
  const { wide: W, deep: L, door, doorHigh } = INSIDE, [c, d, m, kind] = k.f, c0 = pale(c), c1 = pale(d);
  b(0, 0, 0, W, .12, L, c0, m);
  if (kind === 'planks') for (let i = 0; i < L; i += 2) b(0, .08, -L / 2 + .5 + i, W, .06, 1, c1, m);
  if (kind === 'tiles') for (const x of [-7, -3, 1, 5]) b(x, .08, 0, 2, .06, L, c1, m);
  for (const s of [-1, 1]) b(s * (door / 2 + .15), 0, -L / 2 + .15, .3, doorHigh, .3, k.trim, k.trimM);
  b(0, doorHigh, -L / 2 + .15, door + .6, .3, .34, k.trim, k.trimM);
  for (const z of [-3.4, 3.4]) { b(-W / 2 + .35, .1, z, .5, .45, 3.4, pale(k.wall)); b(-W / 2 + .35, .55, z, .4, .4, 3.2, '#4fae52'); }
}
const lounge = (k, x, z) => { b(x, .02, z, 5, .03, 4.6, k.acc2); b(x, 0, z, 1.5, .4, .8, k.desk, k.deskM); b(x, .4, z, .3, .16, .3, k.acc); for (const [q, t] of [[-1.7, 0], [1.7, 2]]) at(x, z + q, t, () => { sofa(k.acc, k.chair ?? k.acc2); at(q < 0 ? -.45 : .45, .08, 0, () => spot('rest', '', .6, -.22)); }); };
/** A room of a building. The desks stand on one side of the way from the door to the glass front, a place to sit on the other. */
export function indoor(i) {
  const r = ROOMS[i], k = lit(r.world), { wide: W, deep: L } = INSIDE, M = r.swap ? -1 : 1, s = { ...k, accent: k.acc, drawer: k.desk, shirts: k.sh, frame: '#1a1f33', wide: 1.9 }, dep = DEPARTMENTS[r.dep], icon = dep?.icon ?? SHARED[r.dep];
  begin(0, 0, 0, 100 + i * 7); open(k);
  const dark = k.group === 'Scary' || k.trimM, green = (x, z, q) => at(x, z, 0, () => plant(q, k.trim, k.trimM));
  const seat = (x, z, t, q) => at(x, z, t, () => { workplace(s, q + i); workIn(r.dep); sitter(); workIn(null); });
  const sign = (c, z) => { const iw = icon[0].length * c, ih = icon.length * c; b(0, 3.05, z, iw + .36, ih + .3, .1, dark ? '#0f1226' : '#ffffff'); pixels(0, 3.2, z + .07, c, icon, { 1: k.acc }, dark ? N : undefined, .08); };
  raise(() => {
    sign(.13, -L / 2 + .22); at(0, -L / 2 + .08, 2, () => sign(.13, 0));
    green(2.9, -L / 2 + .7, 1);
    if (r.dep === 'meeting') {
      b(0, .02, .4, 11, .03, 6, k.acc2); at(0, .4, 0, () => { table(k.desk, k.deskM, k.leg, 9, 1.9); for (let q = 0; q < 5; q++) { const a = (q - 2) * 1.75; for (const t of [0, 2]) at(a, t ? 1.55 : -1.55, t, () => { chair(k.chair, k.leg); if ((q + t) % 3) sitter(); }); b(a, .8, -.45, .4, .03, .28, '#ffffff'); } });
      at(6.8, -4.6, 0, k.big); at(-6.8, -4.8, 0, k.small); at(W / 2 - .7, 1, 3, () => sofa(k.acc, k.acc2)); at(-W / 2 + .7, 1, 1, () => sofa(k.acc, k.acc2)); green(8, 6, 0); green(-8, 6, 0);
    } else if (r.dep === 'boss') {
      b(0, .02, 2, 7, .03, 7, k.acc2); at(0, 4, 2, () => { workplace({ ...s, wide: 3 }, 1); workIn(''); sitter(); workIn(null); }); for (const a of [-.8, .8]) at(a, 1, 0, () => chair(k.chair, k.leg));
      lounge(k, -6, 0); at(6.6, -4.4, 0, k.big); at(6.8, 4.6, 0, k.small); at(W / 2 - .3, 0, 3, () => bookcase(k.desk, k.deskM)); green(-8, 6, 0); green(4.4, 6.2, 0);
    } else if (r.dep === 'reception') {
      // the way in from outside runs through the middle
      at(-5.4, -2.4, 0, () => { b(0, 0, .6, 5.2, 1.05, .7, k.desk, k.deskM); b(0, 1.05, .6, 5.4, .1, .86, k.acc); for (const a of [-1, 1]) at(a, -.3, 0, () => { b(0, 1.15, .9, .5, .36, .06, '#23273a'); stander(); }); }); at(-4, 1.4, 2, stander);
      lounge(k, 5.8, 2.4); at(6.8, -4.6, 0, k.big); at(-8, 5.6, 0, k.small); green(2.4, 6.3, 0); green(-2.4, 6.3, 0); at(-W / 2 + .7, 2.4, 1, () => sofa(k.acc, k.acc2));
    } else if (r.dep === 'canteen') {
      at(-7.2, -L / 2 + .5, 0, () => kitchen(k.desk, k.acc, undefined, k.acc2)); at(-4.6, -L / 2 + .5, 0, () => kitchen(k.desk, k.acc, undefined, k.acc2)); at(3.9, -L / 2 + .4, 0, cooler); at(7, -4.8, 0, k.big); at(-8, 6, 0, k.small);
      for (const [q, [x, z]] of [[-6.6, -1.6], [-3.6, .8], [-6.6, 3.4], [3.8, -.8], [6.6, 1.2], [3.8, 3.6]].entries()) at(x, z, 0, () => { b(0, .7, 0, 1.2, .1, 1.2, k.acc); b(0, 0, 0, .16, .7, .16, k.leg); b(0, .8, .1, .3, .06, .3, '#ffffff'); b(0, .86, .1, .2, .1, .2, '#f0a030'); for (const t of [1, 3]) at(t === 1 ? -1.05 : 1.05, 0, t, () => { chair(k.chair, k.leg); if ((q + t) % 4 !== 3) sitter(); }); });
      green(2.2, 6.3, 0); green(-2.2, 6.3, 0);
    } else {
      b(-5.4 * M, .02, 0, 6.6, .03, 12.4, pale(k.wall, .45));
      if (r.layout % 2) [[-7.1, -3.1], [-3.7, -3.1], [-5.4, 3.1]].forEach(([x, z], q) => { seat(x * M, z - 1.1, 0, q); seat(x * M, z + 1.1, 2, q + 3); });
      else for (let q = 0; q < 6; q++) seat((q % 2 ? -3.7 : -7.1) * M, -4.4 + (q >> 1) * 3.9, 0, q);
      at(4.2 * M, -4.6, 0, () => dep.set(k)); at(7.4 * M, -4.6, 0, k.big); lounge(k, 5.6 * M, 2.4);
      at(-8.1 * M, 6.1, 0, k.small); at((W / 2 - .25) * M, 5.6, M > 0 ? 3 : 1, () => bookcase(k.desk, k.deskM)); green(2.4 * M, 6.3, 0); green(-2.2 * M, 6.3, 1);
    }
  }, .15);
  return finish();
}
// a room that stands alone
export function room(i, x = 0, z = 0, turn = 0) {
  const r = ROOMS[i], k = r.world, W = r.wide, s = { ...k, accent: k.acc, drawer: k.desk, shirts: k.sh, frame: '#1a1f33' };
  begin(x, z, turn, 100 + i * 7); shell(k, W, r);
  const who = q => ({ ...person(q + i, k.sh[(q + i) % k.sh.length], k.pants), ...(k.skin ? { skin: k.skin } : {}) });
  const seat = (px, pz, t, q) => at(px, pz, t, () => { desk(s, q + i, true); workIn(r.dep); sitter(who(q)); workIn(null); });
  const walk = (px, pz, t, q, wave) => at(px, pz, t, () => { stander(who(q), wave); });
  raise(() => {
    const dep = DEPARTMENTS[r.dep], icon = dep?.icon ?? SHARED[r.dep], R1 = [W / 2 - 1.6, -1.6], R2 = [W / 2 - 1.6, 2.2], back = -D / 2 + .5;
    // the department's sign, on a board on the back wall
    const sx = W / 2 - 2, c = .13, iw = icon[0].length * c, ih = icon.length * c;
    b(sx - 1.9, 1.05, -D / 2 + .05, iw + .34, ih + .34, .08, k.group === 'Scary' || k.trimM ? '#0f1226' : '#ffffff'); pixels(sx - 1.9, 1.22, -D / 2 + .11, c, icon, { 1: k.acc }, k.group === 'Scary' || k.trimM ? N : undefined, .08);
    const own = () => dep ? dep.set(k) : null;
    if (r.dep === 'meeting') { table(k.desk, k.deskM, k.leg, 5, 1.5); for (const a of [-1.8, -.6, .6, 1.8]) { at(a, -1.25, 0, () => { chair(k.chair, k.leg); if (a !== .6) { sitter(who(a + 2 | 0)); } }); at(a, 1.25, 2, () => { chair(k.chair, k.leg); if (a !== -1.8) { sitter(who(a + 5 | 0)); } }); b(a, .8, -.35, .4, .03, .28, '#ffffff'); } at(R1[0], R1[1] - .4, 0, k.small); at(R2[0] + .2, R2[1], 0, k.big); }
    else if (r.dep === 'boss') { at(-1.4, -1.6, 0, () => { b(0, 0, .5, 3.4, .05, 3.6, k.acc2); desk(s, 1, true); b(-1.1, 0, .72, .7, .8, .72, k.desk, k.deskM); b(1.1, 0, .72, .7, .8, .72, k.desk, k.deskM); workIn(''); sitter(who(0)); workIn(null); }); for (const a of [-2.1, -.7]) at(a, 1.2, 2, () => chair(k.chair, k.leg)); at(...R1, 0, k.big); at(...R2, 3, () => sofa(k.acc, k.acc2)); at(-W / 2 + .9, 2.6, 0, k.small); }
    else if (r.dep === 'reception') { at(-1.95, -1.2, 0, () => { b(0, 0, .6, 3.6, 1.05, .6, k.desk, k.deskM); b(0, 1.05, .6, 3.8, .1, .76, k.acc); b(-1.5, 0, 0, .6, 1.05, .8, k.desk, k.deskM); b(.8, 1.15, .6, .5, .36, .06, '#23273a'); }); walk(-2.55, -1.3, 0, 1, 1); walk(-1.15, -1.3, 0, 2); walk(-.8, 1.3, 2, 3); at(-W / 2 + .8, 2.2, 1, () => sofa(k.acc, k.acc2)); at(...R1, 0, k.big); at(...R2, 3, () => sofa(k.acc2, k.acc)); at(-W / 2 + .9, -3, 0, k.small); }
    else if (r.dep === 'canteen') { at(-2.4, back + .1, 0, () => kitchen(k.desk, k.acc, undefined, k.acc2)); at(.1, back, 0, cooler); for (const [px, pz, q] of [[-3, -.4, 0], [-.6, 1.2, 2], [-3.2, 2.5, 4]]) at(px, pz, 0, () => { b(0, .7, 0, 1, .1, 1, k.acc); b(0, 0, 0, .16, .7, .16, k.leg); b(0, .8, .1, .3, .06, .3, '#ffffff'); b(0, .86, .1, .2, .1, .2, '#f0a030'); for (const t of [1, 3]) at(t === 1 ? -.95 : .95, 0, t, () => { chair(k.chair, k.leg); if ((q + t) % 4 !== 3 || q === 2) { sitter(who(q + t)); } }); }); at(...R1, 0, k.big); at(...R2, 0, k.small); }
    else {
      const [A, Z] = r.swap ? [R1, R2] : [R2, R1]; at(...A, 0, own); at(...Z, 0, k.big);
      const o = -(W / 2 - 5);
      // a real team: six desks in every room of a department
      [-3.3, -1.2, .9].forEach((px, q) => { seat(px + o, -1.9, 0, q); seat(px + o, .65, 2, q + 3); }); at(-3.4 + o, 2.9, 0, k.small);
    }
  }, .15);
  return finish();
}
export { items };
