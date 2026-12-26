import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import process from 'node:process';
import { expect, it } from 'vitest';
it('an independent agent creates, edits, saves and reopens a world through MCP stdio', async () => {
  const folder = await mkdtemp(resolve(tmpdir(), 'genvr-mcp-test-'));
  const transport = new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL('../dist/mcp.js', import.meta.url))], env: { GENVR_WORLD_DIR: folder } });
  const client = new Client({ name: 'sdk-test-agent', version: '1' });
  try {
    await client.connect(transport);
    const listed = await client.listTools();
    expect(listed.tools.some(tool => tool.name === 'place_item')).toBe(true);
    expect(listed.tools.some(tool => tool.name === 'genvr_identity')).toBe(true);
    // Reading never needs the owner's OK in a host; everything that can change something does.
    const reads = listed.tools.filter(tool => tool.annotations?.readOnlyHint).map(tool => tool.name);
    expect(reads).toContain('get_film_cast'); expect(reads).toContain('inspect_studio');
    for (const name of ['get_world_summary', 'get_game', 'search_catalog', 'list_library', 'get_resource_controls', 'get_script_api', 'get_scripts', 'get_script_logs', 'list_capture_sessions', 'get_capture']) expect(reads).toContain(name);
    for (const name of ['film_cast', 'film_worlds', 'studio_action', 'place_item', 'place_items', 'remove_items', 'set_script', 'test_script', 'ask_user', 'user_avatar_library', 'avatar_voice']) expect(reads).not.toContain(name);
    expect(new Set(listed.tools.map(tool => tool.name)).size).toBe(listed.tools.length);
    expect(listed.tools.some(tool => tool.name === 'genvr_publish_world')).toBe(false);
    expect((await client.callTool({ name: 'genvr_identity', arguments: {} })).isError).toBe(true);
    const capabilities = await client.callTool({ name: 'get_studio_capabilities', arguments: {} });
    expect(JSON.parse((capabilities.content as Array<{ text: string }>)[0]!.text)).toMatchObject({ liveViewport: false, accountUploads: false });
    const motions = await client.callTool({ name: 'list_avatar_motions', arguments: { category: 'Running', limit: 5 } });
    expect(JSON.parse((motions.content as Array<{ text: string }>)[0]!.text)).toMatchObject({ total: 41, viewportConnected: false });
    const guide = await client.callTool({ name: 'get_avatar_guide', arguments: {} });
    expect(guide.isError).toBeUndefined();
    expect((guide.content as Array<{ text: string }>)[0]!.text).toContain('present_avatar');
    const worldGuide = await client.callTool({ name: 'get_design_guide', arguments: { part: 'workflow' } });
    expect(worldGuide.isError).toBeUndefined();
    expect((worldGuide.content as Array<{ text: string }>)[0]!.text).toContain('Plan the layout');
    expect((await client.callTool({ name: 'get_design_guide', arguments: { part: '../outside' } })).isError).toBe(true);
    for (const [part, word] of [['workflow', 'One item at a time'], ['grid', 'Pillow'], ['draw', 'def outline('], ['brush', 'def finish('], ['quad', 'def skull('], ['soft', 'def heaped('], ['wet', 'def boulder('], ['views', 'ortho_scale'], ['export', 'export_scene.gltf']] as const) {
      expect(JSON.stringify(await client.callTool({ name: 'get_item_guide', arguments: { part } }))).toContain(word);
    }
    expect((await client.callTool({ name: 'get_item_guide', arguments: { part: '../outside' } })).isError).toBe(true);
    expect((await client.callTool({ name: 'create_world', arguments: { style: 'anime' } })).isError).toBe(true);
    const created = await client.callTool({ name: 'create_world', arguments: { title: 'MCP garden' } });
    const id = JSON.parse((created.content as Array<{ text: string }>)[0]!.text).id as string;
    expect((await client.callTool({ name: 'place_item', arguments: { itemId: 'genvr.core.bench', x: 3, z: 4 } })).isError).toBe(false);
    expect((await client.callTool({ name: 'save_world_local', arguments: {} })).isError).toBeUndefined();
    const saved = JSON.parse(await readFile(resolve(folder, id + '.genvr-world'), 'utf8'));
    expect(saved.commands).toHaveLength(1);
    expect((await client.callTool({ name: 'open_world_local', arguments: { id } })).isError).toBeUndefined();
    expect((await client.callTool({ name: 'open_world_local', arguments: { id: '../outside' } })).isError).toBe(true);
  } finally { await client.close(); }
});
