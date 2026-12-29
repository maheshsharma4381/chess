// Builds the printable review packet for the outside chess coach and Hindi teacher (PRD section 14):
// all 40 lessons, the coach's answers to 50 real mistakes, the goals, and which mistake leads to which lesson, each with a board, the exact app text in Hindi and English,
// and boxes for right / wrong / correction. Writes packet.html and packet.pdf to the folder given (default review-packet/).
// Run after review-mistakes:  node scripts/review-packet.ts [out-folder]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Chess } from 'chess.js';
import { chromium } from 'playwright';
import { t } from '../src/content/i18n/index.ts';
import { LESSON_THEME } from '../src/core/lessons.ts';
import { FAMOUS } from '../src/core/gift.ts';
import { GAMES_N, WEAK_LESSON } from '../src/core/picks.ts';
import { PRACTICE_N } from '../src/core/klass.ts';

type Text = { title: string; steps: string[]; win: string };
type Lesson = { id: string; stage: string; side: 'w' | 'b'; goal: string; fen?: string; best?: string; line?: string[]; text: { hi: Text; en: Text } };
type Words = { ask: string; say: string };
type Mistake = { n: number; theme: string; id: string; fen: string; played: string; best: string; from: string; to: string;
  bestFrom: string; bestTo: string; before: number; after: number; kind: string; facts: string[]; hi: Words; en: Words };

const root = new URL('../', import.meta.url);
const read = (p: string) => readFileSync(new URL(p, root), 'utf8');
const lessons = JSON.parse(read('src/content/lessons.json')) as Lesson[];
const mistakes = JSON.parse(read('docs/review/mistakes-50.json')) as Mistake[];
const out = resolve(process.argv[2] ?? 'review-packet');

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const font = (file: string) => `url(data:font/woff2;base64,${readFileSync(new URL(`node_modules/@fontsource/${file}`, root)).toString('base64')})`;

// The app's own matte pieces: the class rules and the [data-set=matte] variables from pieces.css.
const pieceCss = read('src/ui/pieces.css');
const matte = pieceCss.slice(pieceCss.indexOf('[data-set=matte]'), pieceCss.indexOf('/* matte:end */'));
const pieceRules = pieceCss.split('\n').filter(l => /^\.[wb][kqrbnp]\{/.test(l)).join('\n');

const FILES = 'abcdefgh';
type Arrow = { from: string; to: string; colour: string };

function board(fen: string, flip: boolean, arrows: Arrow[] = []): string {
  const g = new Chess(fen, { skipValidation: true }), cells: string[] = [];
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const file = flip ? 7 - f : f, rank = flip ? r + 1 : 8 - r;
    const sq = `${FILES[file]}${rank}` as Parameters<typeof g.get>[0];
    const p = g.get(sq), light = (file + rank) % 2 === 1;
    const coord = (f === 0 ? `<i class="rk">${rank}</i>` : '') + (r === 7 ? `<i class="fl">${FILES[file]}</i>` : '');
    cells.push(`<div class="sq ${light ? 'l' : 'd'}">${p ? `<span class="pc ${p.color}${p.type}"></span>` : ''}${coord}</div>`);
  }
  const xy = (s: string) => {
    const f = FILES.indexOf(s[0]!), r = Number(s[1]);
    return flip ? [7 - f + 0.5, r - 0.5] : [f + 0.5, 8 - r + 0.5];
  };
  const svg = arrows.map(a => {
    const [x1, y1] = xy(a.from), [x2, y2] = xy(a.to), len = Math.hypot(x2! - x1!, y2! - y1!);
    const ux = (x2! - x1!) / len, uy = (y2! - y1!) / len, ex = x2! - ux * 0.32, ey = y2! - uy * 0.32;
    const head = `${x2! - ux * 0.05},${y2! - uy * 0.05} ${ex - uy * 0.22},${ey + ux * 0.22} ${ex + uy * 0.22},${ey - ux * 0.22}`;
    return `<line x1="${x1}" y1="${y1}" x2="${ex}" y2="${ey}" stroke="${a.colour}" stroke-width=".16" stroke-linecap="round"/><polygon points="${head}" fill="${a.colour}"/>`;
  }).join('');
  return `<div class="board">${cells.join('')}${svg ? `<svg viewBox="0 0 8 8">${svg}</svg>` : ''}</div>`;
}

