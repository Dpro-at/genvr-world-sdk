import { GenvrPublicationTools } from './publication-tools.js';
import { callLiveStudio } from './live-studio.js';
import { LiveStudioClient, LIVE_TOOLS } from './mcp-live.js';
import { FILMING_TOOLS, isFilmingTool, callFilmingTool } from './mcp-filming.js';
import { listAvatarMotions } from './mcp-avatar-catalog.js';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { mkdir, readFile, realpath, rename, writeFile, stat } from 'node:fs/promises';
import { resolve, dirname, sep } from 'node:path';
import process from 'node:process';
import { Id, AVAILABLE_WORLD_STYLES, MOTION_LAB_KINDS, MotionLabOperation } from '@genvr/contracts';
import { TOOL_DEFINITIONS, TOOL_ARGS } from '@genvr/assistant';
import { WorldSession, SDK_VERSION } from './session.js';
import { PICTURE_BYTES, PlacePictureFile, SHEET_BYTES, toBase64, tooLarge } from './pictures.js';

const root = resolve(process.env.GENVR_WORLD_DIR ?? '.genvr-worlds');
await mkdir(root, { recursive: true });
const realRoot = await realpath(root);
const live = process.env.GENVR_STUDIO_CONNECTION ? new LiveStudioClient(process.env.GENVR_STUDIO_CONNECTION, realRoot) : undefined;
/** Pictures come only from the folder the host names (or the world folder); links that lead out of it are refused. */
async function readPicture(file: string, sheet: boolean): Promise<string> {
  const folder = await realpath(resolve(process.env.GENVR_PICTURE_DIR ?? root)).catch(() => { throw new Error('The picture folder does not exist.'); });
  const path = await realpath(resolve(folder, file)).catch(() => { throw new Error('There is no picture at this path. Give its whole path, or start with the folder of the world inside the picture folder.'); });
  if (!path.startsWith(folder + sep)) throw new Error('The picture must be in the picture folder.');
  const info = await stat(path);
  if (!info.isFile()) throw new Error('This is not a picture file.');
  if (info.size > (sheet ? SHEET_BYTES : PICTURE_BYTES)) throw new Error(tooLarge(sheet));
  return toBase64(await readFile(path));
}
let session: WorldSession | undefined;
const publication = new GenvrPublicationTools({ ...(process.env.GENVR_API_URL ? { apiUrl: process.env.GENVR_API_URL } : {}), ...(process.env.GENVR_WEB_URL ? { webUrl: process.env.GENVR_WEB_URL } : {}), ...(process.env.GENVR_ACCOUNT_TOKEN ? { accessToken: process.env.GENVR_ACCOUNT_TOKEN } : {}), allowMutations: process.env.GENVR_MCP_PUBLICATION === '1' });
const server = new Server({ name: '3d-world-sdk', version: SDK_VERSION }, { capabilities: { tools: {} } });
const GUIDE_PARTS = ['workflow', 'tools', 'sizes', 'games', 'scripts', 'mistakes'] as const;
const ITEM_PARTS = { workflow: 'SKILL.md', grid: 'scripts/grid.py', draw: 'scripts/draw.py', brush: 'scripts/brush.py', quad: 'scripts/quad.py', soft: 'scripts/soft.py', wet: 'scripts/wet.py', views: 'scripts/views.py', export: 'scripts/export.py' } as const;
const localTools = [
  { name: 'get_design_guide', description: 'Read the bundled world-building skill: planning, available tools, distances, game rules, scripts and checks. Call capabilities first to distinguish local SDK features from platform-only tools.', inputSchema: { type: 'object' as const, properties: { part: { type: 'string', enum: [...GUIDE_PARTS], default: 'workflow' } }, additionalProperties: false } },
  { name: 'get_item_guide', description: 'Read the item maker skill: turn a drawing into a 3D item of the Simple style with Blender, one item at a time, compared with its drawing from all sides. The parts grid, draw, brush, quad, soft (clouds, foam), wet (water, stones, wood, grass), views and export are the scripts themselves; save them in one folder and run them with Blender on this computer.', inputSchema: { type: 'object' as const, properties: { part: { type: 'string', enum: Object.keys(ITEM_PARTS), default: 'workflow' } }, additionalProperties: false } },
  { name: 'get_studio_capabilities', description: 'Read actual standalone MCP capabilities and missing live Studio or account connections before attempting editor, filming or upload actions.', inputSchema: { type: 'object' as const, properties: {}, additionalProperties: false } },
  { name: 'list_avatar_motions', description: 'Find named native or operator-supplied motion IDs and facial expressions. Metadata only; catalog availability does not imply a connected viewport.', inputSchema: { type: 'object' as const, properties: { query: { type: 'string', maxLength: 200 }, category: { type: 'string', maxLength: 80 }, offset: { type: 'integer', minimum: 0 }, limit: { type: 'integer', minimum: 1, maximum: 100 } }, additionalProperties: false } },
  { name: 'get_avatar_guide', description: 'Read the SDK avatar presentation skill, capabilities, tool locations and live-host requirements.', inputSchema: { type: 'object' as const, properties: {}, additionalProperties: false } },
  { name: 'create_world', description: 'Create a new local private world. No Genvr account required.', inputSchema: { type: 'object' as const, properties: { title: { type: 'string', maxLength: 60 }, style: { type: 'string', enum: [...AVAILABLE_WORLD_STYLES] } }, additionalProperties: false } },
  { name: 'place_picture', description: 'Put an own drawing or photo from the picture folder into the open world: as a flat standing piece (as "piece": furniture, a plant, a figure on a transparent ground, cut out at its edge) as the surface of a wall, floor or ceiling, once or repeated, or as the whole room (as "room": one 16:9 picture of a room seen straight from the front, transparent where its window is; it becomes a real room with thin walls and a floor to walk on, takes the place of the empty white room and looks exactly like the picture from the view of the wallpaper; 4 MB). With `inRoom` a piece stands inside that room picture and covers the named part of it. PNG, JPEG or WebP, at most 1.5 MB each, 32 in a world. With `drawings` a piece is a figure that moves (a person, a pet): the picture is a sheet of its whole drawings. One step of Undo; move_item and remove_items work on it. People walk through it.', inputSchema: { type: 'object' as const, properties: {
    file: { type: 'string', maxLength: 400, description: 'Path of the picture inside the picture folder; an absolute path must lead into it too.' }, name: { type: 'string', maxLength: 60, description: 'What it shows, e.g. Bookshelf.' },
    as: { type: 'string', enum: ['piece', 'wall', 'floor', 'ceiling', 'room'] }, width: { type: 'number', minimum: 0.05, maximum: 100, description: 'Real width in metres. Not for a piece with inRoom; a room picture is 5.2 wide without it.' }, height: { type: 'number', minimum: 0.05, maximum: 100, description: 'Real height; depth for a floor or ceiling. Leave out to keep the shape of the picture.' },
    inRoom: { type: 'object', description: 'Only for a piece, after a room picture was placed: no width, x or z needed. The piece then covers exactly this part of the room picture.', properties: { box: { type: 'array', items: { type: 'number' }, minItems: 4, maxItems: 4, description: 'Left edge, top edge, width and height as shares of the room picture (0 to 1). Leave out when the picture has the same frame as the room picture.' }, depth: { type: 'number', minimum: -0.3, maximum: 60, description: 'Metres behind the open side: 0 is the front, 3.8 the back wall, 7 the view behind the window. A smaller depth covers a larger one: a person at a table gets 0.1 less than the table. Leave out for something that stands on the floor: its lower edge decides.' } }, additionalProperties: false },
    x: { type: 'number' }, y: { type: 'number', description: 'Height of its lower edge; for a ceiling its underside (needed). Leave out to stand on the floor.' }, z: { type: 'number' },
    faces: { type: 'string', enum: ['north', 'south', 'east', 'west'], default: 'north', description: 'Side it looks at: the open side of the room (north, -z, in a new room). A side wall faces into the room.' },
    repeat: { type: 'number', minimum: 0.05, maximum: 100, description: 'Metres one picture covers before it repeats; only for surfaces.' }, opening: { type: 'object', description: 'A hole in a wall picture for its window or door, in metres: from its left edge as seen from the front, and from its lower edge. Without it the picture covers the window.', properties: { from: { type: 'number', minimum: 0 }, bottom: { type: 'number', minimum: 0 }, width: { type: 'number', minimum: 0.05 }, height: { type: 'number', minimum: 0.05 } }, required: ['from', 'bottom', 'width', 'height'], additionalProperties: false }, drawings: { type: 'object', description: 'Only for a piece: a figure that moves in whole drawings. The picture is one sheet (at most 4 MB) with all drawings in equal cells of a grid, each the complete figure at the same size and place with a little empty margin. Cells count from 0 at the top left, row by row. width and height are those of one drawing.', properties: { columns: { type: 'integer', minimum: 1, maximum: 16 }, rows: { type: 'integer', minimum: 1, maximum: 16 },
      rest: { type: 'array', items: { type: 'integer', minimum: 0 }, maxItems: 600, description: 'Shown between movements, again and again: [0], or a breathing or typing order.' },
      plays: { type: 'array', maxItems: 16, description: 'Movements. One is chosen by chance after each pause, never the same twice in a row. Start and end each with the resting drawing.', items: { type: 'object', properties: { name: { type: 'string', maxLength: 40 }, order: { type: 'array', items: { type: 'integer', minimum: 0 }, minItems: 1, maxItems: 600, description: 'Drawings in order; repeat a number to hold it.' }, release: { type: 'integer', minimum: 0, maximum: 599, description: 'Only for throwing: the place in the order where the thing leaves the hand and the hand is empty.' } }, required: ['name', 'order'], additionalProperties: false } },
      fps: { type: 'number', minimum: 1, maximum: 30, default: 12, description: 'Numbers of an order shown in one second.' }, pause: { type: 'array', items: { type: 'number', minimum: 0, maximum: 600 }, minItems: 2, maxItems: 2, default: [8, 20], description: 'Shortest and longest rest between two movements, in seconds.' } }, required: ['columns', 'rows'], additionalProperties: false }, lit: { type: 'boolean', default: false, description: 'Takes the light and shadows of the world. Off: shows its own painted light.' }, pixels: { type: 'boolean', default: false, description: 'Hard edges, for pixel art.' },
  }, required: ['file', 'name', 'as'], additionalProperties: false } },
  { name: 'save_world_local', description: 'Save the current world in the configured local folder.', inputSchema: { type: 'object' as const, properties: {}, additionalProperties: false } },
  { name: 'open_world_local', description: 'Open a saved world by ID in the configured local folder.', inputSchema: { type: 'object' as const, properties: { id: { type: 'string' } }, required: ['id'], additionalProperties: false } },
  // MOTION-LAB: the Lab area of a motion lab project in the live Studio (same owner gates as the page).
  { name: 'motion_lab', description: 'Motion lab in the live Studio (open a motion lab project first): build a measured course (step, ramp, gap, low wall, window, street with box cars), run the lab robot through it (fixed step + seed), read scores, keep motion versions, make a motion by pose and key frames (pose_new, pose_set joint by joint inside the joint law, key_add, limb_move a hand or foot, pin, pose_mirror, pose_test, pose_save_version), share a version with the GenVR community (share_prepare only prepares; share is owner only and refused for agents; unshare stops sharing). One operation per call; `{ operation: { kind: "commands" } }` lists them. Making a version the best waits for the owner. Read get_motion_lab_guide first.', inputSchema: { type: 'object' as const, properties: { operation: { type: 'object', properties: { kind: { type: 'string', enum: [...MOTION_LAB_KINDS] } }, required: ['kind'] } }, required: ['operation'], additionalProperties: false } },
  { name: 'get_motion_lab_guide', description: 'Read the motion lab skill: course sizes, runs, scores and how they are measured, versions and owner gates.', inputSchema: { type: 'object' as const, properties: {}, additionalProperties: false } },
];
/** Tools that only read. A host may run these without asking; everything else may change something. */
const READ_ONLY_TOOLS: ReadonlySet<string> = new Set(['get_film_cast', 'inspect_studio', 'list_studio_sessions', 'get_avatar_guide', 'get_design_guide', 'get_item_guide', 'get_motion_lab_guide', 'get_studio_capabilities', 'list_avatar_motions', 'get_camera',
  'get_world_summary', 'get_game', 'search_catalog', 'list_library', 'get_resource_controls', 'get_script_api', 'get_scripts', 'get_script_logs', 'list_capture_sessions', 'get_capture']);
