import { actorAt, crowdAt, makeCrowd, type Blocked, type CastGroup, type CastMember, type Crowd, type CrowdPose, type Point } from '@genvr/film';
import { EXPRESSIONS } from '@genvr/assistant';
import { CORE_ANIMATIONS, getCoreItem, itemFootprint } from '@genvr/core-library';
import { DEFAULT_AVATAR_LOOK, type WorldDocument } from '@genvr/contracts';
import { findAvatarMotion, motionCategories, type GenvrRuntime } from '@genvr/runtime';
import type { SceneCue } from './model';
import { filmCast, lookOf } from './film-cast';

type World = Pick<GenvrRuntime, 'upsertRemotePlayer' | 'removeRemotePlayer' | 'remotePlayerIds' | 'terrainHeightAt' | 'localPlayer' | 'world' | 'presentExpression'>;
const PREFIX = 'film:';
/** The film's own characters are drawn as other players without a name tag, under these ids. */
export const actorTarget = (id: string) => `${PREFIX}cast:${id}`;
const member = (group: string, i: number) => `${PREFIX}group:${group}:${i}`;

const CLIPS = new Map(CORE_ANIMATIONS.map((a) => [a.manifest.id, a.clip]));
/** What an action of a cue does to a character that plays itself. */
export function cueMove(action: string): { clip: string | null; moves: 'walk' | 'run' | null } {
  if (action === 'none' || action.startsWith('face:')) return { clip: null, moves: null };
  if (/(^|[.:/])walk$/.test(action)) return { clip: 'Walk', moves: 'walk' };
  if (/(^|[.:/])run$/.test(action)) return { clip: 'Run', moves: 'run' };
  const imported = findAvatarMotion(action), kinds = imported ? motionCategories(imported.name, imported.category) : [];
  return { clip: CLIPS.get(action) ?? action, moves: kinds.includes('Running') ? 'run' : kinds.includes('Walking') || /(crouch-walk|sneak)$/.test(action) ? 'walk' : null };
}

/** Where nobody can stand: in walls, in things with a real size, and under the sea. */
export function blockedIn(world: WorldDocument, heightAt: (x: number, z: number) => number, near: { x: number; z: number; radius: number }): Blocked {
  const discs: Array<{ x: number; z: number; r: number }> = [], lines: Array<[number, number, number, number]> = [];
  for (const one of world.instances) {
    const item = getCoreItem(one.itemId); if (!item || item.manifest.subcategory === 'gameplay') continue;
    const [x, , z] = one.transform.position, foot = itemFootprint(item, world.style.base), scale = Math.max(one.transform.scale[0], one.transform.scale[2]), r = Math.min(12, foot.radius * scale * 0.8);
    if (r > 0.25 && Math.hypot(x - near.x, z - near.z) < near.radius + r + 1) discs.push({ x, z, r: r + 0.3 });
  }
  for (const wall of world.walls) for (let i = 0; i + 1 < wall.points.length + (wall.closed ? 1 : 0); i++) { const a = wall.points[i]!, b = wall.points[(i + 1) % wall.points.length]!; lines.push([a[0], a[1], b[0], b[1]]); }
  const sea = world.environment.sea?.level;
  return (x, z) => {
    if (sea !== undefined && heightAt(x, z) < sea - 0.2) return true;
    if (discs.some((d) => Math.hypot(d.x - x, d.z - z) < d.r)) return true;
    return lines.some(([ax, az, bx, bz]) => { const dx = bx - ax, dz = bz - az, n = dx * dx + dz * dz, t = n ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / n)) : 0; return Math.hypot(ax + dx * t - x, az + dz * t - z) < 0.45; });
  };
}

export interface FilmCrowdInput {
  cast: CastMember[]; groups: CastGroup[]; cues: SceneCue[];
  /** The open world's id, and whether it is the film's first one (groups without a world stand there). */
  world: string | null; first: boolean;
  /** Only these, when a scene is chosen; absent: everyone. */
  who?: string[] | undefined; behind?: string[] | undefined;
}

/** Puts the film's main characters, extras and animals into the open world and moves them, frame by frame. */
export class FilmCrowd {
  private input: FilmCrowdInput = { cast: [], groups: [], cues: [], world: null, first: true };
  private crowds = new Map<string, { key: string; crowd: Crowd }>();
  private loaded = new Set<string>(); private failed = new Set<string>(); private loading = false;
  private faces = new Map<string, string>();
  private began = 0; private held: number | null = null;
  private taking: SceneCue[] | null = null;
  constructor(private now: () => number = () => performance.now(), private log: (text: string) => void = () => {}) { this.began = now(); }

  set(input: FilmCrowdInput) { this.input = input; }
  /** A new world: nothing of the last one stays. */
  reset() { this.crowds.clear(); this.loaded.clear(); this.failed.clear(); this.faces.clear(); this.held = null; this.taking = null; this.began = this.now(); }
  /** Everyone goes to where the take begins and waits. True when somebody is there. */
  hold(cues: SceneCue[]): boolean { this.taking = cues; this.held = 0; return this.shown().length > 0 || this.groups().length > 0; }
  start() { this.held = null; this.began = this.now(); }
  end() { this.taking = null; this.held = null; }

