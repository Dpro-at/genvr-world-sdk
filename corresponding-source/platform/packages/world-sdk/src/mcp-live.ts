import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { callLiveStudio } from './live-studio.js';
import { FILMING_ARGS, type FilmingTool } from './mcp-filming.js';
import { z } from 'zod';
import { AVAILABLE_WORLD_STYLES, FILM_WORLD_LIMIT, SIZE_TIERS } from '@genvr/contracts';
const Select = z.object({ session_id: z.string().uuid() }).strict();
type StudioSession = { id: string; projectId: string; title: string; placeId: string; capabilities: Record<string, unknown> };
export const LIVE_TOOLS = [
  { name: 'list_studio_sessions', description: 'List real connected local Studio sessions before choosing a live viewport.', inputSchema: { type: 'object' as const, properties: {}, additionalProperties: false } },
  { name: 'select_studio_session', description: 'Select an actual connected local Studio session. Required if multiple windows are connected.', inputSchema: { type: 'object' as const, properties: { session_id: { type: 'string', format: 'uuid' } }, required: ['session_id'], additionalProperties: false } },
  { name: 'place_play', description: 'How the open place is played, like Place settings in the live Studio: get, or set the view (free 3D or side 2D), the extra moves of a side place (double-jump, wall-jump, dash), the phone screen (landscape, portrait, any) and the devices it is made for (at least one). It is saved with the place.', inputSchema: { type: 'object' as const, properties: { operation: { type: 'string', enum: ['get', 'set'] }, view: { type: 'string', enum: ['free', 'side'] }, moves: { type: 'array', maxItems: 3, items: { type: 'string', enum: ['double-jump', 'wall-jump', 'dash'] } }, orientation: { type: 'string', enum: ['landscape', 'portrait', 'any'] }, devices: { type: 'array', minItems: 1, maxItems: 5, items: { type: 'string', enum: ['phone', 'tablet', 'computer', 'tv', 'vr'] } } }, required: ['operation'], additionalProperties: false } },
  { name: 'view_agent', description: 'Show the open place to the owner without the tools (Test world), and from the view of one agent of the company, like the You menu over the world. list: the agents with id, name, department and whether they work now. see: look through an agent\'s eyes, or from behind it; the agent goes on with its day and the owner can walk as it with W A S D. you: back to the owner\'s own figure. edit: end the test, back to the tools. It changes nothing in the place.', inputSchema: { type: 'object' as const, properties: { operation: { type: 'string', enum: ['list', 'see', 'you', 'edit'] }, agent: { type: 'string', maxLength: 200, description: 'Id or name of the agent (see)' }, from: { type: 'string', enum: ['eyes', 'behind'], description: 'see: eyes when left out' } }, required: ['operation'], additionalProperties: false } },
  { name: 'film_worlds', description: 'The worlds of the open film or series, like the world menu at the top of Filming. A film can hold several worlds; its characters go into all of them and each scene is filmed in one. list: the worlds of the film with their scenes, and the owner\'s own games that can be added (mine). open: go to another world of the film (saved first; the window connects again a moment later, so inspect before the next step). new: add a new, empty, flat world (look and size). add_mine: add copies of the owner\'s games by project id; the games stay as they are. rename. remove: take out a world that is not open and that no scene uses; its copy is lost, so ask the owner first. scene: choose the world a scene is filmed in. new and add_mine do not open the world.', inputSchema: { type: 'object' as const, properties: { operation: { type: 'string', enum: ['list', 'open', 'new', 'add_mine', 'rename', 'remove', 'scene'] }, world: { type: 'string', maxLength: 64, description: 'A world id from list (open, rename, remove, scene).' }, scene: { type: 'string', maxLength: 120, description: 'A scene id of the film (scene).' }, title: { type: 'string', maxLength: 120, description: 'Name of the world (new, rename).' }, style: { type: 'string', enum: [...AVAILABLE_WORLD_STYLES], description: 'Look of a new world: blocky (Simple), realistic or voxel.' }, size: { type: 'string', enum: Object.keys(SIZE_TIERS), description: 'Size of a new world: tiny 50 m (a room or one street), compact 150 m (default), small 500 m, medium 1 km, large 2 km. Choose the smallest that holds the scene.' }, projects: { type: 'array', minItems: 1, maxItems: FILM_WORLD_LIMIT, items: { type: 'string', format: 'uuid' }, description: 'Project ids from mine (add_mine).' } }, required: ['operation'], additionalProperties: false } },
  { name: 'get_film_cast', description: 'Read the cast of the open film or series: the main characters, the groups (extras and animals) and every character of the owner\'s library with its id, set, and whether it is a person or an animal. Changes nothing.', inputSchema: { type: 'object' as const, properties: {}, additionalProperties: false } },
  { name: 'film_cast', description: 'The people and animals of the open film or series, like the Avatar tab and Items › People and Animals. Read get_film_cast first. main: name the main characters and give each a character of the library, all in one call; each then plays itself and can be the actor of cues. place: put extras or animals in the open world, or change a group (group id): which characters, how many, what they do, and the middle and radius of the place they stay in. People walk, talk, sit or watch; animals fly, rest, wander or follow. A group planned on the start page is filled by its id. Rename, remove and make one of a group a main character with studio_action commands group.set, group.remove and group.promote. A new character takes a few seconds to get ready.', inputSchema: { type: 'object' as const, properties: { operation: { type: 'string', enum: ['main', 'place'] }, main_characters: { type: 'array', minItems: 1, maxItems: 30, description: 'main: the main characters to change.', items: { type: 'object', properties: { cast: { type: 'string', maxLength: 120, description: 'The main character\'s id.' }, name: { type: 'string', maxLength: 60 }, character: { type: 'string', maxLength: 200, description: 'A character id from the library.' } }, required: ['cast'], additionalProperties: false } }, group: { type: 'string', maxLength: 120, description: 'An existing group to fill or change (place); without it a new one is made.' }, kind: { type: 'string', enum: ['people', 'animals'], description: 'For a new group.' }, name: { type: 'string', maxLength: 60 }, characters: { type: 'array', minItems: 1, maxItems: 40, items: { type: 'string', maxLength: 200 }, description: 'Character ids, mixed so neighbours differ. Six are plenty: each different one makes the world slower to open.' }, count: { type: 'integer', minimum: 1, maximum: 60, description: 'How many; at most 80 in one world.' }, act: { type: 'string', enum: ['walk', 'talk', 'sit', 'watch', 'fly', 'rest', 'wander', 'follow'], description: 'people: walk, talk, sit, watch. animals: fly, rest, wander, follow.' }, x: { type: 'number' }, z: { type: 'number', description: 'x and z: the middle of the place, world metres.' }, radius: { type: 'number', minimum: 1, maximum: 60 }, follow: { type: ['string', 'null'], description: 'For act follow: a main character\'s id; null follows the owner\'s avatar.' } }, required: ['operation'], additionalProperties: false } },
  { name: 'inspect_studio', description: 'Inspect the selected live viewport: world style/kind, character, active animation/expression, workspace, actor position and camera. include_checks also returns real placement checks.', inputSchema: { type: 'object' as const, properties: { include_checks: { type: 'boolean' } }, additionalProperties: false } },
];
export class LiveStudioClient {
  selected: string | undefined;
  #jobs = new Map<string, { status: string; result?: unknown; error?: string }>();
  constructor(readonly connection: string, readonly output: string) {}
  async sessions(): Promise<StudioSession[]> { return await callLiveStudio(this.connection, 'sessions') as StudioSession[]; }
  async select(input: unknown) { const { session_id } = Select.parse(input); if (!(await this.sessions()).some(row => row.id === session_id)) throw new Error('Studio session is not connected.'); this.selected = session_id; return { session_id }; }
  async call(tool: string, args: unknown = {}, sessionId = this.selected) {
    const before = tool === 'film_worlds' && sessionId ? (await this.sessions()).find(row => row.id === sessionId) : undefined;
    const result = await callLiveStudio(this.connection, 'call', { tool, arguments: args, ...(sessionId ? { sessionId } : {}) });
    // Opening another world of a film starts that window again under a new session: the chosen window stays chosen.
    if (before && result && typeof result === 'object' && 'opening' in result) for (let i = 0; i < 40; i++) {
      await new Promise(done => setTimeout(done, 500));
      const next = (await this.sessions()).find(row => row.projectId === before.projectId && row.id !== before.id);
      if (next) { if (this.selected === before.id) this.selected = next.id; break; }
    }
    return result;
  }
  async filming(name: FilmingTool, input: unknown) {
    const args: { place_id: string; session_id?: string; job_id?: string; settings?: unknown } = FILMING_ARGS[name].parse(input);
    if (name === 'get_capture') { const job = this.#jobs.get(args.job_id!); if (!job) throw new Error('Unknown local filming job.'); return job; }
    const sessions = (await this.sessions()).filter(session => session.placeId === args.place_id);
    if (name === 'list_capture_sessions') return { sessions: sessions.map(row => ({ session_id: row.id, place_id: row.placeId, project_id: row.projectId, title: row.title, local: true })) };
    const sessionId = args.session_id!;
    if (!sessions.some(row => row.id === sessionId)) throw new Error('Filming session does not match the selected local place.');
    if ([...this.#jobs.values()].filter(job => job.status === 'running').length >= 16) throw new Error('Too many running filming jobs.');
    while (this.#jobs.size >= 100) { const expired = [...this.#jobs].find(([, job]) => job.status !== 'running'); if (!expired) throw new Error('Filming jobs are full.'); this.#jobs.delete(expired[0]); }
    const id = crypto.randomUUID(); this.#jobs.set(id, { status: 'running' });
    const tool = name === 'record_video' ? 'studio_action' : name;
    const payload = name === 'record_video' ? { operation: { kind: 'record', settings: args.settings } } : args;
    void this.call(tool, payload, sessionId).then(async result => {
      if (result && typeof result === 'object' && 'data' in result && 'mime' in result) {
        const artifact = z.object({ mime: z.enum(['image/png', 'video/webm']), data: z.string().max(12 * 1024 * 1024) }).parse(result);
        const folder = resolve(this.output, 'live-captures'); await mkdir(folder, { recursive: true, mode: 0o700 });
        const path = resolve(folder, id + (artifact.mime === 'image/png' ? '.png' : '.webm'));
        await writeFile(path, Buffer.from(artifact.data, 'base64'), { flag: 'wx', mode: 0o600 }); result = { path, mime: artifact.mime };
      }
      this.#jobs.set(id, { status: 'done', result });
    }).catch(error => { this.#jobs.set(id, { status: 'failed', error: error instanceof Error ? error.message : 'Filming failed.' }); });
    return { job_id: id, local: true };
  }
}
