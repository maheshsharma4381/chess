// The check sheet for a human chess coach: every lesson with its board, its moves and what the app says, in both languages,
// as a PDF to send on WhatsApp or print. Run: node scripts/coach-sheet.ts   → docs/review/lessons-sheet.pdf
import { Chess } from 'chess.js';
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { LESSONS } from '../src/core/lessons.ts';
import { LEVELS } from '../src/core/levels.ts';
import { raw, t } from '../src/content/i18n/index.ts';
import type { Lesson } from '../src/core/types.ts';

const OUT = new URL('../docs/review/lessons-sheet.pdf', import.meta.url), TMP = new URL('../scripts/.cache/lessons-sheet.html', import.meta.url);
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const PIECES = ['w', 'b'].flatMap(c => ['k', 'q', 'r', 'b', 'n', 'p'].map(p => c + p));
const css = PIECES.map(p => `.${p}{background-image:url("data:image/svg+xml;base64,${readFileSync(new URL(`../art/pieces/matte/${p[0]}${p[1]!.toUpperCase()}.svg`, import.meta.url)).toString('base64')}")}`).join('');

function board(fen: string, side: 'w' | 'b', lit: string[] = []): string {
  const g = new Chess(fen, { skipValidation: true }), files = [...'abcdefgh'], ranks = [8, 7, 6, 5, 4, 3, 2, 1];
  if (side === 'b') { files.reverse(); ranks.reverse(); }
  return `<div class="bd">${ranks.flatMap((r, y) => files.map((f, x) => {
    const s = `${f}${r}`, p = g.get(s as 'a1'), dark = ('abcdefgh'.indexOf(f) + r) % 2 === 1;
    return `<i class="${dark ? 'd' : ''}${lit.includes(s) ? ' lit' : ''}">${p ? `<b class="${p.color}${p.type}"></b>` : ''}${x === 0 ? `<u>${r}</u>` : ''}${y === 7 ? `<s>${f}</s>` : ''}</i>`;
  })).join('')}</div>`;
}
const GOAL = { collect: ['सारे प्यादे मारना', 'take every pawn'], best: ['सबसे अच्छी चाल', 'find the best move'], mate: ['मात देना', 'give mate'], queen: ['प्यादे को क्वीन बनाना या जीतना', 'queen a pawn'] } as Record<string, string[]>;

function card(L: Lesson, n: number): string {
  const { hi, en } = L.text, ideas = (l: 'hi' | 'en') => esc(t(l, 'ideas.' + L.id)), clue = (l: 'hi' | 'en') => esc(raw<string>(l, 'clues.' + L.id) ?? '');
  const g = new Chess(L.fen, { skipValidation: true }), start = g.fen();
  let rows = '', boards = '';
  if (L.goal === 'line') {
    let i = 0, last: string[] = [];
    for (const san of L.line!) {
      const mine = g.turn() === L.side, no = `${g.moveNumber()}${g.turn() === 'w' ? '.' : '…'}`, m = g.move(san);
      last = [m.from, m.to];
      rows += mine ? `<tr><td class="mv">${no} ${m.san}</td><td>${esc(hi.steps[i]!)}</td><td>${esc(en.steps[i++]!)}</td></tr>` : `<tr class="op"><td class="mv">${no} ${m.san}</td><td colspan="2">कोच की चाल · the coach's move</td></tr>`;
    }
    boards = L.fen ? `<figure>${board(start, L.side)}<figcaption>शुरू · Start</figcaption></figure>` : '';
    boards += `<figure>${board(g.fen(), L.side, last)}<figcaption>आख़िर में · End</figcaption></figure>`;
  } else {
    boards = `<figure>${board(start, L.side)}<figcaption>लक्ष्य · Goal: ${GOAL[L.goal]![0]}, ${GOAL[L.goal]![1]}${L.best ? ` (${L.best})` : ''}</figcaption></figure>`;
    rows = `<tr><th>कोच कहता है<br>Coach says${L.best ? `<br><span class="mv">${L.best}</span>` : ''}</th><td>${esc(hi.steps[0]!)}</td><td>${esc(en.steps[0]!)}</td></tr>`;
  }
  const line = (k: string, h: string, e: string) => h ? `<tr><th>${k}</th><td>${h}</td><td>${e}</td></tr>` : '';
  return `<article><header><span class="no">${n}</span><h3>${esc(hi.title)} <small>${esc(en.title)}</small></h3><span class="side">सीखने वाला · Learner: ${L.side === 'w' ? 'सफ़ेद · White' : 'काला · Black'}</span></header>
  <div class="in"><div class="bs">${boards}</div><table>${line('एक लाइन में<br>In one line', ideas('hi'), ideas('en'))}${line('इशारा<br>Teaser', clue('hi'), clue('en'))}${rows}${line('अंत में<br>At the end', esc(hi.win), esc(en.win))}</table></div>
  <footer><span><em></em>सही · Correct</span><span><em></em>ग़लत · Wrong</span><span class="w">क्या बदलें · What to change:</span></footer></article>`;
}

