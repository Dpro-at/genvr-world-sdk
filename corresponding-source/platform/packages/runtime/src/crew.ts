import { crewFromParams, type CrewAgent, type CrewSpot, type WorldDocument } from '@genvr/contracts';
import type { RemotePlayerState } from './remote-players.js';
import { WalkField, WalkMap, type WalkPoint } from './walk-map.js';

/**
 * A company at work: every agent has a desk in the room of their department. Who has work sits there and types; who has
 * none walks to the meeting places of the building, talks, plays and rests, and goes back. Nothing here asks a model:
 * the host only tells who is working, the rest is a small daily routine.
 */
export interface CrewPlace extends WalkPoint { id: string; yaw: number; spot: CrewSpot }
export interface BallPose { id: string; x: number; y: number; z: number }

const SPEED = 1.7, SEAT_TO_FEET = 0.46, NODES_PER_UPDATE = 6000;
const plain = (name: string | undefined) => (name ?? '').trim().toLowerCase();
/** The same agent always behaves a little like itself, on every computer. */
function randomOf(text: string): () => number {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822519) + 1; h ^= h >>> 13; return (h >>> 0) / 4294967296; };
}

export function crewPlaces(world: Pick<WorldDocument, 'instances'>): CrewPlace[] {
  const found: CrewPlace[] = [];
  for (const { instanceId, params, transform } of world.instances) {
    const spot = params.crew ? crewFromParams(params) : null;
    if (!spot) continue;
    const [x, y, z] = transform.position, q = transform.rotation;
    found.push({ id: instanceId, x, y, z, yaw: Math.atan2(2 * (q[0] * q[2] + q[1] * q[3]), 1 - 2 * (q[0] * q[0] + q[1] * q[1])), spot });
  }
  return found;
}

/** Desk ids by agent id: leads first, own department first, then any desk without a department. */
export function assignDesks(agents: readonly CrewAgent[], places: readonly CrewPlace[]): Map<string, CrewPlace> {
  const free = places.filter((p) => p.spot.use === 'desk'), given = new Map<string, CrewPlace>();
  const order = [...agents].sort((a, b) => Number(b.lead ?? false) - Number(a.lead ?? false) || a.id.localeCompare(b.id));
  const take = (agent: CrewAgent, ok: (p: CrewPlace) => boolean) => { const i = free.findIndex(ok); if (i >= 0) given.set(agent.id, free.splice(i, 1)[0]!); };
  for (const a of order) if (plain(a.room)) take(a, (p) => plain(p.spot.room) === plain(a.room));
  for (const a of order) if (!given.has(a.id)) take(a, (p) => !p.spot.room);
  return given;
}

/** A sign and the agents whose desks belong to it: of its department (or of none, as the sign), nearest on its floor. */
export interface CrewSign { place: CrewPlace; people: { agent: CrewAgent; desk: CrewPlace }[] }
export function crewSigns(places: readonly CrewPlace[], desks: ReadonlyMap<string, CrewPlace>, agents: readonly CrewAgent[]): CrewSign[] {
  const signs: CrewSign[] = places.filter((p) => p.spot.use === 'sign').map((place) => ({ place, people: [] }));
  for (const agent of agents) {
    const desk = desks.get(agent.id);
    if (!desk) continue;
    let best: CrewSign | null = null, far = 24;
    for (const sign of signs) {
      const { place: p } = sign, d = Math.hypot(p.x - desk.x, p.z - desk.z);
      if (plain(p.spot.room) === plain(desk.spot.room) && Math.abs(p.y - desk.y) < 3 && d < far) { best = sign; far = d; }
    }
    best?.people.push({ agent, desk });
  }
  for (const { people } of signs) people.sort((a, b) => Number(b.agent.lead ?? false) - Number(a.agent.lead ?? false));
  return signs;
}

/** Where a led agent is and what the body does. */
export interface CrewStep extends WalkPoint { yaw: number; clip: string }

interface Member {
  agent: CrewAgent; desk: CrewPlace | null; at: CrewPlace | null; going: CrewPlace | null;
  /** Led by the person at this computer (walkAs), and after that on the way back to the desk. */
  led?: CrewStep | undefined; lost?: boolean | undefined;
  path: WalkPoint[]; leg: number; wait: number; moodLeft: number; mood: string; pos: WalkPoint; yaw: number; random: () => number; speed: number;
}