const check = (what: string) => `<div class="check"><b>${what}</b> <span>☐ सही / right</span> <span>☐ गलत / wrong</span>
  <div class="fix">सुधार / correction: </div></div>`;

const STAGE: Record<string, string> = { basics: 'Basics · शुरुआत', opening: 'Opening · ओपनिंग', middlegame: 'Middlegame · मिडिलगेम', endgame: 'Endgame · एंडगेम' };

function lessonCard(l: Lesson, i: number): string {
  const start = l.fen ?? new Chess().fen();
  let pos = start, answer = '';
  const studentMoves: string[] = [];
  if (l.line) {
    const g = new Chess(start);
    for (const m of l.line) { if (g.turn() === l.side) studentMoves.push(m); g.move(m); }
    pos = g.fen();
    answer = `Moves in order (student plays ${l.side === 'w' ? 'White' : 'Black'}): ${l.line.map((m, k) => k % 2 === (new Chess(start).turn() === l.side ? 0 : 1) ? `<b>${m}</b>` : m).join(' ')}. Board shows the end of the line.`;
  } else {
    const goal: Record<string, string> = { collect: 'Capture all the black pieces.', mate: 'Give checkmate.', queen: 'Make a new queen.', best: 'Find the best move.' };
    answer = `${goal[l.goal] ?? l.goal}${l.best ? ` App's answer: <b>${l.best}</b>.` : ''} ${l.side === 'w' ? 'White' : 'Black'} to move.`;
  }
  const steps = l.text.hi.steps.map((h, k) => `<tr><th>Step ${k + 1}${studentMoves[k] ? `<br><small>${studentMoves[k]}</small>` : ''}</th><td lang="hi">${esc(h)}</td><td>${esc(l.text.en.steps[k] ?? '')}</td></tr>`).join('');
  return `<section class="card">
  <h3><span class="num">L${i + 1}</span> ${esc(l.text.hi.title)} · ${esc(l.text.en.title)} <small>${STAGE[l.stage] ?? l.stage} · id ${l.id}</small></h3>
  <div class="row">${board(pos, l.side === 'b')}<div class="side"><p class="ans">${answer}</p>
  <table><tr><th></th><th>हिंदी</th><th>English</th></tr><tr><th>In the list</th><td lang="hi">${esc(t('hi', 'ideas.' + l.id))}</td><td>${esc(t('en', 'ideas.' + l.id))}</td></tr><tr><th>Clue the day before</th><td lang="hi">${esc(t('hi', 'clues.' + l.id))}</td><td>${esc(t('en', 'clues.' + l.id))}</td></tr>${steps}
  <tr class="win"><th>After the win</th><td lang="hi">${esc(l.text.hi.win)}</td><td>${esc(l.text.en.win)}</td></tr></table></div></div>
  ${check('Chess')}${check('हिंदी')}
</section>`;
}

function mistakeCard(m: Mistake): string {
  const g = new Chess(m.fen), side = g.turn();
  return `<section class="card">
  <h3><span class="num">M${m.n}</span> ${m.theme} <small>Lichess puzzle ${m.id} · ${side === 'w' ? 'White' : 'Black'} to move</small></h3>
  <div class="row">${board(m.fen, side === 'b', [{ from: m.bestFrom, to: m.bestTo, colour: '#2e7d32cc' }, { from: m.from, to: m.to, colour: '#c62828cc' }])}
  <div class="side"><p class="ans">Played <b class="bad">${m.played}</b> (red) · engine best <b class="good">${m.best}</b> (green) · winning chance ${m.before}% → ${m.after}%<br>
  <small>Facts the app found: ${m.facts.join(', ') || 'none'}</small></p>
  <table><tr><th></th><th>हिंदी</th><th>English</th></tr>
  <tr><th>First try<br><small>question</small></th><td lang="hi">${esc(m.hi.ask)}</td><td>${esc(m.en.ask)}</td></tr>
  <tr><th>After the arrow<br><small>reason</small></th><td lang="hi">${esc(m.hi.say)}</td><td>${esc(m.en.say)}</td></tr></table></div></div>
  ${check('Chess')}${check('Useful for a child?')}${check('हिंदी')}
</section>`;
}

