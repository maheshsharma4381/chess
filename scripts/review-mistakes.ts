// Writes docs/review/mistakes-50.md (and .json, for scripts/review-packet.ts): the coach's real answers to 50 real mistakes, for a chess coach to check (PRD 14, Phase 2).
// The mistakes are the blunders that start Lichess puzzles (CC0): moves[0] of each puzzle is the move that lost.
// Run after build-puzzles:  node scripts/review-mistakes.ts
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { nodeEngine } from '../src/engine/node.ts';
import { judge, uciMove, win } from '../src/core/judge.ts';
import { facts } from '../src/core/facts.ts';
import { explain } from '../src/core/explain.ts';
import { t } from '../src/content/i18n/index.ts';
import { THEMES } from '../src/content/puzzles.ts';

const PER_THEME = 5, WANT = 50;
type Row = [string, string, string, number];
const engine = nodeEngine();
const out: string[] = [];
const cards: object[] = [];
let n = 0;

const words = (lang: 'hi' | 'en', fs: ReturnType<typeof facts>, prefer: 'threat' | 'bestMove') => ({
  ask: `${t(lang, 'coach.takeBack')} ${explain(fs, lang, 'ask', prefer).text}`,
  say: explain(fs, lang, 'say', prefer).text
});

for (const theme of THEMES) {
  const rows = JSON.parse(readFileSync(new URL(`../public/puzzles/${theme}.json`, import.meta.url), 'utf8')) as Row[];
  let got = 0;
  for (let i = 0; i < rows.length && got < PER_THEME && n < WANT; i += Math.max(1, Math.floor(rows.length / 20))) {
    const [id, fen, moves] = rows[i]!;
    const blunder = moves.split(' ')[0]!;
    const g = new Chess(fen);
    const before = await engine.analyse(fen, { lines: 3, ms: 1500 });
    const m = g.move(uciMove(blunder));
    const after = g.isGameOver() ? null : await engine.analyse(g.fen(), { lines: 1, ms: 1000 });
    const j = judge(before, m.lan, after);
    if (j.kind !== 'danger' && j.kind !== 'missed') continue;
    const best = new Chess(fen).move(uciMove(before[0]!.pv[0]!));
    const parts = fen.split(' '), ply = (Number(parts[5]) - 1) * 2 + (parts[1] === 'b' ? 1 : 0);
    const fs = facts({ fen, move: m.lan, before, after, ply });
    const prefer = j.kind === 'danger' ? 'threat' : 'bestMove';
    const hi = words('hi', fs, prefer), en = words('en', fs, prefer);
    n++; got++;
    cards.push({ n, theme, id, fen, played: m.san, best: best.san, from: m.from, to: m.to, bestFrom: best.from, bestTo: best.to,
      before: Math.round(win(before[0]!)), after: Math.round(j.now), kind: j.kind, facts: fs.map(f => f.id), hi, en });
    out.push(`## ${n}. ${theme} (Lichess puzzle ${id})

- Position (${new Chess(fen).turn() === 'w' ? 'White' : 'Black'} to move): https://lichess.org/analysis/${fen.replace(/ /g, '_')}
- Played: **${m.san}** · Engine best: **${best.san}** · Winning chance ${Math.round(win(before[0]!))}% → ${Math.round(j.now)}% (${j.kind})
- Facts found: ${fs.map(f => f.id).join(', ') || 'none'}

| | Hindi | English |
|---|---|---|
| First try (question) | ${hi.ask} | ${en.ask} |
| After the arrow (reason) | ${hi.say} | ${en.say} |

Reviewer: right? ☐ yes ☐ no · useful? ☐ yes ☐ no · note: ______
`);
    console.log(n, theme, m.san, '→', best.san, fs.map(f => f.id).join(','));
  }
}
engine.quit();
mkdirSync(new URL('../docs/review/', import.meta.url), { recursive: true });
writeFileSync(new URL('../docs/review/mistakes-50.md', import.meta.url), `# The coach's answers to ${n} mistakes

For the reviewing chess coach (PRD section 14, Phase 2). Each mistake is a real blunder from a Lichess game (the move that starts a Lichess puzzle).
The words below are exactly what the app says, made from facts the engine and the board checks found. Nothing is written by hand.

Pass mark: at least 45 of 50 right and useful, and none wrong.
"Right" means the chess in the sentence is true. "Useful" means it helps a child of 8 to 14 see the idea.
Open the link to see the position on Lichess.

${out.join('\n')}`);
writeFileSync(new URL('../docs/review/mistakes-50.json', import.meta.url), JSON.stringify(cards, null, 1) + '\n');
console.log(`wrote ${n} mistakes`);
