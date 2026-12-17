import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// three keeps one shadow node and shadow render target per light for all renderers. A second renderer
// drawing the stage scene (for the saved picture) made the live stage destroy its own shadow textures,
// which then logged a GPU validation error every frame. The stage must draw everything with one renderer.
describe('character stage renderer', () => {
  it('draws the saved picture with the stage renderer, never a second one', () => {
    const source = readFileSync(new URL('../../src/character/character-stage.ts', import.meta.url), 'utf8');
    expect(source.match(/new\s+WebGPURenderer\s*\(/g) ?? []).toHaveLength(1);
    const capture = source.slice(source.indexOf('async capturePreview('), source.indexOf('setEnvironment(next)'));
    expect(capture).toContain('renderer.render(scene,camera)');
    expect(capture).toContain("backend==='WebGL'");
  });
});
