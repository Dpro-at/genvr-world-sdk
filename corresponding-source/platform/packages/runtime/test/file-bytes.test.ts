import { afterEach, describe, expect, it, vi } from 'vitest';
import { fileBytes } from '../src/file-bytes';

afterEach(() => vi.unstubAllGlobals());
describe('the bytes of a package file', () => {
  it('reads a file saved in the world without any request', async () => {
    const fetch = vi.fn(() => Promise.reject(new Error('refused by the page')));
    vi.stubGlobal('fetch', fetch);
    expect([...new Uint8Array(await fileBytes('data:model/gltf-binary;base64,AAH/'))]).toEqual([0, 1, 255]);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('requests every other file and says when it is refused', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(url === '/a.glb' ? new Uint8Array([7]) : null, { status: url === '/a.glb' ? 200 : 404 })));
    expect([...new Uint8Array(await fileBytes('/a.glb'))]).toEqual([7]);
    await expect(fileBytes('/b.glb')).rejects.toThrow(/404/);
  });
});