export class Crew {
  #places: CrewPlace[] = [];
  #members = new Map<string, Member>();
  #agents: readonly CrewAgent[] = [];
  #map: WalkMap | null = null;
  #fields = new Map<string, WalkField>();
  #balls: { place: CrewPlace; from: Member | null; to: Member | null; t: number; x: number; y: number; z: number }[] = [];

  signs(): CrewSign[] { return crewSigns(this.#places, assignDesks(this.#agents, this.#places), this.#agents); }
  ids(): Set<string> { return new Set(this.#members.keys()); }
  /** `map` null: they stay at their desks until there is one. */
  setPlace(places: CrewPlace[], map: WalkMap | null): void {
    // Who stands, stands on the floor there, however thick the item that marks the spot is.
    const floor = (p: CrewPlace) => { const n = map && p.spot.seat === undefined && p.spot.use !== 'ball' && p.spot.use !== 'sign' ? map.near(p, 0.6) : -1; return n < 0 ? p : { ...p, y: map!.at(n).y }; };
    places = places.map(floor);
    this.#places = places; this.#map = map; this.#fields.clear();
    this.#balls = places.filter((p) => p.spot.use === 'ball').map((place) => ({ place, from: null, to: null, t: 0, x: place.x, y: place.y, z: place.z }));
    this.setAgents(this.#agents);
  }

  /** Returns the ids that have a desk here; the others are the host's to place. */
  setAgents(agents: readonly CrewAgent[]): Set<string> {
    this.#agents = agents;
    const desks = assignDesks(agents, this.#places), before = this.#members, spots = new Map(this.#places.map((p) => [p.id, p]));
    this.#members = new Map();
    for (const agent of agents) {
      const desk = desks.get(agent.id);
      if (!desk) continue;
      const old = before.get(agent.id), random = old?.random ?? randomOf(agent.id);
      const kept = old && old.desk?.id === desk.id && (!old.at || spots.has(old.at.id)) && (!old.going || spots.has(old.going.id));
      const m: Member = kept
        ? { ...old, agent, desk, at: old.at ? spots.get(old.at.id)! : null, going: old.going ? spots.get(old.going.id)! : null }
        : { agent, desk, at: desk, going: null, path: [], leg: 0, wait: random() * 45, moodLeft: random() * 4, mood: '', pos: { ...desk }, yaw: desk.yaw, random, speed: SPEED * (0.85 + random() * 0.3) };
      // The building took another shape around them: who was on the way or led is at the desk again, not in the air.
      const moved = kept && Math.hypot(old!.desk!.x - desk.x, old!.desk!.y - desk.y, old!.desk!.z - desk.z) > 0.5;
      if (moved && !m.at && !m.led) { m.lost = false; this.#settle(m, desk); }
      else if (!m.going && m.at) this.#settle(m, m.at);
      this.#members.set(agent.id, m);
    }
    // Free time has begun already when you come in: some are at the meeting places.
    if (!before.size && this.#map) {
      const free = [...this.#members.values()].filter((m) => !m.agent.working).length;
      let full = Math.ceil(Math.min(this.#leisure().length * 0.6, free * 0.45));
      for (const m of this.#members.values()) if (!m.agent.working && full > 0) { const spot = this.#freeSpot(m); if (!spot) break; full--; m.wait = 20 + m.random() * 60; this.#settle(m, spot); }
    }
    return this.ids();
  }

  /** A free piece of floor beside an agent, to start walking as them; null when there is none. */
  floorAt(id: string): WalkPoint | null {
    const m = this.#members.get(id), n = m && this.#map ? this.#map.near(m.at?.spot.seat === undefined ? m.pos : m.at, 2.2) : -1;
    return n < 0 ? null : this.#map!.at(n);
  }
  /** The person at this computer walks as this agent: it goes where they go, its work goes on as before. */
  lead(id: string, step: CrewStep): boolean {
    const m = this.#members.get(id);
    if (!m) return false;
    m.led = step; m.lost = false; m.at = null; m.going = null; m.path = [];
    m.pos = { x: step.x, y: step.y, z: step.z }; m.yaw = step.yaw;
    return true;
  }
  /** Back to their own day: the agent walks to its desk. */
  letGo(id: string): void {
    const m = this.#members.get(id);
    if (m?.led) { m.led = undefined; m.lost = true; }
  }
  #home(m: Member): void {
    const desk = m.desk!, key = 'home:' + desk.id, map = this.#map;
    let field = map ? this.#fields.get(key) : undefined;
    if (map && !field) { field = new WalkField(map, map.near(desk, 2.2)); this.#fields.set(key, field); }
    if (field && !field.done) return;
    m.lost = false; this.#fields.delete(key);
    const way = field && map ? field.from(map.near(m.pos, 1.8)) : null;
    // Off every walkable floor (out on the grass): there is no way to walk, so the agent is simply back.
    if (!way) { this.#settle(m, desk); return; }
    m.path = [...way, { x: desk.x, y: way.at(-1)!.y, z: desk.z }]; m.leg = 0; m.going = desk;
  }
  #leisure() { return this.#places.filter((p) => p.spot.use === 'talk' || p.spot.use === 'play' || p.spot.use === 'rest'); }
  #freeSpot(m: Member): CrewPlace | null {
    const used = new Set<string>();
    for (const o of this.#members.values()) { if (o.at) used.add(o.at.id); if (o.going) used.add(o.going.id); }
    const free = this.#leisure().filter((p) => !used.has(p.id));
    return free.length ? free[Math.floor(m.random() * free.length)]! : null;
  }
  #settle(m: Member, spot: CrewPlace) {
    m.at = spot; m.going = null; m.path = []; m.yaw = spot.yaw;
    m.pos = { x: spot.x, y: spot.spot.seat === undefined ? spot.y : spot.y + spot.spot.seat - SEAT_TO_FEET, z: spot.z };
    m.moodLeft = 0;
  }
  /** Ways are kept per meeting place; the way back to a desk is the same way turned round. */
  #way(m: Member, spot: CrewPlace): WalkPoint[] | null | 'wait' {
    const back = spot === m.desk, away = back ? m.at : spot, map = this.#map;
    if (!map || !away || !m.desk) return null;
    let field = this.#fields.get(away.id);
    if (!field) { field = new WalkField(map, map.near(away, 1.8)); this.#fields.set(away.id, field); }
    if (!field.done) return 'wait';
    const field_ = field, way = field.from(map.near(m.desk, 2.2, (n) => field_.reached(n)));
    if (!way) return null;
    return back ? way.reverse() : way;
  }
  #leave(m: Member, spot: CrewPlace): boolean {
    const way = this.#way(m, spot);
    if (way === 'wait') { m.wait = 0.5; return false; }
    if (!way) { m.wait = 30; return false; }
    // Everybody has a lane of their own on a flight of stairs.
    m.path = [...this.#map!.lanes(way, 0.06 + m.random() * 0.88), { x: spot.x, y: spot.spot.seat === undefined ? spot.y : way.at(-1)!.y, z: spot.z }]; m.leg = 0; m.going = spot; m.at = null;
    m.pos = { ...m.pos, y: way[0]!.y };
    return true;
  }

  #mood(m: Member, dt: number): string {
    const at = m.at;
    if (!at) return 'Idle';
    if (at === m.desk && m.agent.working) { m.mood = ''; return at.spot.seat === undefined ? 'Think' : 'Type'; }
    if (at.spot.seat !== undefined) return 'Sit';
    if (at.spot.use === 'play' && this.#balls.length) return m.mood === 'Kick' && m.moodLeft > 0 ? ((m.moodLeft -= dt), 'Kick') : 'Idle';
    if ((m.moodLeft -= dt) <= 0) {
      let company = false;
      for (const o of this.#members.values()) if (o !== m && o.at && Math.hypot(o.pos.x - m.pos.x, o.pos.z - m.pos.z) < 2.6 && Math.abs(o.pos.y - m.pos.y) < 1) { company = true; break; }
      const r = m.random();
      m.mood = !company ? (r < 0.75 ? 'Idle' : 'Stretch') : r < 0.45 ? 'Talk' : r < 0.78 ? 'Idle' : r < 0.9 ? 'Laugh' : r < 0.96 ? 'Point' : 'Clap';
      m.moodLeft = m.mood === 'Talk' || m.mood === 'Idle' ? 3 + m.random() * 5 : 2;
    }
    return m.mood;
  }

  update(dt: number, show: (id: string, state: RemotePlayerState) => void): BallPose[] {
    dt = Math.min(dt, 0.25);
    let budget = NODES_PER_UPDATE;
    for (const field of this.#fields.values()) if (!field.done && budget > 0) { field.advance(budget); budget = 0; }
    for (const m of this.#members.values()) {
      if (m.led) { show(m.agent.id, { name: m.agent.name, look: m.agent.look, ...m.pos, yaw: m.yaw, clip: m.led.clip }); continue; }
      if (m.lost) this.#home(m);
      if (m.going) this.#walk(m, dt);
      else if (m.at) {
        m.wait -= dt;
        // Work came in while they were away: back to the desk now.
        if (m.agent.working && m.at !== m.desk) m.wait = Math.min(m.wait, 1);
        if (m.wait <= 0) {
          const spot = m.at !== m.desk ? m.desk : m.agent.working ? null : this.#freeSpot(m);
          m.wait = 10 + m.random() * 20;
          if (spot && this.#leave(m, spot)) m.wait = (spot === m.desk ? 25 : 40) + m.random() * 60;
        }
      }
      show(m.agent.id, { name: m.agent.name, look: m.agent.look, ...m.pos, yaw: m.yaw, clip: m.going ? 'Walk' : this.#mood(m, dt) });
    }
    return this.#play(dt);
  }

  #walk(m: Member, dt: number) {
    let left = m.speed * dt;
    while (left > 0 && m.leg < m.path.length) {
      const to = m.path[m.leg]!, dx = to.x - m.pos.x, dz = to.z - m.pos.z, flat = Math.hypot(dx, dz);
      if (flat > 0.02) m.yaw = Math.atan2(dx, dz);
      if (flat <= left) { m.pos = { ...to }; left -= flat; m.leg++; continue; }
      const t = left / flat;
      m.pos = { x: m.pos.x + dx * t, y: m.pos.y + (to.y - m.pos.y) * t, z: m.pos.z + dz * t }; left = 0;
    }
    if (m.leg >= m.path.length) this.#settle(m, m.going!);
  }

  #play(dt: number): BallPose[] {
    for (const ball of this.#balls) {
      const team = [...this.#members.values()].filter((m) => m.at?.spot.use === 'play' && Math.hypot(m.pos.x - ball.place.x, m.pos.z - ball.place.z) < 6 && Math.abs(m.pos.y - ball.place.y) < 1);
      const foot = (m: Member) => ({ x: m.pos.x + Math.sin(m.yaw) * 0.45, z: m.pos.z + Math.cos(m.yaw) * 0.45 });
      if (team.length < 2) { ball.from = ball.to = null; ball.t = 0; continue; }
      if (!ball.to || !team.includes(ball.to)) { ball.from = null; ball.to = team[0]!; ball.t = 0; }
      const to = foot(ball.to), start = ball.from ? foot(ball.from) : { x: ball.x, z: ball.z };
      ball.t += dt;
      const flight = 1.1, t = Math.min(1, ball.t / flight);
      ball.x = start.x + (to.x - start.x) * t; ball.z = start.z + (to.z - start.z) * t; ball.y = ball.place.y + 4 * 0.7 * t * (1 - t);
      if (ball.t > flight + 0.35) {
        const kicker: Member = ball.to, others = team.filter((m) => m !== kicker);
        ball.from = kicker; ball.to = others[Math.floor(kicker.random() * others.length)]!; ball.t = 0;
        ball.from.yaw = Math.atan2(ball.to.pos.x - ball.from.pos.x, ball.to.pos.z - ball.from.pos.z);
        ball.from.mood = 'Kick'; ball.from.moodLeft = 0.7;
      }
    }
    return this.#balls.map(({ place, x, y, z }) => ({ id: place.id, x, y, z }));
  }
}
