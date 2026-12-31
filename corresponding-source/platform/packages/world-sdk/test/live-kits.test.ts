import { readFileSync } from 'node:fs';
import { test, expect } from 'vitest';

const file = (name: string) => readFileSync(new URL('../studio/live/kits/' + name, import.meta.url));
const catalog = JSON.parse(file('catalog.json').toString()) as { id: string; group: string }[];
test('all local sets have two named formats and a complete manifest', () => {
  expect(catalog).toHaveLength(65);
  expect(new Set(catalog.map((k) => k.id)).size).toBe(65);
  for (const { id, group } of catalog) {
    const m = JSON.parse(file(id + '/manifest.json').toString());
    expect(m.id).toBe(id);
    expect(m.group && m.collection).toBe(group);
    expect(m.names.ar && m.names.en).toBeTruthy();
    expect(m.scenes).toEqual(expect.arrayContaining(['Live', 'Starting', 'Ending', 'Break', 'Guest', 'Privacy']));
    expect(m.events.question && m.events.poll && m.events.follow && m.events.goal).toBeTruthy();
    expect(m.cover).toBe(m.set.wide);
    for (const mode of ['wide', 'tall']) {
      expect(Object.keys(m.layouts[mode]).length).toBeGreaterThan(0);
      const image = file(id + '/' + m.set[mode]);
      expect(image.subarray(8, 12).toString()).toBe('WEBP');
      expect(image.length).toBeLessThan(400000);
    }
  }
  expect(file('frame.html').toString()).toContain("connect-src 'none'");
});

import { LiveRequest } from '../src/live-actions.js';
import { FILMING_ARGS } from '../src/mcp-filming.js';
test('Live actions have a strict local vocabulary and use the shared Studio transport', () => {
  const target = { place_id: 'exp-1234567890abcdef', session_id: '630dfe51-fe31-4557-a3f5-cc92129304b4' };
  for (const operation of [
    { kind: 'live_list' },
    { kind: 'live_open', kit: 'voxel' },
    { kind: 'live_text', language: 'ar', field: 'title', text: 'Hi' },
    { kind: 'live_scene', scene: 'Guest' },
    { kind: 'live_event', event: 'poll' },
  ]) {
    expect(LiveRequest.parse(FILMING_ARGS.studio_action.parse({ ...target, operation })).operation).toEqual(operation);
  }
  for (const operation of [
    { kind: 'live_open', kit: '../x' },
    { kind: 'live_event', event: 'send' },
    { kind: 'live_scene', scene: 'Studio' },
    { kind: 'live_text', language: 'en', field: 'title', text: ' ' },
    { kind: 'live_list', url: 'outside' },
  ]) {
    expect(LiveRequest.safeParse({ operation }).success).toBe(false);
  }
});

import { readLiveRecord } from '../src/live-store.js';
test('Saved kits reject corrupt or oversized host data before opening a preview', () => {
  const value = {
    id: '630dfe51-fe31-4557-a3f5-cc92129304b4',
    kit: 'voxel',
    name: 'Test',
    design: {
      lang: 'en',
      mode: 'wide',
      sources: {},
      typeSize: 0,
      alignment: 'center',
      ink: '',
      scene: 'Live',
      shape: 'Auto',
      hidden: [],
      hideCamera: false,
      hideTicker: false,
      texts: { ar: {}, en: { title: 'Hello' } },
      camera: '',
      guest: '',
      backdrop: '',
      program: '',
    },
  };
  expect(readLiveRecord(value)).toEqual(value);
  expect(() => readLiveRecord({ ...value, design: { ...value.design, guest: 'https://example.invalid' } })).toThrow();
  expect(() => readLiveRecord({ ...value, design: null })).toThrow();
  expect(() => readLiveRecord({ ...value, name: 'x'.repeat(16 * 1024 * 1024) })).toThrow('16 MB');
});

test('all 130 layouts leave the local label strip clear', () => {
  for (const { id } of catalog)
    for (const mode of ['wide', 'tall']) {
      const [x, y, w, h] = JSON.parse(file(id + '/manifest.json').toString()).platformStrip[mode];
      const map = JSON.parse(file(id + '/manifest.json').toString()).layouts[mode];
      for (const [key, [a, b, c, d]] of Object.entries(map) as [string, [number, number, number, number]][])
        {
 expect(x>=24&&w>=860&&h===56&&y>=24&&y+h<=(mode==='wide'?1056:1700)).toBe(true);
 expect(mode==='wide'?Math.round((b+d)*Math.min(1,(y-8)/Math.max(...Object.values(map).map((v:any)=>v[1]+v[3]))))<=y-8:b>=y+h,id+mode+key).toBe(true);
 }
    }
});
test('source, platform and OBS operations reject arbitrary inputs', () => {
  for (const operation of [
    { kind: 'live_obs', action: 'start' },
    { kind: 'live_obs', action: 'unmute' },
    { kind: 'live_source', slot: 'camera', picture: 'file:' },
    { kind: 'live_platforms', platforms: { custom: 'somewhere' } },
  ])
    expect(LiveRequest.safeParse({ operation }).success).toBe(false);
});
