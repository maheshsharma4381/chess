// Board wali screen: khel, awaaz, Stockfish aur AI teacher.
import { Chess } from './chess.js';
import { win, phase, judge, pickReply, toSan, pieceName, LINES, LESSONS, intent } from './coach.js';
import { save, finishLesson, finishGame, countMove, addSlip, grade, due } from './store.js';
const $ = i => document.getElementById(i), wait = ms => new Promise(r => setTimeout(r, ms));
let S, onDone, onLeave, onStart, onLang;
export function setup(o) { ({ S, onDone, onLeave, onStart, onLang } = o); document.documentElement.lang = S.lang; }
let g = new Chess(), side = 'w', mode = 'free', opts = {}, active = false, after = false, lesson = null, step = 0, tries = 0, hints = 0, slips = 0, fixed = 0, seenSlips = [], seen = 'opening';
let sel = null, busy = true, last = [], bad = [], arrow = null, pre = null, run = 0, chat = [];

// Stockfish: ek waqt mein ek sawal
const eng = new Worker('engine.js'); let onLine = null, chain = Promise.resolve();
eng.onmessage = e => onLine?.(String(e.data)); eng.postMessage('uci');
function analyse(fen, n = 3, ms = 400) {
  const job = () => new Promise(res => {
    const out = [];
    onLine = l => {
      const m = l.match(/multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)/);
      if (m && !/bound/.test(l)) out[m[1] - 1] = { [m[2]]: +m[3], pv: m[4].trim().split(' ') };
      if (l.startsWith('bestmove')) { onLine = null; res(out.filter(Boolean)); }
    };
    eng.postMessage('setoption name MultiPV value ' + n);
    eng.postMessage('position fen ' + fen); eng.postMessage('go movetime ' + ms);
  });
  return chain = chain.then(job, job);
}

// Awaaz
const can = {}; let listening = false, sayId = 0;
for (const n of ['tts', 'dictation', 'sample']) window.claude?.use?.(n).then(v => { can[n] = v; if (n === 'dictation' && v) wireMic(v); }, () => {});
const mood = s => document.body.dataset.s = s;
const showText = () => $('cap').classList.remove('quiet');
export async function say(text) {
  const id = ++sayId; $('cap').textContent = text; if (S.captions) showText(); if (listening) return;
  mood('talk');
  try {
    if (can.tts && S.voice !== 'free') await can.tts.speak(text, { rate: S.rate, ...(LINES[S.lang] ? { language: S.lang } : {}) });
    else {
      const v = window.speechSynthesis?.getVoices().find(v => v.lang.toLowerCase().startsWith(S.lang));
      if (!v) throw 0;
      speechSynthesis.cancel();
      await new Promise((ok, no) => { const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = v.lang; u.rate = S.rate; u.onend = ok; u.onerror = e => /cancel|interrupt/.test(e.error) ? ok() : no(e); speechSynthesis.speak(u); setTimeout(ok, 30000); });
    }
  } catch (e) { if (id === sayId && e?.code !== 'busy') { showText(); await wait(Math.min(6000, 1200 + text.length * 35)); } }
  if (id === sayId && !listening) mood('idle');
}
export function hush() { sayId++; try { can.tts?.stop(); speechSynthesis?.cancel(); } catch {} }
async function line(key, a) {
  const pick = v => typeof v === 'function' ? v(a) : Array.isArray(v) ? v[Math.random() * v.length | 0] : v;
  const text = LINES[S.lang] ? pick(LINES[S.lang][key]) : await translate(pick(LINES.en[key]));
  return say(text);
}
async function translate(t) {
  try { return (await can.sample(`Translate for a chess student, natural spoken style, into the language with code "${S.lang}". Reply with the translation only:\n${t}`)).text; } catch { return t; }
}
export const lessonText = (o, i) => { const t = (o[S.lang] || o.en); const s = i == null ? t : t[i]; return LINES[S.lang] ? s : translate(s); };

