import { describe, expect, it } from 'vitest';
import { coachLine } from './coachLine.ts';
import { raw } from '../content/i18n/index.ts';

const base = { caption: '', mood: 'idle' as const, busy: false, over: false, friend: false, turn: 'w' as const };

describe('coachLine: what the bubble under the board says', () => {
  it('shows what the coach last said', () => {
    expect(coachLine({ ...base, caption: 'e4 अच्छी चाल है।' })).toEqual({ text: 'e4 अच्छी चाल है।' });
  });
  it('with nothing said, tells the player it is their move', () => {
    expect(coachLine(base)).toEqual({ key: 'ui.coach.yourMove' });
  });
  it('says it is thinking while the coach thinks', () => {
    expect(coachLine({ ...base, mood: 'think' })).toEqual({ key: 'ui.coach.thinking' });
  });
  it('says it is thinking while the board waits for the coach', () => {
    expect(coachLine({ ...base, busy: true })).toEqual({ key: 'ui.coach.thinking' });
  });
  it('in a friend game names the side to move, not "your move"', () => {
    expect(coachLine({ ...base, friend: true, turn: 'b' })).toEqual({ key: 'ui.coach.blackMove' });
    expect(coachLine({ ...base, friend: true, turn: 'w', busy: true })).toEqual({ key: 'ui.coach.whiteMove' });
  });
  it('says nothing more once the game is over', () => {
    expect(coachLine({ ...base, over: true, busy: true })).toEqual({ text: '' });
  });
  it('every bubble and button word exists in Hindi and English', () => {
    for (const lang of ['hi', 'en'] as const) {
      for (const k of ['yourMove', 'thinking', 'whiteMove', 'blackMove', 'speak', 'type', 'face']) {
        expect(typeof raw(lang, 'ui.coach.' + k), `${lang} ${k}`).toBe('string');
      }
    }
  });
});
