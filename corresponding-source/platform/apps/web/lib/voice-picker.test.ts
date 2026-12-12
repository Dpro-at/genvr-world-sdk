import { describe, expect, it } from 'vitest';
import { baseLanguage, voiceGroups, voiceLanguages } from './voice-picker';
import type { StudioVoice } from './studio-host';

const voices: StudioVoice[] = [
  { id: 'a', name: 'Atlas', language: 'ar', ready: false },
  { id: 'b', name: 'Cairo', language: 'ar-EG', ready: true },
  { id: 'c', name: 'Luna', language: 'en', ready: false },
  { id: 'd', name: 'Hans', language: 'de_DE', ready: true },
  { id: 'e', name: 'Nameless', ready: false },
];

describe('voice picker (A16c)', () => {
  it('reads the base language whatever the region', () => {
    expect(baseLanguage('ar-EG')).toBe('ar'); expect(baseLanguage('de_DE')).toBe('de'); expect(baseLanguage(' EN ')).toBe('en'); expect(baseLanguage(undefined)).toBe('');
  });
  it('shows only voices in the chosen language, split into mine and ready', () => {
    const { mine, ready } = voiceGroups(voices, 'ar', '');
    expect(mine.map(v => v.id)).toEqual(['a']); expect(ready.map(v => v.id)).toEqual(['b']);
  });
  it('shows every voice for all languages, also one without a language', () => {
    const { mine, ready } = voiceGroups(voices, 'all', '');
    expect([...mine, ...ready]).toHaveLength(5);
  });
  it('searches inside the chosen language', () => {
    expect(voiceGroups(voices, 'ar', 'cai').ready.map(v => v.id)).toEqual(['b']);
    expect(voiceGroups(voices, 'ar', 'luna').mine).toEqual([]);
    expect(voiceGroups(voices, 'all', 'german').ready.map(v => v.id)).toEqual(['d']);
  });
  it('lists only languages that have voices, with counts', () => {
    expect(voiceLanguages(voices)).toEqual([['ar', 2], ['en', 1], ['de', 1]]); // sorted by name: Arabic, English, German
  });
});