  private groups() { const i = this.input; return i.groups.filter((g) => g.at && g.looks.length && (g.world ? g.world === i.world : i.first) && (!i.behind || i.behind.includes(g.id))); }
  /** The main characters that stand here: they have a look and play themselves. */
  shown() { const i = this.input; return i.cast.filter((c) => c.look && c.actor === c.id && (!i.who || i.who.includes(c.id))); }
  /** True when characters of the film stand here and none is played by my avatar: then my avatar is not in the picture. */
  get withoutMe() { const i = this.input, here = i.who ? i.cast.filter((c) => i.who!.includes(c.id)) : i.cast; return this.shown().length > 0 && !here.some((c) => c.actor === 'self') && !(this.taking ?? i.cues).some((c) => c.actor === 'self'); }

  /** Bodies are loaded one after another, the main characters first; who is not ready yet is not drawn. */
  private load(bodies: string[]) {
    const host = filmCast.get(), next = bodies.find((b) => !this.loaded.has(b) && !this.failed.has(b));
    if (!next || this.loading) return;
    if (!next.startsWith('user.')) { this.loaded.add(next); return; }
    if (!host) return;
    this.loading = true;
    void host.load(next).then(() => { this.loaded.add(next); }, (e: unknown) => { this.failed.add(next); this.log(`A character could not be loaded: ${e instanceof Error ? e.message : 'unknown reason'}`); }).finally(() => { this.loading = false; });
  }
  /** Bodies still on their way, for a take that should wait. */
  get waiting() { const all = this.bodies(); return filmCast.get() ? all.filter((b) => b.startsWith('user.') && !this.loaded.has(b) && !this.failed.has(b)).length : 0; }
  private bodies() { return [...new Set([...this.shown().map((c) => c.look!.body as string), ...this.groups().flatMap((g) => g.looks)])]; }

  private home(world: World, index: number, count: number): Point & { yaw: number } {
    const at = world.world.spawn.position, x = at[0] + (index - (count - 1) / 2) * 1.4, z = at[2] + 3;
    return { x, z, yaw: Math.PI };
  }
  /** The place of a main character now, for the camera; null when it is not here. */
  placeOf(world: World, id: string): CrowdPose | null {
    const all = this.shown(), i = all.findIndex((c) => c.id === id);
    return i < 0 ? null : actorAt(this.taking ?? this.input.cues, id, this.taking ? this.time() : 0, this.home(world, i, all.length), cueMove);
  }
  time() { return this.held ?? (this.now() - this.began) / 1000; }

  tick(world: World) {
    const mine = world.remotePlayerIds().filter((id) => id.startsWith(PREFIX)), wanted = new Set<string>(), actors = this.shown(), groups = this.groups();
    if (!actors.length && !groups.length) { for (const id of mine) world.removeRemotePlayer(id); return; }
    this.load(this.bodies());
    const time = this.time(), cues = this.taking ?? this.input.cues, people: Point[] = [];
    const put = (id: string, pose: CrowdPose, look: object) => { wanted.add(id); world.upsertRemotePlayer(id, { name: '', x: pose.x, y: world.terrainHeightAt(pose.x, pose.z) + pose.lift, z: pose.z, yaw: pose.yaw, clip: pose.clip, look: JSON.stringify(look) }); };
    actors.forEach((c, i) => {
      // Before a take they stand where their first cue puts them.
      const pose = actorAt(cues, c.id, this.taking ? time : 0, this.home(world, i, actors.length), cueMove); people.push(pose);
      if (!this.taking) pose.clip = 'Idle';
      if (!this.loaded.has(c.look!.body)) return;
      put(actorTarget(c.id), pose, lookOf(c.look!));
      const cue = this.taking && cues.find((q) => q.actor === c.id && q.action.startsWith('face:') && time >= q.start && time < q.end), face = cue ? cue.action.slice(5) : 'neutral';
      if ((this.faces.get(c.id) ?? 'neutral') !== face) { const known = EXPRESSIONS.find((e) => e === face); if (known) world.presentExpression(actorTarget(c.id), known); this.faces.set(c.id, face); }
    });
    const me = world.localPlayer, all = [...people, ...(this.withoutMe ? [] : [{ x: me.x, z: me.z }])];
    for (const g of groups) {
      const key = JSON.stringify([g, world.world.instances.length, world.world.walls.length]);
      let row = this.crowds.get(g.id);
      if (row?.key !== key) { row = { key, crowd: makeCrowd(g, blockedIn(world.world, (x, z) => world.terrainHeightAt(x, z), { ...g.at!, radius: g.radius })) }; this.crowds.set(g.id, row); }
      const lead = g.follow ? people[actors.findIndex((c) => c.id === g.follow)] : undefined, focus = g.act === 'follow' ? lead ?? { x: me.x, z: me.z } : people[0];
      crowdAt(row.crowd, time, { focus, keepAway: all }).forEach((pose, i) => {
        const look = row!.crowd.members[i]!.look; if (!this.loaded.has(look)) return;
        if (g.act === 'follow') { const now = this.last.get(member(g.id, i)); if (now && Math.hypot(now.x - pose.x, now.z - pose.z) > 0.004) pose.clip = 'Walk'; this.last.set(member(g.id, i), { x: pose.x, z: pose.z }); }
        put(member(g.id, i), pose, lookOfBody(look));
      });
    }
    for (const id of mine) if (!wanted.has(id)) world.removeRemotePlayer(id);
  }
  private last = new Map<string, Point>();
}
const plain = new Map<string, object>();
/** Extras keep their own colours; a body without a recipe has the plain look. */
function lookOfBody(body: string) { let look = plain.get(body); if (!look) plain.set(body, look = { ...DEFAULT_AVATAR_LOOK, body }); return look; }
