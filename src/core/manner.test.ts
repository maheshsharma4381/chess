// Every row of PRD 8.8: fires, does not fire, cooldown.
import { describe, test, expect } from 'vitest';
import { fresh, onMove, onIdle, words, goodMove, BREAK_MS, type MoveSignal } from './manner.ts';

const ok = (ms = 5000, extra: Partial<MoveSignal> = {}): MoveSignal => ({ ms, slip: false, ...extra });
const slip = (ms = 5000, extra: Partial<MoveSignal> = {}): MoveSignal => ({ ms, slip: true, ...extra });
const T0 = 1_000_000;
function run(moves: MoveSignal[], s = fresh(T0), now = T0) { return moves.map(m => onMove(s, m, now)); }

describe('slow_down: 3 fast moves with a slip among them', () => {
  test('fires', () => expect(run([ok(900), ok(800), slip(700)]).at(-1)).toBe('slow_down'));
  test('does not fire when one move was slow, or no slip', () => {
    expect(run([ok(900), ok(3000), slip(700)]).at(-1)).toBeNull();
    expect(run([ok(900), ok(800), ok(700)]).at(-1)).toBeNull();
  });
  test('lesson moves and recaptures do not count', () => {
    expect(run([ok(900, { lesson: true }), ok(800), slip(700)]).at(-1)).toBeNull();
    expect(run([ok(900, { recapture: true }), ok(800), slip(700)]).at(-1)).toBeNull();
  });
  test('cooldown: not again within 5 moves', () => {
    const r = run([ok(900), ok(800), slip(700), ok(900), slip(800), ok(700)]);
    expect(r.filter(x => x === 'slow_down').length).toBe(1);
  });
});

describe('show_differently: the same fact twice', () => {
  test('fires on the second time', () => expect(run([slip(5000, { fact: 'hangs' }), ok(), ok(), ok(), ok(), slip(5000, { fact: 'hangs' })]).at(-1)).toBe('show_differently'));
  test('does not fire for two different facts', () => expect(run([slip(5000, { fact: 'hangs' }), slip(5000, { fact: 'allowsFork' })]).at(-1)).toBeNull());
  test('cooldown', () => {
    const s = fresh(T0);
    run([ok(900), ok(800), slip(700)], s); // slow_down fires at move 3
    expect(run([slip(5000, { fact: 'hangs' }), slip(5000, { fact: 'hangs' })], s).at(-1)).toBeNull();
  });
});

describe('encourage: 3 slips in the last 4 moves', () => {
  test('fires', () => expect(run([slip(), ok(), slip(), slip()]).at(-1)).toBe('encourage'));
  test('does not fire with 2 slips in 4', () => expect(run([slip(), ok(), ok(), slip()]).at(-1)).toBeNull());
  test('comes before slow_down when both fire', () => expect(run([slip(900), slip(800), slip(700)]).at(-1)).toBe('encourage'));
  test('cooldown', () => expect(run([slip(), slip(), slip(), slip(), slip(), slip()]).filter(x => x === 'encourage').length).toBe(1));
  test('points only to a real good move', () => {
    const s = fresh(T0);
    run([ok(5000, { san: 'Nf3' }), ok(5000, { san: 'Bxf7+', great: true }), ok(5000, { san: 'h3' })], s);
    expect(goodMove(s)).toBe('Bxf7+');
    expect(goodMove(fresh(T0))).toBeNull();
  });
});

describe('offer_hint: 60 seconds without a move', () => {
  test('fires once', () => {
    const s = fresh(T0);
    expect(onIdle(s, 61_000)).toBe('offer_hint');
    expect(onIdle(s, 120_000)).toBeNull();
  });
  test('does not fire before 60 seconds', () => expect(onIdle(fresh(T0), 59_000)).toBeNull());
  test('cooldown after another change', () => {
    const s = fresh(T0);
    run([ok(900), ok(800), slip(700)], s);
    expect(onIdle(s, 61_000)).toBeNull();
  });
});

describe('ease: the learner says "I can\'t do it"', () => {
  test('always answered, even in cooldown', () => {
    const s = fresh(T0);
    run([ok(900), ok(800), slip(700)], s);
    expect(words(s)).toBe('ease');
  });
  test('starts a cooldown for other changes', () => {
    const s = fresh(T0); words(s);
    expect(run([slip(), slip(), slip()], s).at(-1)).toBeNull();
  });
  test('does not fire from moves alone', () => expect(run([slip(), ok(), ok()]).includes('ease')).toBe(false));
});

describe('break: 30 minutes without a break', () => {
  test('fires once after 30 minutes', () => {
    const s = fresh(T0);
    expect(onMove(s, ok(), T0 + BREAK_MS)).toBe('break');
    for (let i = 0; i < 6; i++) onMove(s, ok(), T0 + BREAK_MS + i);
    expect(s.breakDone).toBe(true);
  });
  test('does not fire before 30 minutes', () => expect(onMove(fresh(T0), ok(), T0 + BREAK_MS - 1)).toBeNull());
  test('cooldown', () => {
    const s = fresh(T0);
    run([ok(900), ok(800), slip(700)], s);
    expect(onMove(s, ok(), T0 + BREAK_MS)).toBeNull();
  });
});

describe('stretch: 5 good moves in a row', () => {
  test('fires', () => expect(run([ok(), ok(), ok(), ok(), ok()]).at(-1)).toBe('stretch'));
  test('does not fire with a slip among them, or for lesson moves', () => {
    expect(run([ok(), ok(), slip(), ok(), ok()]).at(-1)).toBeNull();
    expect(run([ok(), ok(), ok(5000, { lesson: true }), ok(), ok()]).at(-1)).toBeNull();
  });
  test('cooldown', () => expect(run(Array.from({ length: 9 }, () => ok())).filter(x => x === 'stretch').length).toBe(1));
});

test('nothing in the state names a feeling, and it is plain data for one game', () => {
  const s = fresh(T0); run([slip(), slip(), slip()], s);
  expect(JSON.stringify(s)).not.toMatch(/upset|sad|angry|careless|attention|feel/i);
});
