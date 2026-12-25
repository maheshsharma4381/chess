import { test, expect } from 'vitest';
import { afterDelete, backFrom, tabOf } from './nav.ts';

test('back: home exits, tabs go home, board returns to its tab', () => {
  expect(backFrom('home', 'home')).toBeNull();
  expect(backFrom('puzzles', 'home')).toBe('home');
  expect(backFrom('board', 'play')).toBe('play');
  expect(backFrom('openings', 'home')).toBe('learn');
  expect(backFrom('licences', 'home')).toBe('prefs');
});
test('back: the other pages, and the welcome flow exits', () => {
  expect(backFrom('prefs', 'home')).toBe('profile');
  expect(backFrom('privacy', 'home')).toBe('prefs');
  expect(backFrom('result', 'play')).toBe('home');
  expect(backFrom('welcome', 'home')).toBeNull();
});
test('sub pages light their parent tab', () => {
  expect(tabOf('prefs')).toBe('profile'); expect(tabOf('openings')).toBe('learn'); expect(tabOf('board')).toBeNull();
});
test('after deleting a profile, switch to a remaining one, or start fresh', () => {
  const p = (id: string) => ({ id, name: id, avatar: { piece: 'n', colour: 'gold' } as const });
  expect(afterDelete([p('a'), p('b')], 'a', 'a')).toBe('b');
  expect(afterDelete([p('a'), p('b')], 'b', 'a')).toBe('a');
  expect(afterDelete([p('a')], 'a', 'a')).toBeNull();
});
test('game review goes back to where it was opened, and lights no tab', () => {
  expect(backFrom('review', 'home', 'profile')).toBe('profile');
  expect(backFrom('review', 'play', 'result')).toBe('result');
  expect(tabOf('review')).toBeNull();
});