// Part C: what the coach says a part is for, which lesson follows a mistake, and the rules for the picks.
const title = (id: string) => { const l = lessons.find(x => x.id === id)!; return `${esc(l.text.hi.title)} · ${esc(l.text.en.title)}`; };
const tick = '<td class="tick">☐ सही ☐ गलत</td><td class="note"></td>';
const pair = (key: string) => `<td lang="hi">${esc(t('hi', key))}</td><td>${esc(t('en', key))}</td>`;
const goals = ['basics', 'opening', 'middlegame', 'endgame', 'stars', 'play'].map(g => `<tr><th>${STAGE[g] ?? (g === 'stars' ? 'सारे सबक होने पर · All lessons done' : 'हर सबक में तीन स्टार पर · Three stars in all')}</th>${pair('ui.route.goals.' + g)}${tick}</tr>`).join('');
const weak = Object.entries(WEAK_LESSON).map(([id, lesson], i) => `<tr><th>C${i + 1}</th>${pair('review.weak.' + id)}<td><b>${title(lesson)}</b></td>${tick}</tr>`).join('');
const themes = lessons.filter(l => LESSON_THEME[l.id]).map(l => `<tr><td><b>${title(l.id)}</b></td><td>${esc(t('hi', 'ui.pzThemes.' + LESSON_THEME[l.id]))} · ${esc(t('en', 'ui.pzThemes.' + LESSON_THEME[l.id]))}</td>${tick}</tr>`).join('');
const RULES: [string, string][] = [
  [`${PRACTICE_N} में से 4 पहेलियाँ पहली बार में सही हों, और वही गलती खेल में न लौटे, तो सबक "पक्का"।`, `A lesson is "firm" when 4 of ${PRACTICE_N} practice puzzles are right first time and the mistake does not come back in games.`],
  [`आखिरी ${GAMES_N} जाँचे खेलों में से 2 में, या सबसे नए खेल में, जो मुख्य गलती हो, पहले उसी का सबक आता है।`, `The main mistake in 2 of the last ${GAMES_N} checked games, or in the newest one, brings its lesson first.`],
  ['उसके बाद खेल के सबसे कमज़ोर हिस्से का सबक आता है, अगर उसमें 85% से कम चालें सही हों।', 'Next comes a lesson from the weakest part of the game, if under 85% of the moves there were good.'],
  ['जो अभी मोहरों की चाल सीख रहा है, उसे फोर्क या पिन जैसे सबक नहीं दिए जाते, चाहे खेल में वह गलती हो।', 'Someone still learning how the pieces move is not sent to forks or pins, whatever happens in their games.'],
  ['जो इसके आगे से शुरू करता है, उसे मोहरों की चाल वाले सबक तभी मिलते हैं जब खेल में उनकी गलती दिखे।', 'Someone who starts later gets the basics lessons only when their games show that mistake.']
];
const famous = FAMOUS.map(id => `<tr><td lang="hi"><b>${esc(t('hi', `famous.${id}.title`))}</b><br>${esc(t('hi', `famous.${id}.line`))}<br>${esc(t('hi', `famous.${id}.after`))}</td><td><b>${esc(t('en', `famous.${id}.title`))}</b><br>${esc(t('en', `famous.${id}.line`))}<br>${esc(t('en', `famous.${id}.after`))}</td>${tick}</tr>`).join('');
const rules = RULES.map(([h, e]) => `<tr><td lang="hi">${h}</td><td>${e}</td>${tick}</tr>`).join('');

