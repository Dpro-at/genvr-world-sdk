import { describe, expect, it } from 'vitest';
import { baseLanguage, voiceTab, voiceTabs, voiceLanguages } from './voice-picker';
import type { StudioVoice } from './studio-host';

const voices: StudioVoice[] = [
  { id: 'a', name: 'Atlas', language: 'ar', ready: false },
  { id: 'b', name: 'Cairo', language: 'ar-EG', ready: true },
  { id: 'c', name: 'Luna', language: 'en', ready: false },
  { id: 'd', name: 'Hans', language: 'de_DE', ready: true },
  { id: 'e', name: 'Nameless', ready: false },
];

describe('voice picker (A16c/A16d)', () => {
  it('reads the base language whatever the region', () => {
    expect(baseLanguage('ar-EG')).toBe('ar'); expect(baseLanguage('de_DE')).toBe('de'); expect(baseLanguage(' EN ')).toBe('en'); expect(baseLanguage(undefined)).toBe('');
  });
  it('shows only voices in the chosen language, split into mine and ready', () => {
    const { mine, ready } = voiceTabs(voices, 'ar', '');
    expect(mine.map(v => v.id)).toEqual(['a']); expect(ready.map(v => v.id)).toEqual(['b']);
  });
  it('shows every voice for all languages, also one without a language', () => {
    const { mine, ready, examples } = voiceTabs(voices, 'all', '');
    expect([...mine, ...ready, ...examples]).toHaveLength(5);
  });
  it('searches inside the chosen language', () => {
    expect(voiceTabs(voices, 'ar', 'cai').ready.map(v => v.id)).toEqual(['b']);
    expect(voiceTabs(voices, 'ar', 'luna').mine).toEqual([]);
    expect(voiceTabs(voices, 'all', 'german').ready.map(v => v.id)).toEqual(['d']);
  });
  it('lists only languages that have voices, with counts', () => {
    expect(voiceLanguages(voices)).toEqual([['ar', 2], ['en', 1], ['de', 1]]); // sorted by name: Arabic, English, German
  });
  it('puts each voice in one tab by its kind: Mine, Ready or Examples (A16d)', () => {
    const kinds: StudioVoice[] = [
      { id: 'm', name: 'My copy', ready: false, kind: 'mine' },
      { id: 'r', name: 'Atlas', ready: true, kind: 'ready' },
      { id: 'x', name: 'Arabic example', ready: true, kind: 'example' },
      { id: 'old', name: 'Older host', ready: true },
    ];
    const tabs = voiceTabs(kinds, 'all', '');
    expect(tabs.mine.map(v => v.id)).toEqual(['m']); expect(tabs.ready.map(v => v.id)).toEqual(['r', 'old']); expect(tabs.examples.map(v => v.id)).toEqual(['x']);
    expect(voiceTab({ id: 'n', name: 'n', ready: false })).toBe('mine');
  });
});