let n = 0;
const body = LEVELS.map((ids, i) => `<section><h2>पड़ाव ${i + 1}: ${esc(t('hi', `ui.path6.${i + 1}.t`))} <small>Stage ${i + 1}: ${esc(t('en', `ui.path6.${i + 1}.t`))}</small></h2><p class="goal">${esc(t('hi', `ui.path6.${i + 1}.goal`))} · ${esc(t('en', `ui.path6.${i + 1}.goal`))}</p>${ids.map(id => card(LESSONS[id]!, ++n)).join('')}
<div class="ask"><b>इस पड़ाव का क्रम और स्तर ठीक है? · Are the order and level of this stage right?</b><span><em></em>हाँ · Yes</span><span><em></em>नहीं · No</span></div></section>`).join('');
const range = (a: number, b: number) => { const before = LEVELS.slice(0, a - 1).flat().length; return `${before + 1}–${LEVELS.slice(0, b).flat().length}`; };
const html = `<!doctype html><html lang="hi"><meta charset="utf-8"><title>Chess lessons: check sheet</title><style>
@page{size:A4;margin:12mm 11mm 14mm}*{box-sizing:border-box;margin:0}body{font:10.5pt/1.45 "Nirmala UI","Segoe UI",sans-serif;color:#1b2a41;-webkit-print-color-adjust:exact}
small{font-weight:500;color:#566}h1{font-size:25pt;line-height:1.35;padding-top:5px}h2{font-size:17pt;line-height:1.4;padding-top:5px;color:#0d6e63;border-bottom:2px solid #0d6e63;padding-bottom:3px}h2 small{font-size:12pt}.goal{margin:4px 0 10px;color:#455}
section{break-before:page}article{border:1px solid #b9c2c6;border-radius:8px;margin:0 0 10px;padding:8px 10px;break-inside:avoid}
header{display:flex;align-items:baseline;gap:9px;margin-bottom:6px}.no{background:#0d6e63;color:#fff;border-radius:6px;padding:0 8px;font-weight:700;font-size:13pt}h3{font-size:13.5pt;flex:1}.side{font-size:9pt;color:#455}
.in{display:flex;gap:12px;align-items:flex-start}.bs{flex:none;width:46mm;display:grid;gap:5px}figure{margin:0}figcaption{font-size:8.5pt;color:#455;margin-top:2px}
.bd{display:grid;grid-template-columns:repeat(8,1fr);width:46mm;height:46mm;border:1px solid #456}.bd i{position:relative;background:#eef0dc}.bd .d{background:#86a871}.bd .lit{background:#f2cf63}.bd b{position:absolute;inset:3%;background-position:center;background-size:contain;background-repeat:no-repeat}.bd u,.bd s{position:absolute;font:600 5.5pt sans-serif;text-decoration:none;color:#234}.bd u{left:1px;top:0}.bd s{right:1px;bottom:0}
table{flex:1;border-collapse:collapse;font-size:9.5pt;line-height:1.4}td,th{text-align:left;vertical-align:top;padding:3px 6px;border-top:1px solid #dde2e4}tr:first-child>*{border-top:0}td{width:42%}th,.mv{width:16%;font-weight:700;font-size:8.5pt}.mv{font-size:10pt;white-space:nowrap}.op td{color:#667;font-size:8.5pt;padding-block:1px}
footer,.ask{display:flex;gap:18px;align-items:flex-end;margin-top:8px;font-size:10pt}em{display:inline-block;width:13px;height:13px;border:1.5px solid #1b2a41;border-radius:3px;margin-right:5px;vertical-align:-2px}.w{flex:1;border-bottom:1px solid #889;padding-bottom:1px;min-height:22px}
.ask{background:#eef6f4;border-radius:8px;padding:9px 11px;break-inside:avoid}.ask b{flex:1}
.cover{display:grid;gap:15px}.cover h1 small{display:block;font-size:14pt}.two{display:grid;grid-template-columns:1fr 1fr;gap:20px}.two h4{font-size:12.5pt;color:#0d6e63;margin-bottom:5px}ol,ul{padding-left:19px}li{margin-bottom:6px}.eg{background:#eef6f4;border-radius:8px;padding:10px 13px}.eg p+p{margin-top:5px}.qs li{margin-bottom:10px;padding-bottom:42px;border-bottom:1px solid #889}.cover table{font-size:10.5pt}.cover td,.cover th{width:auto;font-size:10.5pt}
${css}</style><div class="cover"><h1>शतरंज के सबक: जाँच शीट <small>Chess lessons: check sheet</small></h1>
<div class="two"><div><h4>नमस्ते</h4><p>ये एक हिंदी और अंग्रेज़ी शतरंज सिखाने वाले ऐप के ${n} सबक हैं। चालें कंप्यूटर इंजन से जाँची गई हैं। शब्द AI ने लिखे हैं और अभी तक किसी इंसान कोच ने नहीं जाँचे। इसलिए आपकी नज़र चाहिए।</p></div>
<div><h4>Hello</h4><p>These are the ${n} lessons of an app that teaches chess in Hindi and English. The moves were checked with a chess engine. The words were written by AI, and no human coach has checked them yet. That is why we need your eye.</p></div></div>
<div class="two"><div><h4>क्या देखना है</h4><ol><li>कोच जो कारण बताता है, क्या वो सही है?</li><li>क्या सीखने वाला इसे समझ पाएगा?</li><li>क्या कुछ ऐसा है जो ग़लत आदत सिखाए?</li></ol><p>एक भाषा पढ़ना भी काफ़ी है। सबक में "मैं" ऐप का कोच है और "आप" सीखने वाला।</p></div>
<div><h4>What to look for</h4><ol><li>Is the reason the coach gives correct?</li><li>Will a learner understand it?</li><li>Does anything teach a bad habit?</li></ol><p>Reading one language is enough. In the lessons "I" is the app's coach and "you" is the learner.</p></div></div>
<div class="eg"><p><b>जवाब कैसे दें · How to answer:</b> प्रिंट करके निशान लगाइए, या WhatsApp पर सिर्फ़ ग़लत सबक का नंबर और बात लिख दीजिए। · Print it and tick, or just send the number of each wrong lesson on WhatsApp.</p><p>उदाहरण · Example: <b>"34: कारण ग़लत है, घोड़ा वो घर नहीं बचाता"</b> · <b>"51: level too hard here"</b></p></div>
<div><h4 style="font-size:12.5pt;color:#0d6e63;margin-bottom:5px">समय कम हो तो · If you have little time</h4><table><tr><th>पहले · First</th><td>सबक · Lessons ${range(7, 10)}</td><td>सबसे मुश्किल और सबसे नए · the hardest and newest</td></tr><tr><th>फिर · Then</th><td>सबक · Lessons ${range(3, 6)}</td><td>तरकीबें, ओपनिंग, एंडगेम · tactics, openings, endgames</td></tr><tr><th>आख़िर में · Last</th><td>सबक · Lessons ${range(1, 2)}</td><td>मोहरों की चाल और नियम · how the pieces move, and the rules</td></tr></table></div>
<div><h4 style="font-size:12.5pt;color:#0d6e63;margin-bottom:5px">आख़िर में तीन सवाल · Three questions at the end</h4><ol class="qs"><li>कौन सा ज़रूरी सबक छूट गया है? · Which important lesson is missing?</li><li>कौन सा सबक हटा देना चाहिए? · Which lesson should go?</li><li>क्या आप ये ऐप अपने छात्रों को देंगे? क्यों, या क्यों नहीं? · Would you give this app to your students? Why, or why not?</li></ol></div></div>${body}</html>`;
writeFileSync(TMP, html);
const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage();
await p.goto(TMP.href); await p.evaluate(() => document.fonts.ready);
await p.pdf({ path: OUT.pathname.slice(1), preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true, headerTemplate: '<i></i>', footerTemplate: '<div style="font:8px sans-serif;width:100%;text-align:center;color:#667"><span class="pageNumber"></span> / <span class="totalPages"></span></div>' });
await b.close();
console.log(n + ' lessons');
