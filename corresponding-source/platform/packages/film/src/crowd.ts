import type { CastGroup, SceneCue } from './model.js';

/**
 * Where the people and animals of a film are at a moment. Everything follows from the group's seed and the time since
 * the take began, never from the frame rate, so a shot filmed again shows the same people in the same places.
 */
export interface Point { x: number; z: number }
export interface CrowdPose extends Point { /** Metres above the ground. */ lift: number; yaw: number; clip: string }
/** What stands in the way: true where nobody can walk. */
export type Blocked = (x: number, z: number) => boolean;

const WALK = 1.25, RUN = 4, FLY = 4.5, LOOP = 7;
const random = (seed: number) => { let s = (seed * 2654435761) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const facing = (from: Point, to: Point) => Math.atan2(to.x - from.x, to.z - from.z);
const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const free = (a: Point, b: Point, blocked: Blocked) => { const n = Math.max(1, Math.ceil(apart(a, b) / 0.6)); for (let i = 0; i <= n; i++) if (blocked(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false; return true; };

interface Leg { from: Point; to: Point; start: number; go: number; stay: number; idle: string }
interface Member { home: Point; look: string; yaw: number; offset: number; legs: Leg[]; period: number; turn: number }
export interface Crowd { group: CastGroup; members: Member[] }

const RESTING = { people: ['Idle', 'Look', 'Think', 'Idle'], animals: ['Idle', 'Look', 'Peek', 'Idle'] } as const;
const TALKING = ['Talk', 'Listen', 'Nod', 'Laugh', 'Talk', 'Think'], WATCHING = ['Idle', 'Look', 'Idle', 'Curious'];

/** Everyone's place, look and way, worked out once for a group that stands somewhere. */
export function makeCrowd(group: CastGroup, blocked: Blocked = () => false): Crowd {
  const next = random(group.seed + 1), at = group.at ?? { x: 0, z: 0 }, members: Member[] = [];
  const spot = (): Point => { let p = at; for (let i = 0; i < 24; i++) { const r = Math.sqrt(next()) * group.radius, a = next() * Math.PI * 2; p = { x: at.x + Math.cos(a) * r, z: at.z + Math.sin(a) * r }; if (!blocked(p.x, p.z)) break; } return p; };
  // Looks are mixed: each one takes the look its neighbours use least.
  const lookFor = (home: Point) => { const near = [...members].sort((a, b) => apart(a.home, home) - apart(b.home, home)).slice(0, 3).map((m) => m.look), used = (l: string) => members.filter((m) => m.look === l).length;
    return [...group.looks].sort((a, b) => Number(near.includes(a)) - Number(near.includes(b)) || used(a) - used(b))[0] ?? ''; };
  const talk = group.act === 'talk';
  for (let i = 0; i < group.count;) {
    // People who talk stand in small circles of two to four, facing each other.
    const size = talk ? Math.min(group.count - i, group.count - i === 4 ? 2 : 2 + Math.floor(next() * 2)) : 1;
    let middle = spot(), best = -1;
    for (let k = 0; k < 14; k++) { const p = spot(), room = members.reduce((n, m) => Math.min(n, apart(m.home, p)), Infinity); if (!blocked(p.x, p.z) && room > best) { best = room; middle = p; } if (room > (talk ? 3 : 1.6)) break; }
    const round = next() * Math.PI * 2;
    for (let k = 0; k < size; k++, i++) {
      const a = round + (k / size) * Math.PI * 2, home = size > 1 ? { x: middle.x + Math.sin(a) * 0.75, z: middle.z + Math.cos(a) * 0.75 } : middle;
      members.push({ home, look: lookFor(home), yaw: size > 1 ? facing(home, middle) : next() * Math.PI * 2, offset: next() * 40, legs: [], period: 0, turn: Math.floor(next() * 6) });
    }
  }
  if (group.act === 'walk' || group.act === 'wander' || group.act === 'fly') for (const m of members) {
    const speed = group.act === 'fly' ? FLY : WALK * (0.85 + next() * 0.3), stops = [m.home];
    for (let i = 1; i < LOOP; i++) { const from = stops.at(-1)!; for (let k = 0; k < 12; k++) { const to = spot(); if (apart(from, to) > Math.min(3, group.radius / 2) && (group.act === 'fly' ? !blocked(to.x, to.z) : free(from, to, blocked))) { stops.push(to); break; } } }
    // The way ends where it began: back along the same free stops when the straight way home is blocked.
    const way = stops.length > 2 && (group.act === 'fly' || free(stops.at(-1)!, m.home, blocked)) ? [...stops, m.home] : [...stops, ...stops.slice(0, -1).reverse()];
    let start = 0;
    for (let i = 0; i + 1 < way.length; i++) {
      const go = apart(way[i]!, way[i + 1]!) / speed, stay = group.act === 'walk' ? (next() < 0.35 ? 1.5 + next() * 3 : 0) : 2 + next() * 6;
      m.legs.push({ from: way[i]!, to: way[i + 1]!, start, go, stay, idle: RESTING[group.kind][Math.floor(next() * 4)]! }); start += go + stay;
    }
    m.period = start;
  }
  return { group, members };
}

/** The point the group turns to or follows, and points animals step away from. */
export interface Around { focus?: Point | undefined; keepAway?: readonly Point[] | undefined }
/** Everyone of the group `time` seconds after the take began. */
export function crowdAt(crowd: Crowd, time: number, around: Around = {}): CrowdPose[] {
  const { group, members } = crowd, middle = group.at ?? { x: 0, z: 0 };
  const poses = members.map((m, i): CrowdPose => {
    const t = Math.max(0, time) + m.offset, beat = Math.floor(t / 4) + m.turn, still = (clip: string, yaw = m.yaw): CrowdPose => ({ ...m.home, lift: 0, yaw, clip });
    if (group.act === 'talk') return still(TALKING[beat % TALKING.length]!);
    if (group.act === 'sit') return still('SitGround');
    if (group.act === 'watch') return still(WATCHING[beat % WATCHING.length]!, facing(m.home, around.focus ?? middle));
    if (group.act === 'rest') return still(beat % 5 === 4 ? 'Look' : 'Idle');
    if (group.act === 'follow') {
      const who = around.focus ?? middle, a = m.turn + i * 2.4, far = 1.4 + (i % 3) * 0.8, p = { x: who.x + Math.sin(a) * far, z: who.z + Math.cos(a) * far };
      return { ...p, lift: 0, yaw: facing(p, who), clip: 'Idle' };
    }
    if (!m.legs.length || !m.period) return still('Idle');
    const now = t % m.period, leg = m.legs.findLast((l) => l.start <= now) ?? m.legs[0]!, part = leg.go ? Math.min(1, (now - leg.start) / leg.go) : 1;
    const p = { x: leg.from.x + (leg.to.x - leg.from.x) * part, z: leg.from.z + (leg.to.z - leg.from.z) * part }, moving = part < 1;
    return { ...p, lift: moving && group.act === 'fly' ? Math.sin(part * Math.PI) * Math.min(3.5, 0.8 + leg.go) : 0, yaw: facing(leg.from, leg.to), clip: !moving ? leg.idle : group.act === 'fly' ? 'Bounce' : 'Walk' };
  });
  // Nobody walks through anybody: those too close step aside, and animals step away from people.
  if (group.act !== 'talk' && group.act !== 'sit') for (let i = 0; i < poses.length; i++) {
    const a = poses[i]!;
    for (let j = i + 1; j < poses.length; j++) { const b = poses[j]!, d = apart(a, b); if (d < 0.7 && a.lift === b.lift) { const s = (0.7 - d) / 2, nx = d > 0.01 ? (a.x - b.x) / d : 1, nz = d > 0.01 ? (a.z - b.z) / d : 0; a.x += nx * s; a.z += nz * s; b.x -= nx * s; b.z -= nz * s; } }
    if (group.kind === 'animals' && group.act !== 'follow') for (const p of around.keepAway ?? []) { const d = apart(a, p); if (d < 1.6 && d > 0.01) { a.x = p.x + ((a.x - p.x) / d) * 1.6; a.z = p.z + ((a.z - p.z) / d) * 1.6; } }
  }
  return poses;
}

/** What a cue makes a character do, told by the Studio: its clip, and whether it moves the character along. */
export type CueMove = (action: string) => { clip: string | null; moves: 'walk' | 'run' | null };
/** A main character that plays itself, `time` seconds into the take: its cues move it; without cues it stands at home. */
export function actorAt(cues: ReadonlyArray<Omit<SceneCue, 'text'> & { text?: string }>, actor: string, time: number, home: Point & { yaw: number }, move: CueMove): CrowdPose {
  let at: Point = home, yaw = home.yaw, clip = 'Idle';
  const own = cues.filter((c) => c.actor === actor && !c.action.startsWith('face:')).sort((a, b) => a.start - b.start);
  if (own[0]?.at) at = own[0].at;
  for (const cue of own) {
    if (cue.start > time) break;
    const does = move(cue.action), lasts = Math.min(time, cue.end) - cue.start;
    if (cue.at) at = cue.at;
    const path = cue.to?.length ? cue.to : does.moves ? [{ x: at.x + Math.sin(yaw) * 200, z: at.z + Math.cos(yaw) * 200 }] : [];
    let left = lasts * (does.moves === 'run' ? RUN : WALK), walking = false;
    for (const to of path) {
      const d = apart(at, to); if (d < 0.01) continue;
      yaw = facing(at, to); const part = Math.min(1, left / d); at = { x: at.x + (to.x - at.x) * part, z: at.z + (to.z - at.z) * part }; left -= d;
      if (part < 1) { walking = true; break; }
    }
    if (time < cue.end) clip = walking ? does.clip && does.moves ? does.clip : does.moves === 'run' ? 'Run' : 'Walk' : does.moves ? 'Idle' : does.clip ?? (cue.text?.trim() ? 'Talk' : 'Idle');
  }
  return { ...at, lift: 0, yaw, clip };
}
