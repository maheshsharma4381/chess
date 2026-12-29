import { expect, test } from 'vitest';
import { Chess } from 'chess.js';
import { demoFrames, DEMO, STOP_FRAME } from './demo.ts';

test('the demo game is legal, and so are the refutation and the better move', () => {
  const g = new Chess();
  for (const m of DEMO.line) g.move(m);
  const bad = new Chess(g.fen());
  bad.move(DEMO.slip);
  expect(bad.move(DEMO.reply).captured).toBe('n');
  expect(() => g.move(DEMO.better)).not.toThrow();
});

test('the reason comes from a computed fact, in the chosen language, in two sentences at most', () => {
  const hi = demoFrames('hi')[STOP_FRAME]!, en = demoFrames('en')[STOP_FRAME]!;
  expect(hi.say).toContain('h4 पर आपका घोड़ा');
  expect(en.say).toContain('your knight on h4');
  for (const l of ['hi', 'en'] as const) for (const f of demoFrames(l)) expect(f.say.split(/[.?!।]\s/).filter(Boolean).length).toBeLessThanOrEqual(2);
  expect(hi.arrow?.slice(0, 2)).toEqual(['d8', 'h4']);
});

test('the slip is taken back and the better move is played', () => {
  const fs = demoFrames('en'), last = fs.at(-1)!;
  const on = (f: typeof last, sq: string) => f.pieces.find(p => p.sq === sq)?.k;
  expect(on(fs[STOP_FRAME]!, 'h4')).toBe('wn');
  expect(on(last, 'h4')).toBeUndefined();
  expect(on(last, 'f3')).toBe('wn');
  expect(on(last, 'd4')).toBe('wp');
  // The same piece keeps its id through every frame, so it slides instead of jumping.
  for (const f of fs) expect(f.pieces.map(p => p.id)).toEqual(fs[0]!.pieces.map(p => p.id));
});
