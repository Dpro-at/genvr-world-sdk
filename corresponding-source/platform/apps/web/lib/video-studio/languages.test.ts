import { expect, it } from 'vitest';
import { FILM_LANGUAGES } from '@genvr/contracts';
import { VOICES } from './dubbing';
import { SUBTITLE_LANGUAGES } from './subtitles';

it('offers the same languages and free voices when a film starts as the Studio has', () => {
  expect(FILM_LANGUAGES.map((l) => l.code)).toEqual(SUBTITLE_LANGUAGES.map((l) => l.code));
  expect(FILM_LANGUAGES.filter((l) => l.voice).map((l) => l.code).sort()).toEqual(Object.keys(VOICES).sort());
});