server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: [ ...publication.tools(), ...localTools, ...LIVE_TOOLS, ...FILMING_TOOLS,
  // motion_lab is defined above with the live-Studio wording; skip the assistant copy so it is listed once.
  ...TOOL_DEFINITIONS.filter(tool => tool.function.name !== 'motion_lab').map(tool => ({ name: tool.function.name, description: tool.function.description,
    inputSchema: tool.function.parameters as { type: 'object' } })),
].map(tool => READ_ONLY_TOOLS.has(tool.name) ? { ...tool, annotations: { readOnlyHint: true } } : tool) }));
server.setRequestHandler(CallToolRequestSchema, async request => {
  try {
    const args = request.params.arguments ?? {};
    if (publication.handles(request.params.name)) return { content: [{ type: 'text', text: JSON.stringify(await publication.call(request.params.name, args, session)) }] };
    if (request.params.name === 'get_design_guide') {
      const part = args.part ?? 'workflow';
      if (!GUIDE_PARTS.includes(part as typeof GUIDE_PARTS[number]) || Object.keys(args).some(key => key !== 'part')) throw new Error('Choose a supported design guide part.');
      const path = part === 'workflow' ? 'SKILL.md' : `references/${part}.md`;
      return { content: [{ type: 'text', text: await readFile(new URL(`../skills/genvr-world-builder/${path}`, import.meta.url), 'utf8') }] };
    }
    if (request.params.name === 'get_item_guide') {
      const part = String(args.part ?? 'workflow');
      if (!Object.hasOwn(ITEM_PARTS, part) || Object.keys(args).some(key => key !== 'part')) throw new Error('Choose a supported item guide part.');
      return { content: [{ type: 'text', text: await readFile(new URL(`../skills/genvr-item-maker/${ITEM_PARTS[part as keyof typeof ITEM_PARTS]}`, import.meta.url), 'utf8') }] };
    }
    if (request.params.name === 'avatar_voice') { if (!live) throw new Error('Connect a local Studio with GENVR_STUDIO_CONNECTION first.'); return { content: [{type:'text', text:JSON.stringify(await callLiveStudio(live.connection, 'voice', {...TOOL_ARGS.avatar_voice.parse(args), sessionId:live.selected}))}] }; }
    if (isFilmingTool(request.params.name) && live) return { content: [{ type: 'text', text: JSON.stringify(await live.filming(request.params.name, args)) }] };
    if (isFilmingTool(request.params.name)) return await callFilmingTool(request.params.name, args, process.env.GENVR_HOST_MCP_URL, process.env.GENVR_HOST_MCP_TOKEN);
    if (request.params.name === 'get_motion_lab_guide') return { content: [{ type: 'text', text: await readFile(new URL('../skills/genvr-motion-lab/SKILL.md', import.meta.url), 'utf8') }] };
    if (request.params.name === 'motion_lab') {
      if (!live) throw new Error('The motion lab runs in the live Studio: set GENVR_STUDIO_CONNECTION and open a motion lab project.');
      MotionLabOperation.parse((args as { operation?: unknown }).operation);
      return { content: [{ type: 'text', text: JSON.stringify(await live.call('motion_lab', args)) }] };
    }
    let text: string;
    if (LIVE_TOOLS.some(tool => tool.name === request.params.name) || (live && ['user_avatar_library', 'present_avatar', 'share_studio', 'avatar_studio'].includes(request.params.name))) {
      if (!live) throw new Error('Set GENVR_STUDIO_CONNECTION to the connection file printed by genvr-studio.');
      const result = request.params.name === 'list_studio_sessions' ? { sessions: await live.sessions() } : request.params.name === 'select_studio_session' ? await live.select(args) : await live.call(request.params.name, args);
      text = typeof result === 'string' ? result : JSON.stringify(result);
    } else if (request.params.name === 'get_studio_capabilities' && live) {
      const sessions = await live.sessions();
      text = JSON.stringify({ mode: 'live-studio', liveViewport: sessions.length > 0, sessions, avatarPresentation: { executable: sessions.length > 0 }, characterRecipeEditing: { tool: 'avatar_studio', executable: sessions.length > 0, does: 'body, shape, muscle, fat, face, colours, hair, view mode (skeleton, muscles, fat…), expression, play, save, export' }, placePlay: { tool: 'place_play', executable: sessions.length > 0, does: 'view (free 3D or side 2D), side moves, phone screen, devices' }, agentView: { tool: 'view_agent', executable: sessions.length > 0, does: 'the place without tools, seen by the owner or by an agent (eyes, behind)' }, motionLab: { tool: 'motion_lab', executable: sessions.some(row => row.capabilities.motionLab), reason: sessions.some(row => row.capabilities.motionLab) ? undefined : 'Open the motion lab in the Studio (the Lab tab).' }, privateLibrary: sessions.some(row => row.capabilities.privateLibrary), filmingAndVideoEditing: { tools: FILMING_TOOLS.map(tool => tool.name), hostConfigured: true, connectionVerified: sessions.length > 0 }, localFileWorldEditing: true, accountUploads: publication.capabilities().linked, worldPublishing: publication.capabilities().linked, publication: publication.capabilities() });
    } else if (request.params.name === 'get_studio_capabilities') {
      text = JSON.stringify({ mode: 'local-file-session', worldEditing: true, localSave: true, liveViewport: false, avatarPresentation: { schemaAvailable: true, executable: false, reason: 'No live viewport is attached to this standalone process.' }, placePlay: { tool: 'place_play', executable: false, reason: 'Needs a live Studio with the place open (GENVR_STUDIO_CONNECTION).' }, characterRecipeEditing: { tool: 'avatar_studio', executable: false, reason: 'Needs a live Studio with the Avatar tab (GENVR_STUDIO_CONNECTION).' }, motionLab: { tool: 'motion_lab', executable: false, reason: 'Needs a live Studio with a motion lab project open (GENVR_STUDIO_CONNECTION).' }, filmingAndVideoEditing: { availableInStudioUI: true, tools: FILMING_TOOLS.map(tool => tool.name), hostConfigured: Boolean(process.env.GENVR_HOST_MCP_URL && process.env.GENVR_HOST_MCP_TOKEN), connectionVerified: false, reason: 'Uses the established platform filming connection. Configure the host and connect an authorized Studio session.' }, accountUploads: publication.capabilities().linked, worldPublishing: publication.capabilities().linked, publication: publication.capabilities(), motionCatalogConfigured: Boolean(process.env.GENVR_MOTION_CATALOG) });
    } else if (request.params.name === 'list_avatar_motions') {
      text = JSON.stringify(live ? await live.call('list_avatar_motions', args) : await listAvatarMotions(args, process.env.GENVR_MOTION_CATALOG));
    } else if (request.params.name === 'get_avatar_guide') {
      text = await readFile(new URL('../skills/genvr-avatar-presentation/SKILL.md', import.meta.url), 'utf8');
    } else if (request.params.name === 'create_world') {
      if (args.style !== undefined && !AVAILABLE_WORLD_STYLES.includes(args.style as 'blocky')) throw new Error('Choose an available world style: Simple, Realistic or Voxel.');
      session = WorldSession.create({ title: typeof args.title === 'string' ? args.title : 'My world',
        base: { style: { base: (args.style ?? 'blocky') as 'blocky' }, sizeTier: 'small' } });
      text = JSON.stringify({ id: session.export().id });
    } else if (request.params.name === 'place_picture') {
      const { file, ...rest } = PlacePictureFile.parse(args), picture = { ...rest, picture: await readPicture(file, Boolean(rest.drawings) || rest.as === 'room') };
      if (live && !session && (await live.sessions()).length) text = String(await live.call('place_picture', picture));
      else if (session) text = await session.placePicture(picture);
      else throw new Error('Create or open a local world first.');
    } else if (request.params.name === 'open_world_local') {
      const id = Id.parse(args.id); const file = await realpath(resolve(realRoot, id + '.genvr-world'));
      if (dirname(file) !== realRoot) throw new Error('Saved file is outside the world folder.');
      if ((await stat(file)).size > 8 * 1024 * 1024) throw new Error('Saved world exceeds 8 MB.');
      session = new WorldSession(await readFile(file, 'utf8')); text = `Opened ${id}.`;
    } else if (live && !session && Object.hasOwn(TOOL_ARGS, request.params.name) && (await live.sessions()).length) {
      // A place open in the Studio: its own building tools run on it (the Studio keeps undo and checks).
      const result = await live.call(request.params.name, args);
      text = typeof result === 'string' ? result : JSON.stringify(result);
    } else {
      if (!session) throw new Error('Create or open a local world first.');
      if (request.params.name === 'save_world_local') {
        const id = Id.parse(session.export().id), file = resolve(realRoot, id + '.genvr-world');
        const temporary = resolve(realRoot, `${id}.${crypto.randomUUID()}.tmp`);
        await writeFile(temporary, session.serialize(), { flag: 'wx', mode: 0o600 }); await rename(temporary, file);
        text = `Saved ${id}.`;
      } else {
        const result = await session.tool(request.params.name, args);
        return { content: [{ type: 'text', text: result.result }], isError: !result.ok };
      }
    }
    return { content: [{ type: 'text', text }] };
  } catch (e) { return { content: [{ type: 'text', text: e instanceof Error ? e.message : String(e) }], isError: true }; }
});
await server.connect(new StdioServerTransport());
