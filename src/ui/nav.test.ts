import { test, expect } from 'vitest';
import { afterDelete, backFrom, tabOf, TABS } from './nav.ts';

test('back: home exits, tabs go home, board returns to its tab', () => {
  expect(backFrom('home', 'home')).toBeNull();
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
test('four tabs', () => expect(TABS).toEqual(['home', 'learn', 'play', 'profile']));
test('puzzles live under Play', () => { expect(tabOf('puzzles')).toBe('play'); expect(backFrom('puzzles', 'home')).toBe('play'); });
test('the notebook lives under Me', () => { expect(tabOf('notebook')).toBe('profile'); expect(backFrom('notebook', 'home')).toBe('profile'); });
test('wrap lives under Today', () => { expect(tabOf('wrap')).toBe('home'); expect(backFrom('wrap', 'home')).toBe('home'); });
test('the games page lives under Learn', () => { expect(tabOf('games')).toBe('learn'); expect(backFrom('games', 'home')).toBe('learn'); });
test('the ladder lives under Play, a coach under the ladder', () => { expect(tabOf('ladder-coach')).toBe('play'); expect(backFrom('ladder-coach', 'home')).toBe('ladder'); expect(backFrom('ladder', 'home')).toBe('play'); });
test('the coach test goes back to Play', () => { expect(backFrom('trial', 'home')).toBe('play'); });