let heard = '', quiet;
function wireMic(d) {
  const later = () => { clearTimeout(quiet); quiet = setTimeout(() => endMic(), 1500); };
  d.onPartial(({ text }) => { if (listening && text) later(); });
  d.onFinal(({ text }) => { heard += ' ' + text; if (listening) later(); });
  d.onState(({ state }) => { if (state === 'idle' && listening) endMic(); });
}
function openMic() {
  if (!can.dictation) return typeBox();
  hush(); heard = ''; listening = true; mood('hear'); $('tools').hidden = false;
  can.dictation.start().catch(e => { listening = false; clearTimeout(quiet); $('tools').hidden = true; mood('idle'); if (e?.code === 'not_granted') can.dictation = null; if (e?.code !== 'dismissed') typeBox(); });
  clearTimeout(quiet); quiet = setTimeout(endMic, 9000);
}
async function endMic() {
  if (!listening) return; listening = false; $('tools').hidden = true; clearTimeout(quiet); mood('think');
  try { await can.dictation.stop(); } catch {}
  const t = heard.trim(); t ? hear(t) : line('unheard');
}
function typeBox() { hush(); $('ask').hidden = false; $('tools').hidden = false; $('cap').hidden = true; $('txt').focus(); }
function closeBox() { $('ask').hidden = true; $('tools').hidden = true; $('cap').hidden = false; }
$('ask').onsubmit = e => { e.preventDefault(); const t = $('txt').value.trim(); $('txt').value = ''; closeBox(); if (t) hear(t); };

// Board
const files = 'abcdefgh';
const all = () => { const o = []; for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) o.push(side === 'w' ? files[f] + (8 - r) : files[7 - f] + (r + 1)); return o; };
const xy = s => { const i = all().indexOf(s); return [i % 8 + .5, (i / 8 | 0) + .5]; };
function draw(moved) {
  const moves = sel ? g.moves({ square: sel, verbose: true }) : [], keep = document.activeElement?.dataset?.s;
  $('board').replaceChildren(...all().map((s, i) => {
    const b = document.createElement('button'), p = g.get(s), m = moves.find(m => m.to === s); b.dataset.s = s;
    b.className = 'q' + ((files.indexOf(s[0]) + +s[1]) % 2 ? ' d' : '') + (last.includes(s) ? ' last' : '') + (sel === s ? ' sel' : '') + (bad.includes(s) ? ' bad' : '') + (m ? ' to' + (m.captured ? ' cap' : '') : '');
    b.setAttribute('aria-label', s + (p ? ' ' + (p.color === 'w' ? 'white ' : 'black ') + pieceName(p.type, 'en') : ''));
    if (p) { const e = document.createElement('i'); e.className = p.color + p.type; b.append(e); }
    if (i > 55) b.insertAdjacentHTML('beforeend', `<span class="f">${s[0]}</span>`);
    if (i % 8 === 0) b.insertAdjacentHTML('beforeend', `<span class="r">${s[1]}</span>`);
    return b;
  }));
  if (keep) at(keep)?.focus();
  $('arrow').innerHTML = arrow ? (([x, y], [X, Y]) => {
    const l = Math.hypot(X - x, Y - y), u = (X - x) / l, v = (Y - y) / l, a = X - u * .38, b = Y - v * .38;
    return `<g fill="#2f9e6e" stroke="#2f9e6e" opacity=".88"><line x1="${x}" y1="${y}" x2="${a}" y2="${b}" stroke-width=".17"/><path stroke="none" d="M${X} ${Y}L${a - v * .24} ${b + u * .24}L${a + v * .24} ${b - u * .24}z"/></g>`;
  })(xy(arrow[0]), xy(arrow[1])) : '';
  if (moved && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    const [x, y] = xy(moved[0]), [X, Y] = xy(moved[1]), e = at(moved[1])?.querySelector('i');
    if (e) { e.parentNode.style.zIndex = 3; e.animate([{ transform: `translate(${(x - X) * 100}%,${(y - Y) * 100}%)` }, { transform: 'none' }], { duration: 230, easing: 'ease-out' }); }
  }
}
const at = s => $('board').querySelector(`[data-s=${s}]`);
const mine = s => { const p = g.get(s); return p && p.color === side; };
let drag = null;
function choose(s) {
  if (busy) return;
  if (sel && sel !== s && g.moves({ square: sel, verbose: true }).some(m => m.to === s)) { const f = sel; sel = null; return play(f, s); }
  sel = mine(s) && sel !== s ? s : null; bad = []; draw();
}
$('board').addEventListener('pointerdown', e => {
  const s = e.target.closest('.q')?.dataset.s; if (!s || busy) return;
  if (mine(s)) { const was = sel === s; sel = s; bad = []; draw(); drag = { s, was, x: e.clientX, y: e.clientY, el: at(s).querySelector('i') }; } else choose(s);
});
addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.hypot(dx, dy) > 6) drag.go = 1; if (drag.go) { drag.el.parentNode.style.zIndex = 4; drag.el.style.transform = `translate(${dx}px,${dy}px)`; } });
addEventListener('pointerup', e => {
  if (!drag) return; const d = drag; drag = null;
  if (!d.go) { if (d.was) { sel = null; draw(); } return; }
  const r = $('board').getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8);
  const t = x >= 0 && x < 8 && y >= 0 && y < 8 ? all()[y * 8 + x] : d.s;
  if (t !== d.s && g.moves({ square: d.s, verbose: true }).some(m => m.to === t)) { sel = null; play(d.s, t, 'q', true); } else draw();
});
addEventListener('pointercancel', () => { if (drag) { drag = null; draw(); } });
$('board').addEventListener('click', e => { if (e.detail === 0) { const s = e.target.closest('.q')?.dataset.s; if (s) choose(s); } });
addEventListener('keydown', e => {
  if (e.target === $('txt')) { if (e.key === 'Escape') closeBox(); return; }
  if (active && e.key === 'Escape') return leave();
  if ($('tools').contains(e.target)) return;
  if (!active) return;
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) listening ? endMic() : openMic(); }
  const i = all().indexOf(document.activeElement?.dataset?.s), k = { ArrowUp: -8, ArrowDown: 8, ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (k) { e.preventDefault(); at(all()[i < 0 ? 52 : Math.max(0, Math.min(63, i + k))]).focus(); }
});
document.addEventListener('click', e => {
  if (!active || $('stage').contains(e.target) || $('tools').contains(e.target)) return;
  listening ? endMic() : openMic();
});

