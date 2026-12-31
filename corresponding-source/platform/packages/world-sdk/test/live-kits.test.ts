import { readFileSync } from 'node:fs';
import { test, expect } from 'vitest';

const file = (name: string) => readFileSync(new URL('../studio/live/kits/' + name, import.meta.url));
const catalog = JSON.parse(file('catalog.json').toString()) as {id:string;group:string}[];
test('all local sets have two named formats and a complete manifest', () => {
  expect(catalog).toHaveLength(65);
  expect(new Set(catalog.map(k => k.id)).size).toBe(65);
  for (const {id,group} of catalog) {
    const m = JSON.parse(file(id + '/manifest.json').toString());
    expect(m.id).toBe(id);
    expect(m.group && m.collection).toBe(group);
    expect(m.names.ar && m.names.en).toBeTruthy();
    expect(m.scenes).toEqual(expect.arrayContaining(['Live','Starting','Ending','Break','Guest','Privacy']));
    expect(m.events.question && m.events.poll && m.events.follow && m.events.goal).toBeTruthy();
    expect(m.cover).toBe(m.set.wide);
    for(const mode of ['wide','tall']){
      expect(Object.keys(m.layouts[mode]).length).toBeGreaterThan(0);
      const image=file(id+'/'+m.set[mode]);
      expect(image.subarray(8,12).toString()).toBe('WEBP');
      expect(image.length).toBeLessThan(400000);
    }
  }
  expect(file('frame.html').toString()).toContain("connect-src 'none'");
});
