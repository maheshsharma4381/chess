// The built puzzle files (public/puzzles) play through the session: the opponent's moves come from the file, the learner's answers solve it.
import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { Session, type Deps, type Result } from './session.ts';
import { fresh } from '../core/srs.ts';
import { THEMES } from '../content/puzzles.ts';

const flush = () => new Promise(r => setTimeout(r, 0));

describe('built puzzle files', () => {
  for (const theme of THEMES) {
    test(theme, async () => {
      const rows = JSON.parse(readFileSync(`public/puzzles/${theme}.json`, 'utf8')) as [string, string, string, number][];
      // Enough for every strength: each theme reaches the strongest players.
      expect(rows.length).toBeGreaterThan(300);
      expect(new Set(rows.map(r => r[0])).size).toBe(rows.length);
      expect(rows.at(-1)![3]).toBeGreaterThan(2300);
      for (const [id, fen, moves, rating] of rows.filter((_, i) => i % 80 === 0)) {
        const results: Result[] = [];
        const deps: Deps = {
          engine: { async analyse(f) { const m = new Chess(f).moves({ verbose: true })[0]; return m ? [{ cp: 0, pv: [m.lan] }] : []; }, stop() {} },
          state: { ...fresh(), ready: true, greeted: true }, save() {}, changed() {}, async speak() {}, stopSpeech() {},
          done: r => { results.push(r); }, leave() {}, wait: async () => {}, now: () => 0, random: () => 0, setTimer: () => () => {}
        };
        const s = new Session(deps);
        const list = moves.split(' ');
        await s.begin({ mode: 'puzzle', puzzle: { id, fen, moves: list, rating, theme } });
        for (let i = 1; i < list.length; i += 2) { await s.play(list[i]!.slice(0, 2), list[i]!.slice(2, 4), list[i]![4] ?? 'q'); await flush(); }
        await flush();
        expect(results[0], `${theme} ${id}`).toMatchObject({ kind: 'puzzle', solved: true });
      }
    });
  }
});