// Khel aur sikhana
const prep = () => { pre = g.isGameOver() || goal() === 'collect' ? null : analyse(g.fen(), 3, 600); };
const lineMoves = () => mode !== 'fix' && lesson?.line?.split(' ');
const goal = () => mode === 'fix' ? null : lesson?.goal;
const clean = s => s.replace(/[+#]/, '');
const quietly = (key, a) => S.talk === 'less' ? null : line(key, a);
function setLang(l) { S.lang = l; save(S); document.documentElement.lang = l; onLang(); }
function yourTurn() { busy = false; tries = hints = 0; if (mode === 'free') { S.game = { pgn: g.pgn(), side }; save(S); } prep(); draw(); }
const theirs = () => { const f = g.fen().split(' '); f[1] = side; f[3] = '-'; g = new Chess(f.join(' '), { skipValidation: true }); };

async function play(from, to, promotion = 'q', dragged) {
  if (busy) return; busy = true; hush(); arrow = null; bad = [];
  const id = run, before = pre, fen0 = g.fen(); let m;
  try { m = g.move({ from, to, promotion }); } catch { busy = false; draw(); return; }
  last = [from, to]; draw(dragged ? null : [from, to]);
  if (goal() === 'collect') {
    theirs();
    const b = g.fen().split(' ')[0], pawn = opts.id === 'pawn';
    if (!/p/.test(b) && (!pawn || /Q/.test(b))) return complete();
    busy = false; return;
  }
  const book = lineMoves();
  if (book && step < book.length) {
    const ok = clean(m.san) === book[step]; countMove(S, 'opening', !ok); save(S);
    if (ok) { step++; return reply(id); }
    const want = new Chess(fen0).move(book[step]); slips++; await wait(500); if (id !== run) return;
    g.undo(); last = []; arrow = [want.from, want.to]; busy = false; draw();
    return line('detour', { piece: pieceName(want.piece, S.lang), to: want.to });
  }
  mood('think');
  const lines = await before; if (id !== run) return;
  const over = g.isGameOver(), after = over || lines[0].pv[0] === m.lan ? null : await analyse(g.fen(), 1, 450);
  if (id !== run) return; mood('idle');
  let j = judge(lines, m.lan, after);
  if (over) j = { kind: !g.isCheckmate() && win(lines[0]) > 65 ? 'missed' : 'ok' };
  if (goal() === 'best' && clean(m.san) !== clean(lesson.best)) j = { kind: j.kind === 'danger' ? 'danger' : 'missed' };
  const slip = j.kind === 'danger' || j.kind === 'missed';
  if (tries === 0) {
    countMove(S, phase(fen0, new Chess(fen0).moveNumber() * 2), slip);
    if (mode === 'fix') { grade(S, opts.fen, !slip); if (!slip) { fixed++; } }
    else if (slip) {
      const x = { fen: fen0, played: [m.from, m.to], best: [lines[0].pv[0].slice(0, 2), lines[0].pv[0].slice(2, 4)] };
      slips++; seenSlips.push(x); if (mode === 'free') addSlip(S, x);
    }
    save(S);
  }
  if (slip && tries < 3) return mistake(j, m, lines, after, fen0);
  if (mode === 'fix') { busy = true; await line('fixed'); if (id === run) nextFix(); return; }
  if (goal() === 'best' || (goal() === 'mate' && g.isCheckmate()) || (goal() === 'queen' && (g.isCheckmate() || m.promotion === 'q'))) return complete();
  if (over) return finish();
  if (j.kind === 'great') quietly('great');
  reply(id);
}
async function mistake(j, m, lines, after, fen0) {
  const id = run, best = new Chess(fen0).move({ from: lines[0].pv[0].slice(0, 2), to: lines[0].pv[0].slice(2, 4), promotion: lines[0].pv[0][4] });
  tries++; let threat = null;
  if (after) threat = new Chess(g.fen()).move({ from: after[0].pv[0].slice(0, 2), to: after[0].pv[0].slice(2, 4), promotion: after[0].pv[0][4] });
  if (j.kind === 'danger' && threat) bad = [threat.to]; draw();
  let talk;
  if (tries === 1) talk = line(j.kind === 'danger' && threat ? 'danger' : 'missed', { sq: threat?.to, cap: threat?.captured && pieceName(threat.captured, S.lang) });
  else if (tries === 2) talk = line('hint', { piece: pieceName(best.piece, S.lang), from: best.from });
  await wait(1500); if (id !== run) return;
  g.undo(); last = []; bad = []; if (tries > 2) arrow = [best.from, best.to]; busy = false; draw();
  if (tries > 2) {
    talk = explain(`The student tried ${m.san} and two other moves, all weaker. An arrow now shows ${best.san}. In at most 3 short sentences explain the idea behind ${best.san}: what it does, and what the opponent wanted. Engine line: ${toSan(fen0, lines[0].pv).join(' ')}.`)
      .then(t => t ? say(t) : line('show', { piece: pieceName(best.piece, S.lang), to: best.to }));
  }
  return talk;
}
async function reply(id) {
  const book = lineMoves(); await wait(450); if (id !== run) return;
  let m;
  if (book && step < book.length) { m = g.move(book[step]); step++; }
  else if (book && !after) return complete();
  else if (g.turn() !== side) {
    const ls = await analyse(g.fen(), 4, 400); if (id !== run) return;
    const u = pickReply(ls, lesson?.fen ? 3 : S.level); m = g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
  }
  if (m) { last = [m.from, m.to]; draw([m.from, m.to]); }
  if (g.isGameOver()) return finish();
  if (book && step >= book.length && !after) return complete();
  yourTurn(); teach();
}
function teach() {
  const book = lineMoves();
  if (book && step < book.length) {
    if (opts.recall) return line('recall', { n: step > 1 });
    const w = new Chess(g.fen()).move(book[step]); arrow = [w.from, w.to]; draw();
    return Promise.resolve(lessonText(lesson, lesson.side === 'w' ? step / 2 : (step - 1) / 2)).then(say);
  }
  if (lesson?.fen || S.talk === 'less') return;
  const p = phase(g.fen(), g.history().length);
  if (p !== seen) {
    seen = p; if (p === 'opening') return;
    const fen = g.fen();
    line(p).then(async () => { if (g.fen() !== fen) return; const t = await explain(`The ${p} has just begun. In at most 3 short sentences name one concrete plan for the student here: which piece to improve, which square or weakness to aim at, and what you, the opponent, want to do.`); if (t && g.fen() === fen) say(t); });
  }
}
// Lesson poora: coach baat samjhata hai, phir result screen
async function complete() {
  busy = true; arrow = null; draw(); mood('idle'); const id = run, stars = finishLesson(S, opts.id, slips); save(S);
  const text = await lessonText(lesson.line ? lesson.end : lesson.win); if (id !== run) return;
  const w = say(text); await Promise.race([w, wait(1400)]); if (id !== run) return;
  close(); onDone({ kind: 'lesson', id: opts.id, recall: opts.recall, stars, slips, text, fen: g.fen(), side });
}
async function finish() {
  busy = true; arrow = null; draw(); mood('idle'); const id = run;
  const won = g.isCheckmate() ? g.turn() !== side : null, key = won === null ? 'draw' : won ? 'youWin' : 'iWin';
  if (mode === 'free' && !opts.id) { finishGame(S); save(S); }
  line(key); await wait(1800); if (id !== run) return;
  close(); onDone({ kind: 'game', id: opts.id, won, slips: seenSlips, fen: g.fen(), side });
}
function nextFix() { const n = due(S)[0]; if (n) return begin({ mode: 'fix', fen: n.fen, more: true }); close(); onDone({ kind: 'fix', fixed }); }
function close() { active = false; run++; listening = false; try { can.dictation?.stop?.()?.catch?.(() => {}); } catch {} clearTimeout(quiet); closeBox(); mood('idle'); }
export function stop() { if (active) { hush(); close(); } }
const leave = () => { stop(); onLeave(); };
export const session = () => active ? opts : null;

// mode: learn (lesson), free (khula game), fix (apni galti)
export function begin(o) {
  run++; hush(); if (o.mode !== 'fix' || !o.more) fixed = 0;
  opts = o; mode = o.mode; after = mode === 'free'; lesson = o.id ? LESSONS[o.id] : null; if (mode === 'free') lesson = null;
  step = slips = tries = hints = 0; seenSlips = []; sel = arrow = null; last = []; bad = []; chat = []; active = true; onStart();
  const fen = o.fen || lesson?.fen; side = lesson?.side || 'w';
  g = new Chess(fen, { skipValidation: true });
  if (mode === 'fix' || (mode === 'free' && o.fen)) side = o.side || g.turn();
  if (o.resume) { g = new Chess(); g.loadPgn(o.resume.pgn); side = o.resume.side; }
  seen = phase(g.fen(), g.history().length);
  if (lesson?.line && side === 'b') { g.move(lineMoves()[0]); step = 1; }
  if (!g.isGameOver() && g.turn() !== side && goal() !== 'collect') { busy = true; draw(); return reply(run); }
  yourTurn();
  const first = !S.greeted; if (first) { S.greeted = true; save(S); }
  const id = run, moves = g.history().length;
  const open = () => { if (id !== run || g.history().length !== moves) return; if (mode === 'fix') return line('fix'); if (mode === 'free') return o.fen || o.resume ? null : line('free'); return lesson.line ? teach() : Promise.resolve(lessonText(lesson, 0)).then(say); };
  return first ? line('hello').then(open) : open();
}
function next(ph) { const ids = Object.keys(LESSONS).filter(k => LESSONS[k].phase === ph); begin({ mode: 'learn', id: ids.find(k => !S.done[k] && k !== opts.id) || ids.find(k => k !== opts.id) }); }
function takeBack() {
  if (goal() === 'collect' || !g.history().length) return begin(opts);
  run++; g.undo(); if (g.turn() !== side && g.history().length) g.undo();
  if (g.turn() !== side) return begin(opts);
  if (lineMoves()) step = Math.min(step, g.history().length); last = []; arrow = null; yourTurn();
}
async function hint() {
  if (busy) return;
  if (goal() === 'collect') return Promise.resolve(lessonText(lesson, 0)).then(say);
  const id = run, b = lineMoves() && step < lineMoves().length ? new Chess(g.fen()).move(lineMoves()[step]).lan : (await pre)[0].pv[0]; if (id !== run) return;
  const from = b.slice(0, 2), to = b.slice(2, 4), piece = pieceName(g.get(from).type, S.lang);
  if (++hints < 2) return line('hint', { piece, from }); arrow = [from, to]; draw(); return line('show', { piece, to });
}
$('tHome').onclick = leave; $('tHint').onclick = () => { stopMic(); hint(); }; $('tBack').onclick = () => { stopMic(); takeBack(); };
function stopMic() { if (listening) { listening = false; clearTimeout(quiet); can.dictation.stop().catch(() => {}); } closeBox(); mood('idle'); }

// AI teacher: sirf Stockfish ke facts par bolta hai
const describe = fen => { const o = { w: [], b: [] }; for (const r of new Chess(fen).board()) for (const p of r) if (p) o[p.color].push(pieceName(p.type, 'en') + ' ' + p.square); return `White: ${o.w.join(', ')}. Black: ${o.b.join(', ')}.`; };
const score = l => l.mate != null ? `mate in ${l.mate}` : (l.cp / 100).toFixed(1);
const facts = (fen, ls) => `FEN ${fen}\n${describe(fen)}\nSide to move: ${new Chess(fen).turn() === 'w' ? 'White' : 'Black'}\nStockfish, from the side to move's view (positive is good for them):\n${ls.map(l => score(l) + ': ' + toSan(fen, l.pv).join(' ')).join('\n')}`;
const rules = () => `You are a warm, sharp chess coach who plays against the student and teaches only by voice. The student plays ${side === 'w' ? 'White' : 'Black'}, you play the other side.
Think the way strong grandmasters do, and teach that habit: what does the opponent want; candidate moves (checks, captures, threats); calculate the reply; improve the worst piece; king safety first; trade when ahead; active king in endgames.
Speak in the language with code "${S.lang}"${S.lang === 'hi' ? ' (simple everyday Hindi in Devanagari, chess words like बिशप, रूक, क्वीन, कैसल, फोर्क, पिन)' : ''}. If the student speaks another language, answer in that one. Your words are read aloud: plain sentences, no symbols, no lists, no notation such as Nf3; say "knight to f3" in that language, with squares as e4.
Never state a move, threat or evaluation that the Stockfish facts or a tool did not give you. Never claim to be a real person. At most 4 short sentences, usually 2. Speak kindly, and suit a child.`;
async function explain(task) {
  if (!can.sample) return null; const fen = g.fen(), id = run; mood('think');
  try { const ls = await (busy || !pre ? analyse(fen, 3, 400) : pre); const r = await can.sample(`${rules()}\n\nPosition:\n${facts(fen, ls)}\nMoves so far: ${g.history().join(' ') || 'none'}\n\nTask: ${task}\nReply with the spoken words only.`); return id === run ? r.text.trim() : null; }
  catch { return null; } finally { if (document.body.dataset.s === 'think') mood('idle'); }
}
const tool = (name, description, props, execute) => ({ name, description, inputSchema: { type: 'object', properties: props, required: Object.keys(props) }, execute });
const str = d => ({ type: 'string', description: d });
let acted = null;
const tools = [
  tool('check_line', 'Ask Stockfish about moves from the current position. Use it for every "what if" question. moves: SAN moves separated by spaces, starting with the side to move.', { moves: str('e.g. "Nf3 Nc6"') }, async ({ moves }) => {
    const t = new Chess(g.fen()); for (const m of moves.split(/\s+/).filter(Boolean)) { try { t.move(m); } catch { return `${m} is not legal here. Legal: ${t.moves().join(' ')}`; } }
    return t.isGameOver() ? (t.isCheckmate() ? 'That is checkmate.' : 'That is a draw.') : facts(t.fen(), await analyse(t.fen(), 2, 500)); }),
  tool('show_arrow', 'Draw one arrow on the board while you talk.', { from: str('square'), to: str('square') }, ({ from, to }) => { if (!/^[a-h][1-8]$/.test(from) || !/^[a-h][1-8]$/.test(to) || from === to) return 'bad square'; arrow = [from, to]; draw(); return 'shown'; }),
  tool('play_move', 'Play a move for the student, only when they tell you to play it.', { san: str('SAN move') }, ({ san }) => { if (busy) return 'not the student\'s turn'; let m; try { m = new Chess(g.fen()).move(san); } catch { return 'illegal. Legal: ' + g.moves().join(' '); } acted = () => play(m.from, m.to, m.promotion); return 'will be played; reply with an empty text'; }),
  tool('start_lesson', 'Start a lesson, only when asked. Ids: ' + Object.entries(LESSONS).map(([k, v]) => `${k} (${v.phase}, ${v.name})`).join('; ') + '; free (a new free game).', { id: str('lesson id') }, ({ id }) => { if (id !== 'free' && !LESSONS[id]) return 'no such lesson'; acted = () => begin(id === 'free' ? { mode: 'free' } : { mode: 'learn', id }); return 'will start; reply with an empty text'; }),
  tool('set_language', 'Change the language you speak, when the student asks or keeps using another one.', { code: str('ISO code such as mr, gu, ta, hi, en') }, ({ code }) => { if (!/^[a-z]{2,3}$/.test(code)) return 'bad code'; setLang(code); return 'done, answer in that language'; })
];
async function hear(text) {
  $('cap').textContent = text; const it = intent(text);
  if (it?.lang) { setLang(it.lang); return say(S.lang === 'hi' ? 'ठीक है, अब हिंदी में बात करेंगे।' : 'All right, we will speak in English.'); }
  if (it?.lesson) return begin({ mode: 'learn', id: it.lesson });
  if (it?.next) return next(it.next);
  if (it?.cmd === 'free') return begin({ mode: 'free' });
  if (it?.cmd === 'home') return leave();
  if (it?.cmd === 'back') { takeBack(); return line('back'); }
  if (it?.cmd === 'hint') return hint();
  if (it?.cmd) { S.level = Math.max(0, Math.min(3, S.level + (it.cmd === 'harder' ? 1 : -1))); save(S); return line(it.cmd); }
  if (!can.sample) return line('noai');
  mood('think'); acted = null; const id = run, fen = g.fen();
  try {
    const ls = g.isGameOver() ? [] : await (busy || !pre ? analyse(fen, 3, 400) : pre);
    const now = `Position now:\n${facts(fen, ls)}\nMoves so far: ${g.history().join(' ') || 'none'}\nLesson: ${lesson?.name || 'free game'}. Phase: ${phase(fen, g.history().length)}.`;
    const r = await can.sample([{ role: 'user', content: `${rules()}\nThe student's words come from speech recognition, so chess words may be misheard. When they ask for the best move, first give an idea or a question, and name the move only if they insist.` }, { role: 'assistant', content: 'Ready.' }, ...chat.slice(-8), { role: 'user', content: `${now}\n\nStudent says: ${text}` }], { tools, cache: false });
    if (id !== run) return;
    chat.push({ role: 'user', content: 'Student says: ' + text }, { role: 'assistant', content: r.text || 'Done.' });
    if (acted) { mood('idle'); return acted(); }
    return say(r.text.trim());
  } catch (e) { return line('noai'); }
}

