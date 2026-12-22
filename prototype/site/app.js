// Saari screens: welcome, home, result, progress, settings. Board wali screen play.js mein hai.
import { STAGES, LESSONS } from './coach.js';
import { load, save, fresh, nextLesson, due, streak, week, strength } from './store.js';
import * as play from './play.js';
const S = load(), $ = i => document.getElementById(i);
const T = {
  hi: { name: 'चेस कोच', hint: 'इशारा', undo: 'चाल वापस', go: 'आगे', begin: 'शुरू करो', home: 'होम', progress: 'प्रगति', prefs: 'सेटिंग', done: 'हो गया',
    w1: 'कोच किस भाषा में बोले?', w1n: 'बाद में सेटिंग में बदल सकते हो।', w2: 'आप कितना खेलते हो?', w3: 'कोच से ऐसे बात करो',
    lv: [['बिल्कुल नया हूँ', 'मोहरों की चाल से शुरू करेंगे'], ['चालें आती हैं', 'ओपनिंग से शुरू करेंगे'], ['अक्सर खेलता हूँ', 'मिडिलगेम से शुरू करेंगे']],
    talk: ['बोर्ड के बाहर कहीं भी छुओ।', 'लाल किनारा दिखे तो बोलो। जैसे, ये चाल क्यों गलत है?', 'सुनहरा किनारा मतलब कोच बोल रहा है।'], hear: 'आवाज़ सुनकर देखो',
    test: 'नमस्ते। मैं आपका चेस कोच हूँ।', next: 'आज का सबक', all: 'सारे सबक पूरे', allN: 'अब कोच के साथ खेलो और अपनी गलतियाँ सुधारो।',
    free: 'कोच के साथ खेलो', freeN: 'पूरा गेम, कोच साथ साथ सिखाएगा', cont: 'गेम जारी रखो', contN: 'जहाँ छोड़ा था, वहीं से', fix: 'मेरी गलतियाँ', fixN: n => `${n} चाल दोबारा खेलनी ${n === 1 ? 'है' : 'हैं'}`, fix0: 'अभी कुछ बाकी नहीं', path: 'सीखने का रास्ता',
    days: n => `${n} दिन लगातार`, learned: t => `${t}, सीख लिया`, tryAgain: 'एक बार और करो, और पक्का हो जाएगा।', slips: n => n ? `${n} बार अटके` : 'एक भी गलती नहीं',
    recall: 'अब याद से खेलो', on: 'यहीं से आगे खेलो', nextL: t => `अगला: ${t}`, again: 'दोबारा करो', won: 'आप जीत गए', lost: 'इस बार कोच जीता', draw: 'गेम बराबर रहा',
    gameN: n => n ? `${n} ${n === 1 ? 'चाल सुधारनी है' : 'चालें सुधारनी हैं'}। लाल तीर आपकी चाल है, हरा बेहतर चाल।` : 'पूरे गेम में कोई बड़ी गलती नहीं हुई।', fixNow: 'इन्हें अभी सुधारो', fixed: n => n === 1 ? '1 गलती सुधार ली' : `${n} गलतियाँ सुधार लीं`, fixedN: 'ये चालें कुछ दिन बाद फिर आएँगी, ताकि पक्की याद हो जाएँ।', newGame: 'नया गेम',
    pt: 'इस हफ़्ते की प्रगति', act: 'दिन खेले', les: 'सबक किए', gam: 'गेम पूरे', fx: 'गलतियाँ सुधारीं', skill: 'कौन सा हिस्सा कितना मज़बूत', skillN: 'सही चालों का हिस्सा', few: 'अभी कम चालें खेली हैं', rep: 'मम्मी पापा को रिपोर्ट भेजो', copy: 'कॉपी करो', copied: 'कॉपी हो गया', wa: 'WhatsApp पर भेजो',
    lang: 'कोच की भाषा', langN: 'हिंदी और English के अलावा बाकी भाषाओं में कोच AI से बोलता है, और स्क्रीन English में रहती है।', str: 'कोच कितना मज़बूत खेले', strs: ['आसान', 'ठीक ठाक', 'मुश्किल', 'पूरी ताकत'], amt: 'कोच कितना बोले', amts: ['सिर्फ़ गलती पर', 'सब समझाए'], rate: 'बोलने की रफ़्तार', rates: ['धीरे', 'सामान्य', 'तेज़'], cap: 'कोच की बात लिखी भी दिखे', yes: ['नहीं', 'हाँ'], wood: 'बोर्ड का रंग', woods: ['लकड़ी', 'नीला', 'हरा', 'गहरी लकड़ी', 'संगमरमर', 'बैंगनी', 'गुलाबी', 'रात'], sets: 'मोहरों का डिज़ाइन', setn: ['चेसनट', 'फैंटेसी', 'सेल्टिक', 'मॉडर्न', 'रंगीन', 'क्लासिक'], vc: 'कोच की आवाज़', vcs: ['Claude की', 'फ़ोन की मुफ़्त'], vcn: 'असली ऐप में मुफ़्त वाली आवाज़ चलेगी। दोनों सुनकर तुलना करो।',
    reset: 'प्रगति मिटाओ', resetQ: 'सारे सबक, गलतियाँ और रिकॉर्ड मिट जाएँगे। वापस नहीं आएँगे।', resetY: 'हाँ, मिटा दो', no: 'रहने दो', local: 'प्रगति अभी सिर्फ़ इसी ब्राउज़र में सेव होती है।', wd: ['र', 'सो', 'मं', 'बु', 'गु', 'शु', 'श'] },
  en: { name: 'Chess coach', hint: 'Hint', undo: 'Take back', go: 'Next', begin: 'Start', home: 'Home', progress: 'Progress', prefs: 'Settings', done: 'Done',
    w1: 'Which language should the coach speak?', w1n: 'You can change this later in Settings.', w2: 'How much do you play?', w3: 'How to talk to the coach',
    lv: [['I am new to chess', 'We start with how the pieces move'], ['I know the moves', 'We start with openings'], ['I play often', 'We start with the middlegame']],
    talk: ['Touch anywhere outside the board.', 'When the edge turns red, speak. For example, why is this move wrong?', 'A golden edge means the coach is speaking.'], hear: 'Hear the voice',
    test: 'Hello. I am your chess coach.', next: "Today's lesson", all: 'All lessons done', allN: 'Now play the coach and fix your own mistakes.',
    free: 'Play the coach', freeN: 'A full game, with teaching as you play', cont: 'Continue your game', contN: 'From where you left it', fix: 'My mistakes', fixN: n => `${n} ${n === 1 ? 'move' : 'moves'} to play again`, fix0: 'Nothing waiting right now', path: 'Your learning path',
    days: n => `${n} ${n === 1 ? 'day' : 'days'} in a row`, learned: t => `You learned ${t}`, tryAgain: 'Do it once more to make it stick.', slips: n => n ? `Stuck ${n} ${n === 1 ? 'time' : 'times'}` : 'Not one mistake',
    recall: 'Now play it from memory', on: 'Play on from here', nextL: t => `Next: ${t}`, again: 'Do it again', won: 'You won', lost: 'The coach won this time', draw: 'The game was a draw',
    gameN: n => n ? `${n} ${n === 1 ? 'move' : 'moves'} to improve. The red arrow is your move, the green one is better.` : 'No big mistakes in the whole game.', fixNow: 'Fix these now', fixed: n => `${n} ${n === 1 ? 'mistake' : 'mistakes'} fixed`, fixedN: 'These moves come back in a few days, so that you remember them.', newGame: 'New game',
    pt: 'Your week', act: 'days played', les: 'lessons', gam: 'games finished', fx: 'mistakes fixed', skill: 'How strong is each part', skillN: 'Share of good moves', few: 'Not enough moves yet', rep: 'Send a report to parents', copy: 'Copy', copied: 'Copied', wa: 'Send on WhatsApp',
    lang: "Coach's language", langN: 'Apart from Hindi and English, the coach speaks through AI and the screens stay in English.', str: 'How strong the coach plays', strs: ['Easy', 'Medium', 'Hard', 'Full strength'], amt: 'How much the coach talks', amts: ['Only on mistakes', 'Explains everything'], rate: 'Speaking speed', rates: ['Slow', 'Normal', 'Fast'], cap: "Also show the coach's words", yes: ['No', 'Yes'], wood: 'Board colour', woods: ['Wood', 'Blue', 'Green', 'Dark wood', 'Marble', 'Purple', 'Pink', 'Night'], sets: 'Piece design', setn: ['Chessnut', 'Fantasy', 'Celtic', 'Modern', 'Warm', 'Classic'], vc: "Coach's voice", vcs: ['Claude', 'Free device voice'], vcn: 'The real app will use the free voice. Listen to both and compare.',
    reset: 'Erase progress', resetQ: 'All lessons, mistakes and records will be erased. This cannot be undone.', resetY: 'Yes, erase', no: 'Keep it', local: 'Progress is saved only in this browser for now.', wd: ['S', 'M', 'T', 'W', 'T', 'F', 'S'] }
};
const LANGS = { hi: 'हिंदी', en: 'English', mr: 'मराठी', gu: 'ગુજરાતી', bn: 'বাংলা', ta: 'தமிழ்', te: 'తెలుగు', kn: 'ಕನ್ನಡ', pa: 'ਪੰਜਾਬੀ' };
const ui = () => S.lang === 'hi' ? 'hi' : 'en', t = k => T[ui()][k], ttl = id => LESSONS[id].t[ui()];
let step = 0, result = null, asking = false;