const today = new Date().toISOString().slice(0, 10);
const html = `<!DOCTYPE html><html lang="en" data-set="matte"><head><meta charset="utf-8"><title>Chess Coach review packet</title><style>
@font-face{font-family:Mukta;font-weight:400;src:${font('mukta/files/mukta-devanagari-400-normal.woff2')};unicode-range:U+0900-097F,U+1CD0-1CF9,U+200C-200D,U+20A8,U+20B9,U+25CC,U+A830-A839,U+A8E0-A8FF}
@font-face{font-family:Mukta;font-weight:700;src:${font('mukta/files/mukta-devanagari-700-normal.woff2')};unicode-range:U+0900-097F,U+1CD0-1CF9,U+200C-200D,U+20A8,U+20B9,U+25CC,U+A830-A839,U+A8E0-A8FF}
@font-face{font-family:Mukta;font-weight:400;src:${font('mukta/files/mukta-latin-400-normal.woff2')};unicode-range:U+0000-00FF,U+2000-206F,U+2190-21FF}
@font-face{font-family:Mukta;font-weight:700;src:${font('mukta/files/mukta-latin-700-normal.woff2')};unicode-range:U+0000-00FF,U+2000-206F,U+2190-21FF}
${matte}
${pieceRules}
@page{size:A4;margin:12mm 11mm}
*{box-sizing:border-box}
body{font-family:Mukta,'Nirmala UI',sans-serif;font-size:10.5pt;line-height:1.35;color:#1d1a17;margin:0}
h1{font-size:22pt;margin:0 0 4mm} h2{font-size:15pt;margin:0 0 3mm;border-bottom:2px solid #6e9452;padding-bottom:1mm;break-before:page}
h3{font-size:11.5pt;margin:0 0 2mm} h3 small{font-weight:400;color:#6b625a;margin-left:2mm;font-size:8.5pt}
.num{display:inline-block;background:#6e9452;color:#fff;border-radius:3px;padding:0 5px;margin-right:2mm;font-size:9pt}
.card{break-inside:avoid;border:1px solid #cfc7bd;border-radius:4px;padding:3mm;margin:0 0 4mm}
.row{display:flex;gap:4mm;align-items:flex-start}
.side{flex:1;min-width:0}
.board{position:relative;flex:none;width:46mm;height:46mm;display:grid;grid-template:repeat(8,1fr)/repeat(8,1fr);border:1px solid #555}
.sq{position:relative}.sq.l{background:#eeeed6}.sq.d{background:#6e9452}
.pc{position:absolute;inset:0;background-size:100%;background-repeat:no-repeat}
.sq i{position:absolute;font-style:normal;font-size:5pt;line-height:1;color:#333}.rk{left:1px;top:1px}.fl{right:1px;bottom:1px}
.board svg{position:absolute;inset:0;width:100%;height:100%}
.ans{margin:0 0 1.5mm;font-size:9.5pt} .bad{color:#c62828} .good{color:#2e7d32}
table{width:100%;border-collapse:collapse;font-size:9.5pt} th,td{border:1px solid #ddd5cb;padding:1mm 1.5mm;vertical-align:top;text-align:left}
th{background:#f4f0ea;font-weight:700;width:17mm;font-size:8.5pt} tr:first-child th{width:auto} td[lang=hi]{font-size:10.5pt;width:50%}
.win td{background:#f3f7ee}
.check{display:flex;gap:4mm;align-items:baseline;margin-top:1.5mm;font-size:9pt} .check b{width:30mm}
.fix{flex:1;border-bottom:1px solid #999;min-height:5mm;color:#6b625a}
.cover p,.cover li{font-size:11pt} .cover ul{padding-left:5mm}
.wide{margin:0 0 5mm} .wide tr{break-inside:avoid} .wide th{width:auto} .wide td[lang=hi]{width:auto} .tick{white-space:nowrap} .note{width:38mm} .free{height:45mm;border:1px solid #999;border-radius:4px}
.lead{font-size:12pt;color:#4a433c}
</style></head><body>
<section class="cover">
<h1>Chess Coach: review packet</h1>
<p class="lead">For the reviewing chess coach and the Hindi teacher. Printed ${today}.</p>
<p>Chess Coach is a chess app for children (8 to 14) and adults in India. A computer program speaks to the student in Hindi or English.
This packet holds <b>every word the app says</b> in its ${lessons.length} lessons, and its answers to ${mistakes.length} real mistakes. Nothing here was written for the packet; it is copied out of the app.</p>
<h3>How to check (जाँच कैसे करें)</h3>
<ul lang="hi">
<li><b>शतरंज कोच:</b> हर कार्ड में देखिए कि शतरंज की बात सही है या नहीं, और <i>सही</i> या <i>गलत</i> पर निशान लगाइए। गलत हो तो <i>सुधार</i> में सही बात लिखिए।</li>
<li><b>Part A</b> में ${lessons.length} सबक हैं, <b>Part B</b> में ${mistakes.length} असली गलतियों पर कोच के जवाब, और <b>Part C</b> में यह कि किस गलती पर कौन सा सबक आता है।</li>
<li>समय कम हो, तो पहले <b>Part C</b> और <b>Part B</b> देखिए।</li>
</ul>
<ul>
<li><b>Chess coach:</b> for each card, tick <i>सही / right</i> if the chess in the sentence is true, or <i>गलत / wrong</i> if anything in it is false. For the mistakes, also tick whether it would help a child of 8 to 14 see the idea.</li>
<li><b>Hindi teacher:</b> read only the हिंदी column. Is it simple, polite (आप), and natural when spoken aloud? Write a better sentence under <i>सुधार / correction</i>.</li>
<li>The board shows the position from the side the student plays. Small letters and numbers on the edge name the squares.</li>
<li>Mistakes: the <span class="bad">red arrow</span> is the move a real player made (from a Lichess game); the <span class="good">green arrow</span> is the engine's best move.</li>
</ul>
<h3>Pass mark</h3>
<p>Lessons: every lesson right. Mistakes: at least 45 of 50 right and useful, and <b>none wrong</b>.</p>
<p>Reviewer name: ______________________ &nbsp; Date: ____________ &nbsp; Signature: ______________________</p>
</section>
<h2>Part A · The ${lessons.length} lessons (सबक)</h2>
${lessons.map(lessonCard).join('\n')}
<h2>Part B · The coach's answers to ${mistakes.length} real mistakes (गलतियाँ)</h2>
${mistakes.map(mistakeCard).join('\n')}
<h2>Part C · Goals, and which lesson comes when (लक्ष्य, और कब कौन सा सबक)</h2>
<h3>1. लक्ष्य · What the coach says each part is for</h3>
<table class="wide"><tr><th>हिस्सा / part</th><th>हिंदी</th><th>English</th><th>जाँच</th><th>सुधार / correction</th></tr>${goals}</table>
<h3>2. गलती → सबक · Which lesson follows a mistake</h3>
<p class="ans">जब यह गलती खेलों में दिखे, तो क्या यही सबक सबसे सही है? नहीं, तो कौन सा? · When the games show this mistake, is this the best lesson for it? If not, which one?</p>
<table class="wide"><tr><th></th><th>कोच की सलाह</th><th>The coach's advice</th><th>सबक / lesson</th><th>जाँच</th><th>सुधार / correction</th></tr>${weak}</table>
<h3>3. सबक → पहेलियाँ · The puzzles that practise each lesson</h3>
<table class="wide"><tr><th>सबक / lesson</th><th>पहेलियाँ / puzzles</th><th>जाँच</th><th>सुधार / correction</th></tr>${themes}</table>
<h3>4. नियम · The rules</h3>
<table class="wide"><tr><th>हिंदी</th><th>English</th><th>जाँच</th><th>सुधार / correction</th></tr>${rules}</table>
<h3>5. मशहूर खेल · Famous games: are the names, years and stories right?</h3>
<table class="wide"><tr><th>हिंदी</th><th>English</th><th>जाँच</th><th>सुधार / correction</th></tr>${famous}</table>
<h3>6. कोई और बात · Anything else</h3>
<p class="ans">कौन सा सबक छूट गया है? अच्छे खिलाड़ियों के लिए आगे क्या जोड़ें? · Which lesson is missing? What should come next for strong players?</p>
<div class="free"></div>
</body></html>`;

mkdirSync(out, { recursive: true });
const htmlPath = resolve(out, 'packet.html');
writeFileSync(htmlPath, html);
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
await page.goto(pathToFileURL(htmlPath).href);
await page.evaluate(() => document.fonts.ready);
await page.pdf({ path: resolve(out, 'packet.pdf'), format: 'A4', printBackground: true, preferCSSPageSize: true,
  displayHeaderFooter: true, headerTemplate: '<span></span>',
  footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#777">Chess Coach review packet · page <span class="pageNumber"></span> of <span class="totalPages"></span></div>' });
await browser.close();
console.log(`wrote ${htmlPath} and packet.pdf: ${lessons.length} lessons, ${mistakes.length} mistakes`);
