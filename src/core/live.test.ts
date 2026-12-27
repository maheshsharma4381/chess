import { describe, expect, it } from 'vitest';
import { activityText, busy, OFF_BOARD } from './live.ts';
import { t } from '../content/i18n/index.ts';
import type { LiveState } from '../cloud/Cloud.ts';

const tr = (p: string, v?: Record<string, string | number | undefined>) => t('hi', p, v);
const live = (activity: string, over: Partial<LiveState> = {}): LiveState => ({ profileId: 'p', activity, fen: 'x', last: null, slips: 0, side: 'w', friend: false, ...over });

describe('the live activity line', () => {
  it('a game against the coach, puzzles, a lesson, the fun games', () => {
    expect(activityText(live('game:14'), tr, 'hi')).toBe('कोच से गेम, चाल 14');
    expect(activityText(live('puzzles:8'), tr, 'hi')).toBe('पहेलियाँ · 8 हल');
    expect(activityText(live('lesson:rook'), tr, 'hi')).toBe('सबक: रूक');
    expect(activityText(live('fun'), tr, 'hi')).toBe('खेल का मैदान');
  });
  it('a friend game says only that, and carries no board', () => {
    const s = live('friend', { friend: true, fen: null });
    expect(activityText(s, tr, 'hi')).toBe('दोस्त से गेम');
    expect(s.fen).toBeNull();
  });
  it('in the app but off the board: only that, and no board', () => {
    expect(OFF_BOARD).toEqual({ activity: 'app', fen: null, last: null, slips: 0, side: null, friend: false });
    expect(activityText({ profileId: 'p', ...OFF_BOARD }, tr, 'hi')).toBe('ऐप में हैं');
    expect(busy({ profileId: 'p', ...OFF_BOARD })).toBe(false);
    expect(busy(live('game:3'))).toBe(true);
    expect(busy(live('friend', { friend: true, fen: null }))).toBe(true);
    expect(busy(undefined)).toBe(false);
  });
});
