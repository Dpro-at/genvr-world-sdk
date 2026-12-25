import { expect, it } from 'vitest';
import { FilmCastArgs } from '../src/film-cast';

it('names several main characters and gives them their looks in one call', () => {
  expect(FilmCastArgs.parse({ operation: 'main', main_characters: [{ cast: 'a', name: 'Mira', character: 'user.x' }, { cast: 'b', character: 'user.y' }] }).operation).toBe('main');
  expect(FilmCastArgs.safeParse({ operation: 'main', main_characters: [{ cast: 'a' }] }).success).toBe(false);
  expect(FilmCastArgs.safeParse({ operation: 'main', main_characters: [] }).success).toBe(false);
  expect(FilmCastArgs.safeParse({ operation: 'characters' }).success).toBe(false);
});
