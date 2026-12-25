// @ts-nocheck: drawings made of boxes, typed at their border in building.ts.
// Pieces of furniture made of plain boxes, the same part an agent can place in GenVR (genvr.core.part.box).
// Metres, y = base of the box.
let out, T, seed;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const b = (x, y, z, w, h, d, c, m) => { let [px, pz, r] = T; for (let i = 0; i < r; i++) { [x, z] = [z, -x]; [w, d] = [d, w]; } out.push([+(px + x).toFixed(3), +y.toFixed(3), +(pz + z).toFixed(3), +w.toFixed(3), +h.toFixed(3), +d.toFixed(3), c, m]); };
// r quarter turns; r 0 looks to +z
const at = (x, z, r, f) => { const [px, pz, q] = T; let [a, c] = [x, z]; for (let i = 0; i < q; i++) [a, c] = [c, -a]; const o = T; T = [px + a, pz + c, (q + r) % 4]; f(); T = o; };
const FONT = { 0: ['111', '101', '101', '101', '111'], 5: ['111', '100', '111', '001', '111'], 6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'], 9: ['111', '101', '111', '001', '111'], D: ['110', '101', '101', '101', '110'], P: ['110', '101', '110', '100', '100'], R: ['110', '101', '110', '101', '101'], O: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '111', '001', '111'], 4: ['101', '101', '111', '001', '001'] };
// a picture of pixels on a wall that looks to +z; runs of one colour become one box
const pixels = (x, y, z, s, rows, pal, m, depth = .06) => rows.forEach((row, j) => { for (let i = 0; i < row.length;) { let n = 1; while (row[i + n] === row[i]) n++; if (pal[row[i]]) b(x + (i + n / 2 - row.length / 2) * s, y + (rows.length - 1 - j) * s, z, n * s, s, depth, pal[row[i]], m); i += n; } });
const word = (t, x, y, z, s, c, m) => [...t].forEach((ch, i) => pixels(x + (i - (t.length - 1) / 2) * s * 4, y, z, s, FONT[ch], { 1: c }, m));
const SKIN = ['#e8b48c', '#c98d62', '#8a5a3c', '#f0c8a4', '#a87048'];
// There are no fixed figures: every place for a person is a spot for an agent.
let WORK = null; export const workIn = d => { WORK = d; };
export const spot = (use, room, seat, y = -.13) => out.push([T[0], y, T[1], .5, .1, .5, '#8a93a5', undefined, { crew: { use, ...(room ? { room } : {}), ...(seat ? { seat } : {}) }, q: T[2] }]);
function sitter() { return WORK === null ? spot('rest', '', .62) : spot('desk', WORK, .62); }
function stander() { return spot('talk'); }
const person = (i, shirt, pants = '#2c3550') => ({ skin: SKIN[i % 5], hair: ['#3a2418', '#1c1c22', '#c98a3a', '#7a3a20', '#e6d6b0'][(i * 3 + 1) % 5], shirt, pants, style: i % 5 });
function chair(c, leg, m) { b(0, .4, 0, .5, .09, .5, c, m); b(0, .52, -.25, .48, .56, .08, c, m); b(0, .08, 0, .08, .34, .08, leg); b(0, .04, 0, .5, .06, .1, leg); b(0, .04, 0, .1, .06, .5, leg); }
// the person sits at z 0 and looks to +z, the desk is in front
const SCREENS = [['gggggg', 'gwwggg', 'gbbbgg', 'gwwwgg'], ['bbbbbb', 'bwbybb', 'bwbybg', 'bwbybg'], ['kkkkkk', 'kgggkk', 'kkyykk', 'kccckk'], ['ppppyy', 'ppppyy', 'wwpppp', 'wwwppp']], SP = { g: '#3fcf8e', w: '#f4fbff', b: '#3d8bff', y: '#ffd34d', k: '#1a2136', c: '#45d8ff', p: '#ff7eb6' };
function desk(s, i, empty) { chair(s.chair, s.leg, s.chairM); b(0, .72, .72, 1.5, .08, .72, s.desk, s.deskM); if (s.panel) { for (const a of [-.68, .68]) b(a, 0, .72, .08, .72, .64, s.panel, s.deskM); } else for (const a of [-.68, .68]) for (const c of [.44, 1]) b(a, 0, c, .08, .72, .08, s.leg);
  b(.46, .02, .78, .4, .66, .5, s.drawer ?? s.desk, s.deskM); b(.46, .4, .52, .16, .05, .03, s.leg); b(0, .8, .9, .3, .04, .18, s.leg); b(0, .84, .93, .08, .14, .06, s.leg); b(0, .94, .93, .78, .5, .06, s.frame ?? '#23273a'); at(0, .895, 2, () => pixels(0, .98, 0, .105, SCREENS[i % 4], SP, 'neon', .02));
  b(-.02, .8, .58, .46, .03, .16, s.keys ?? '#e8ebf2'); b(.33, .8, .58, .09, .04, .12, s.keys ?? '#e8ebf2'); if (i % 2) { b(-.56, .8, .66, .11, .13, .11, s.accent); } else { b(-.55, .8, .92, .16, .1, .16, '#c8744a'); b(-.55, .9, .92, .2, .16, .2, '#4fae52'); } if (i % 3 === 0) { b(.56, .8, .92, .26, .05, .2, '#e05a5a'); b(.55, .85, .92, .24, .05, .18, '#f0c850'); } if (!empty) sitter(person(i, s.shirts[i % s.shirts.length])); }
function plant(k, pot, m) { b(0, 0, 0, .42, .4, .42, pot, m); b(0, .4, 0, .34, .03, .34, '#5a3a28'); if (k === 0) { b(0, .43, 0, .1, .5, .1, '#7a5232'); b(0, .8, 0, .8, .4, .8, '#3f9e4a'); b(.1, 1.2, .05, .5, .3, .5, '#55b95a'); b(-.3, 1, .3, .3, .3, .3, '#6fce68'); b(.34, .72, -.25, .3, .24, .3, '#358a42'); } else if (k === 1) { b(0, .43, 0, .24, .9, .24, '#4aa85a'); b(.24, .8, 0, .26, .14, .16, '#4aa85a'); b(.32, .9, 0, .12, .3, .16, '#4aa85a'); b(-.22, .62, 0, .22, .14, .16, '#4aa85a'); b(-.28, .7, 0, .12, .3, .16, '#4aa85a'); b(0, 1.33, 0, .14, .1, .14, '#ff7eb6'); } else for (const [x, z, h, c] of [[0, 0, .9, '#3f9e4a'], [.15, .1, .6, '#5bbd5c'], [-.15, .08, .7, '#4aac54'], [.08, -.15, .75, '#37903f'], [-.1, -.13, .5, '#6fce68']]) b(x, .43, z, .12, h, .12, c); }
function sofa(c, c2, m) { b(0, .1, 0, 2.1, .32, .85, c, m); b(0, .42, -.32, 2.1, .46, .22, c, m); for (const a of [-1.05, 1.05]) b(a, .1, 0, .22, .56, .88, c, m); b(-.45, .42, .08, .78, .1, .58, c2, m); b(.45, .42, .08, .78, .1, .58, c2, m); }
function shelf(c, m, w = 1.8, books = 1) { b(0, 0, -.14, w, 2, .05, c, m); for (const a of [-w / 2, w / 2]) b(a, 0, 0, .08, 2, .36, c, m); for (let j = 0; j < 5; j++) b(0, j * .48, 0, w, .06, .34, c, m); if (books) for (let j = 0; j < 4; j++) for (let x = -w / 2 + .12; x < w / 2 - .14;) { const q = .1 + Math.floor(rnd() * 3) * .05; if (rnd() > .18) b(x + q / 2, j * .48 + .06, .02, q - .015, .24 + Math.floor(rnd() * 3) * .05, .24, ['#d9534f', '#3d8bff', '#f0c850', '#4fae52', '#8a63d2', '#f2efe6'][Math.floor(rnd() * 6)]); x += q; } }
function table(c, m, leg, w, d) { b(0, .7, 0, w, .1, d, c, m); b(0, 0, 0, w * .5, .7, d * .3, leg); }
function kitchen(c, top, m, acc) { b(0, 0, 0, 2.4, .85, .62, c); b(0, .85, 0, 2.5, .08, .7, top, m); for (const a of [-.8, 0, .8]) { b(a, .12, .32, .72, .62, .03, '#ffffff'); b(a + .24, .5, .345, .06, .14, .02, '#8a93a5'); } b(-.8, .93, -.05, .4, .48, .36, '#2a2f42'); b(-.8, .98, .14, .2, .2, .06, acc); b(-.8, 1.28, .135, .1, .05, .02, '#ff5a5f', 'neon'); for (const a of [0, .18, .36]) b(a, .93, .05, .1, .13, .1, a ? '#ffffff' : acc); b(.95, .93, 0, .3, .1, .3, '#e8c890'); b(.9, 1.03, 0, .12, .12, .12, '#e0503a'); b(1.02, 1.03, .06, .12, .12, .12, '#f0a030'); }
function cooler() { b(0, 0, 0, .4, 1, .4, '#eef2f8'); b(0, 1, 0, .32, .45, .32, '#7cc8ff', 'glass'); b(0, .62, .21, .2, .14, .04, '#3d8bff'); }
function cat(c, e) { b(0, .02, 0, .24, .24, .5, c); b(0, .18, .3, .28, .24, .24, c); for (const a of [-.09, .09]) { b(a, .42, .3, .08, .08, .08, c); b(a, .3, .425, .04, .05, .02, e); } b(0, .2, -.3, .07, .34, .07, c); }
/**
 * The boxes as items for GenVR's place_items. The tool takes no part under 0.1 m, and an upright part that touches
 * another one is set down again on top of it, even at an exact height. A lean of 0.6 degrees keeps every part where
 * it is put; wide flat parts become strips so the lean stays under a centimetre.
 */
export function items(boxes) {
  const n = v => +v.toFixed(3), res = [];
  for (const [x, y, z, w, h, d, color, material] of boxes) {
    const deep = d > w, long = Math.max(w, d, .1), wide = Math.max(Math.min(w, d), .1), k = h < .3 ? Math.ceil(wide / 1.05) : 1, hh = Math.max(h, .1);
    for (let i = 0; i < k; i++) { const o = (i + .5) * wide / k - wide / 2; res.push({ itemId: 'genvr.core.part.box', x: n(deep ? x + o : x), y: n(y + h - hh), z: n(deep ? z : z + o), stretch: [n(long), n(hh), n(wide / k)], turn: deep ? 270 : 180, lean: .6, params: { color, ...(material ? { material } : {}) } }); }
  }
  return res;
}
export { b, at, pixels, word, person, chair, desk, sitter, stander, plant, sofa, shelf, table, kitchen, cooler, cat, rnd };
export const begin = (x, z, r, s) => { out = []; T = [x, z, r]; seed = s; };
export const finish = () => out.filter(q => q[3] > .015 && q[4] > .015 && q[5] > .015);
export const raise = (f, y) => { const n = out.length; f(); for (let i = n; i < out.length; i++) out[i][1] = +(out[i][1] + y).toFixed(3); };
