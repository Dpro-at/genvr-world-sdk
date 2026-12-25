import { expect, it } from 'vitest';
import { chooseFilmVoice, type VoiceLibrary } from './dubbing';

const library: VoiceLibrary = {
  models: [{ id: 'chatterbox', languages: ['ar', 'de', 'tr'], installed: true }, { id: 'supertonic-3', languages: ['ar', 'tr', 'it'], installed: true }, { id: 'missing', languages: ['ur'], installed: false }],
  voices: [
    { id: 'mine', name: 'Mine', language: 'ar', model: 'chatterbox', authorization: 'owner' },
    { id: 'supertonic-m1', name: 'Supertonic · M1', language: 'ar', model: 'supertonic-3', authorization: 'built-in' },
    { id: 'gone', name: 'Gone', language: 'ur', model: 'missing', authorization: 'built-in' },
  ],
};
const who = (lang: string, wish = {}) => { const voice = chooseFilmVoice(lang, library, wish); return voice && voice !== 'free' ? voice.id : voice; };

it('uses the voice asked for, and only when its engine is here and speaks the language', () => {
  expect(who('de', { asked: 'mine' })).toBe('mine');
  expect(who('it', { asked: 'mine' })).toBeNull();
  expect(who('ur', { asked: 'gone' })).toBeNull();
});
it('prefers the cast, then the chosen voice, then the free voice', () => {
  expect(who('ar', { cast: ['supertonic-m1'], selected: 'mine' })).toBe('supertonic-m1');
  expect(who('ar', { selected: 'mine' })).toBe('mine');
  expect(who('ar')).toBe('free');
});
it('speaks languages without a free voice with an installed engine, never with one that is not here', () => {
  expect(who('it')).toBe('supertonic-m1');
  expect(who('tr')).toBe('supertonic-m1');
  expect(who('ur')).toBeNull();
  expect(chooseFilmVoice('tr', { voices: [], models: [] })).toBeNull();
});