// Chhota board, sirf dikhane ke liye
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
function mini(fen, side = 'w', arrows = []) {
  let c = [...fen.split(' ')[0].replace(/\//g, '').replace(/\d/g, d => ' '.repeat(d))]; if (side === 'b') c.reverse();
  const at = s => { const x = s.charCodeAt(0) - 97, y = 8 - s[1]; return side === 'w' ? [x + .5, y + .5] : [7.5 - x, 7.5 - y]; };
  const a = arrows.map(([f, to, col]) => { const [x, y] = at(f), [X, Y] = at(to), l = Math.hypot(X - x, Y - y), u = (X - x) / l, v = (Y - y) / l, p = X - u * .4, q = Y - v * .4; return `<g fill="${col}" stroke="${col}"><line x1="${x}" y1="${y}" x2="${p}" y2="${q}" stroke-width=".2"/><path stroke="none" d="M${X} ${Y}L${p - v * .27} ${q + u * .27}L${p + v * .27} ${q - u * .27}z"/></g>`; }).join('');
  return `<div class="mini" aria-hidden="true">${c.map((p, i) => `<b class="${(i + (i >> 3)) % 2 ? 'd' : ''}">${p === ' ' ? '' : `<i class="${p < 'a' ? 'w' : 'b'}${p.toLowerCase()}"></i>`}</b>`).join('')}<svg viewBox="0 0 8 8">${a}</svg></div>`;
}
const lessonBoard = id => mini(LESSONS[id].fen || { italian: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R', london: 'rnbqkb1r/ppp1pppp/5n2/3p4/3P1B2/4P3/PPP2PPP/RN1QKBNR', queens: 'rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR', caro: 'rnbqkbnr/pp2pppp/2p5/3p4/3PP3/8/PPP2PPP/RNBQKBNR' }[id], LESSONS[id].side);
const btn = (act, label, cls = '') => `<button class="${cls}" data-act="${act}">${label}</button>`;
const seg = (key, vals, names) => `<div class="seg" role="group">${vals.map((v, i) => `<button data-act="set:${key}:${v}" aria-pressed="${String(S[key]) === String(v)}">${names[i]}</button>`).join('')}</div>`;
const look = (key, vals, names) => `<div class="look" role="group">${vals.map((v, i) => `<button data-act="set:${key}:${v}" aria-pressed="${S[key] === v}"><span class="sw" data-${key}="${v}"><b><i class="wk"></i></b><b class="d"><i class="wn"></i></b><b class="d"><i class="bn"></i></b><b><i class="bk"></i></b></span>${names[i]}</button>`).join('')}</div>`;
const langs = () => `<div class="langs">${Object.entries(LANGS).map(([k, n]) => `<button lang="${k}" data-act="set:lang:${k}" aria-pressed="${S.lang === k}">${n}</button>`).join('')}</div>`;
const stars = n => `<span class="stars" role="img" aria-label="${n} / 3">${[1, 2, 3].map(i => `<svg viewBox="0 0 24 24" class="${i <= n ? 'on' : ''}"><path d="M12 2l3 6.6 7 .8-5.200 4.800 1.400 7L12 17.700 5.800 21.200l1.400-7L2 9.400l7-.8z"/></svg>`).join('')}</span>`;
const top = here => `<header><button class="brand" data-act="home"><i class="wn"></i>${t('name')}</button><nav>${['progress', 'prefs'].map(v => `<button data-act="${v}" ${here === v ? 'aria-current="page"' : ''}>${t(v)}</button>`).join('')}</nav></header>`;

const V = {
  welcome() {
    const body = [
      () => `<h1>${t('w1')}</h1><p>${t('w1n')}</p>${langs()}${btn('step', t('go'), 'main')}`,
      () => `<h1>${t('w2')}</h1><div class="opts">${t('lv').map(([a, b], i) => `<button data-act="level:${i}"><i class="${['wp', 'wn', 'wq'][i]}"></i><span><strong>${a}</strong>${b}</span></button>`).join('')}</div>`,
      () => `<h1>${t('w3')}</h1><ol>${t('talk').map(x => `<li>${x}</li>`).join('')}</ol><div class="row">${btn('begin', t('begin'), 'main')}${btn('voice', t('hear'))}</div>`
    ][step]();
    return `<section class="hero welcome"><div>${body}</div>${mini(START)}</section>`;
  },
  home() {
    const n = nextLesson(S), d = due(S).length, k = streak(S);
    return `${top('home')}<section class="hero"><div><p class="tag">${n ? t('next') : t('name')}${k ? ` · ${t('days')(k)}` : ''}</p><h1>${n ? ttl(n) : t('all')}</h1>
      <p>${n ? STAGES.find(s => s.id === LESSONS[n].phase)[ui()] : t('allN')}</p>${n ? btn('learn:' + n, t('begin'), 'main') : btn('free', t('free'), 'main')}</div>${n ? lessonBoard(n) : mini(START)}</section>
      <section class="two"><button data-act="${S.game ? 'resume' : 'free'}"><i class="bk"></i><span><strong>${S.game ? t('cont') : t('free')}</strong>${S.game ? t('contN') : t('freeN')}</span></button>
      ${d ? `<button data-act="fix"><i class="bn"></i><span><strong>${t('fix')}</strong>${t('fixN')(d)}</span></button>` : `<div><i class="bn"></i><span><strong>${t('fix')}</strong>${t('fix0')}</span></div>`}</section>
      <section class="path"><h2>${t('path')}</h2>${STAGES.map((s, r) => { const ids = Object.keys(LESSONS).filter(k => LESSONS[k].phase === s.id); return `<h3>${s[ui()]}<span>${ids.filter(k => S.done[k]).length}/${ids.length}</span></h3><div class="rank">${ids.map((id, i) => `<button data-act="learn:${id}" class="${(i + r) % 2 ? 'd' : ''} ${id === n ? 'now' : ''}"><i class="${LESSONS[id].p}"></i><strong>${ttl(id)}</strong>${S.done[id] ? stars(S.done[id]) : ''}</button>`).join('')}</div>`; }).join('')}</section>`;
  },
  result() {
    const r = result; if (!r) return V.home();
    if (r.kind === 'lesson') {
      const L = LESSONS[r.id], n = nextLesson(S), rec = L.line && !r.recall;
      return `${top()}<section class="hero"><div>${stars(r.stars)}<h1>${t('learned')(ttl(r.id))}</h1><p class="tag">${t('slips')(r.slips)}</p><p id="say"></p><div class="row">${rec ? btn('recall:' + r.id, t('recall'), 'main') : n ? btn('learn:' + n, t('nextL')(ttl(n)), 'main') : btn('free', t('free'), 'main')}${L.line ? btn('on', t('on')) : btn('learn:' + r.id, t('again'))}${btn('home', t('home'))}</div></div>${mini(r.fen, r.side)}</section>`;
    }
    if (r.kind === 'fix') return `${top()}<section class="hero"><div><h1>${t('fixed')(r.fixed)}</h1><p>${t('fixedN')}</p><div class="row">${btn('free', t('free'), 'main')}${btn('home', t('home'))}</div></div>${mini(START)}</section>`;
    return `${top()}<section class="hero"><div><h1>${r.won == null ? t('draw') : r.won ? t('won') : t('lost')}</h1><p>${t('gameN')(r.slips.length)}</p><div class="row">${r.id ? btn('learn:' + r.id, t('again'), 'main') : due(S).length ? btn('fix', t('fixNow'), 'main') : btn('free', t('newGame'), 'main')}${btn('home', t('home'))}</div></div>${mini(r.fen, r.side)}</section>
      ${r.slips.length ? `<section class="moments">${r.slips.slice(0, 6).map(x => mini(x.fen, r.side, [[...x.played, '#d63a2e'], [...x.best, '#2f9e6e']])).join('')}</section>` : ''}`;
  },
  progress() {
    const w = week(S), wd = t('wd'), max = Math.max(10, ...w.days.map(x => x.moves || 0));
    return `${top('progress')}<section class="page"><h1>${t('pt')}</h1><dl>${[['act', w.active], ['les', w.lessons], ['gam', w.games], ['fx', w.fixed]].map(([k, n]) => `<div><dd>${n}</dd><dt>${t(k)}</dt></div>`).join('')}</dl>
      <div class="days">${w.days.map(x => `<div><b style="height:${Math.round(100 * (x.moves || 0) / max)}%"></b><span>${wd[(x.d + 4) % 7]}</span></div>`).join('')}</div>
      <h2>${t('skill')}</h2><p>${t('skillN')}</p>${STAGES.slice(1).map(s => { const v = strength(S, s.id); return `<div class="bar"><span>${s[ui()]}</span>${v == null ? `<em>${t('few')}</em>` : `<div><b style="width:${v}%"></b></div><strong>${v}%</strong>`}</div>`; }).join('')}
      <h2>${t('rep')}</h2><p id="rep">${report()}</p><div class="row">${btn('copy', t('copy'), 'main')}<a class="btn" href="https://wa.me/?text=${encodeURIComponent(report())}" target="_blank" rel="noopener">${t('wa')}</a></div></section>`;
  },
  prefs() {
    const row = (k, x, n) => `<div class="set"><h2>${t(k)}</h2>${x}${n ? `<p>${n}</p>` : ''}</div>`;
    return `${top('prefs')}<section class="page"><h1>${t('prefs')}</h1>${row('lang', langs(), t('langN'))}${row('str', seg('level', [0, 1, 2, 3], t('strs')))}${row('amt', seg('talk', ['less', 'normal'], t('amts')))}${row('vc', seg('voice', ['auto', 'free'], t('vcs')), t('vcn'))}${row('rate', seg('rate', [.8, 1, 1.2], t('rates')) + btn('voice', t('hear')))}${row('cap', seg('captions', [false, true], t('yes')))}${row('wood', look('wood', ['walnut', 'blue', 'green', 'dark', 'marble', 'purple', 'pink', 'night'], t('woods')))}${row('sets', look('set', ['chessnut', 'fantasy', 'celtic', 'spatial', 'rhosgfx', 'cburnett'], t('setn')))}
      <div class="set"><h2>${t('reset')}</h2><p>${asking ? t('resetQ') : t('local')}</p><div class="row">${asking ? btn('reset', t('resetY'), 'red') + btn('keep', t('no')) : btn('ask', t('reset'))}</div></div></section>`;
  }
};
function report() {
  const w = week(S), v = STAGES.slice(1).map(s => [s[ui()], strength(S, s.id)]).filter(x => x[1] != null).sort((a, b) => b[1] - a[1]);
  const hi = ui() === 'hi', part = v.length > 1 ? (hi ? ` सबसे मज़बूत हिस्सा ${v[0][0]}, और मेहनत ${v.at(-1)[0]} पर चाहिए।` : ` Strongest part: ${v[0][0]}. Needs work: ${v.at(-1)[0]}.`) : '';
  return (hi ? `इस हफ़्ते की चेस रिपोर्ट: ${w.active} दिन खेला, ${w.lessons} सबक किए, ${w.games} गेम पूरे किए, ${w.fixed} ${w.fixed === 1 ? 'गलती सुधारी' : 'गलतियाँ सुधारीं'}।` : `Chess report for this week: ${w.active} days played, ${w.lessons} lessons, ${w.games} games finished, ${w.fixed} mistakes fixed.`) + part;
}

const view = () => { const h = location.hash.slice(1); if (!S.ready) return 'welcome'; if (h === 'board') return play.session() ? 'board' : 'home'; return V[h] && h !== 'welcome' ? h : 'home'; };
function render(focus) {
  const v = view(), b = v === 'board';
  document.documentElement.dataset.wood = S.wood; document.documentElement.dataset.set = S.set; document.body.classList.toggle('playing', b); $('game').hidden = !b; $('app').hidden = b;
  if (b) return;
  $('app').innerHTML = V[v](); $('app').dataset.v = v; if ($('say')) $('say').textContent = result.text;
  if (focus) { scrollTo(0, 0); const h = $('app').querySelector('h1'); h.tabIndex = -1; h.focus({ preventScroll: true }); }
}
function go(v) { asking = false; if (location.hash.slice(1) === v) render(true); else location.hash = v; }
addEventListener('hashchange', () => { if (view() !== 'board') play.stop(); render(true); });
const ACT = {
  step: () => { step++; render(true); }, level: i => { S.start = +i; S.level = +i; step = 2; save(S); render(true); },
  begin: () => { S.ready = true; save(S); play.begin({ mode: 'learn', id: nextLesson(S) }); },
  home: () => go('home'), progress: () => go('progress'), prefs: () => go('prefs'),
  learn: id => play.begin({ mode: 'learn', id }), recall: id => play.begin({ mode: 'learn', id, recall: true }),
  free: () => play.begin({ mode: 'free' }), resume: () => play.begin({ mode: 'free', resume: S.game }),
  on: () => play.begin({ mode: 'free', fen: result.fen, side: result.side }), fix: () => play.begin({ mode: 'fix', fen: due(S)[0].fen }),
  voice: () => play.say(t('test')), ask: () => { asking = true; render(); }, keep: () => { asking = false; render(); },
  reset: () => { Object.assign(S, fresh()); save(S); step = 0; asking = false; go('home'); render(true); },
  copy: async b => { try { await navigator.clipboard.writeText(report()); b.textContent = t('copied'); } catch { getSelection().selectAllChildren($('rep')); } },
  set: (k, v) => { S[k] = { level: Number, rate: Number, captions: x => x === 'true' }[k]?.(v) ?? v; save(S); document.documentElement.lang = S.lang; names(); render(); $('app').querySelector(`[data-act="set:${k}:${v}"]`)?.focus(); }
};
$('app').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; e.stopPropagation(); const [a, ...x] = b.dataset.act.split(':'); ACT[a](...x, b); });

function names() { [['tHome', 'home'], ['tHint', 'hint'], ['tBack', 'undo']].forEach(([i, k]) => $(i).textContent = t(k)); }
play.setup({ S, onLang: names, onStart: () => { if (location.hash === '#board') render(); else location.hash = 'board'; }, onLeave: () => go('home'), onDone: r => { result = r; go('result'); } });
names(); render();
const hot = window.claude?.hot, back = d => { if (d?.o) play.begin(d.o); else if (d && 'step' in d && !S.ready) { step = d.step; render(); } };
hot?.snapshot?.(() => ({ o: play.session(), step })); hot?.ready ? hot.ready(back) : back(hot?.data);
