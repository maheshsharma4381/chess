import { describe, expect, it } from 'vitest';
import { fresh } from './srs.ts';
import { baseline, dueDay, dueLabel, hwProgress, knownTarget, nudged, visibleToStudent, type CoachHw } from './homework.ts';

const D = 20000; // a Friday (1970-01-01 was a Thursday)
const hw = (over: Partial<CoachHw> = {}): CoachHw => ({ id: 'h1', classId: 'c1', profileId: null, kind: 'puzzles', target: 'fork', count: 10, due: D + 1, given: 1000, ...over });

describe('coach homework', () => {
  it('due days: tomorrow, the next Friday (a week on a Friday), next week', () => {
    expect(dueDay('tomorrow', D)).toBe(D + 1);
    expect(dueDay('friday', D - 2)).toBe(D);
    expect(dueDay('friday', D)).toBe(D + 7);
    expect(dueDay('week', D)).toBe(D + 7);
  });
  it('the baseline is taken once: a second fetch does not reset it', () => {
    const s = fresh();
    s.tally = { theme: { fork: 4 }, lessonAt: {}, coachGames: 0 };
    const a = baseline(s, hw(), 5000);
    s.tally.theme.fork = 6;
    const b = baseline(s, hw(), 9000);
    expect(b).toEqual(a);
    expect(b).toEqual({ at: 5000, solved: 4, games: 0 });
  });
  it('puzzles count from the baseline, capped at the count', () => {
    const s = fresh();
    s.tally = { theme: { fork: 4 }, lessonAt: {}, coachGames: 0 };
    baseline(s, hw(), 5000);
    s.tally.theme.fork = 9;
    expect(hwProgress(s, hw())).toEqual({ done: 5, total: 10, complete: false });
    s.tally.theme.fork = 30;
    expect(hwProgress(s, hw())).toEqual({ done: 10, total: 10, complete: true });
  });
  it('an old profile with no tally starts at nothing done', () => {
    const s = fresh();
    expect(hwProgress(s, hw())).toEqual({ done: 0, total: 10, complete: false });
  });
  it('a lesson counts only when finished after the baseline', () => {
    const s = fresh();
    const h = hw({ kind: 'lesson', target: 'rook', count: 1 });
    s.tally = { theme: {}, lessonAt: { rook: 4000 }, coachGames: 0 };
    baseline(s, h, 5000);
    expect(hwProgress(s, h).complete).toBe(false);
    s.tally.lessonAt.rook = 6000;
    expect(hwProgress(s, h)).toEqual({ done: 1, total: 1, complete: true });
  });
  it('a game counts when one more coach game is finished', () => {
    const s = fresh();
    const h = hw({ kind: 'game', target: '1', count: 1 });
    s.tally = { theme: {}, lessonAt: {}, coachGames: 3 };
    baseline(s, h, 5000);
    expect(hwProgress(s, h).done).toBe(0);
    s.tally.coachGames = 4;
    expect(hwProgress(s, h).complete).toBe(true);
  });
  it('due labels and how long a late homework stays on "आज"', () => {
    expect(dueLabel(D, D)).toEqual({ key: 'today' });
    expect(dueLabel(D + 1, D)).toEqual({ key: 'tomorrow' });
    expect(dueLabel(D + 4, D)).toEqual({ key: 'day', day: D + 4 });
    expect(dueLabel(D - 2, D)).toEqual({ key: 'late', n: 2 });
    const s = fresh();
    expect(visibleToStudent(hw({ due: D - 7 }), s, D)).toBe(true);
    expect(visibleToStudent(hw({ due: D - 8 }), s, D)).toBe(false);
  });
  it('only homework the app knows reaches the child: a real lesson, a puzzle theme, or a game with the coach', () => {
    expect(knownTarget(hw({ kind: 'lesson', target: 'rook' }))).toBe(true);
    expect(knownTarget(hw({ kind: 'lesson', target: 'call-me' }))).toBe(false);
    expect(knownTarget(hw({ kind: 'puzzles', target: 'fork' }))).toBe(true);
    expect(knownTarget(hw({ kind: 'puzzles', target: 'visit-my-site' }))).toBe(false);
    expect(knownTarget(hw({ kind: 'game', target: 'coach' }))).toBe(true);
    expect(knownTarget(hw({ kind: 'game', target: 'other' }))).toBe(false);
    expect(visibleToStudent(hw({ kind: 'lesson', target: 'call-me' }), fresh(), D)).toBe(false);
  });
  it('a reminder names only homework the app knows, never a made-up target', () => {
    const list = [hw({ id: 'ok', kind: 'lesson', target: 'rook' }), hw({ id: 'bad', kind: 'lesson', target: 'WhatsApp-9876543210' })];
    expect(nudged(list, 'ok')?.id).toBe('ok');
    expect(nudged(list, 'bad')).toBeUndefined();
    expect(nudged(list, 'gone')).toBeUndefined();
  });
});
