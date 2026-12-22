// Understanding what the learner said (PRD 8.4, 9). Pure functions: normalise speech, then sort it into one intent.
// No AI: anything we cannot place is 'unknown' (Phase 5 may send it to the AI; until then a template answer).
import { Chess } from 'chess.js';
import { DICTS } from '../content/i18n/index.ts';

export type Intent =
  | { kind: 'cmd'; cmd: 'hint' | 'back' | 'free' | 'home' | 'easier' | 'harder' | 'repeat' }
  | { kind: 'lesson'; id: string }
  | { kind: 'stage'; stage: 'opening' | 'middlegame' | 'endgame' }
  | { kind: 'lang'; lang: 'hi' | 'en' }
  | { kind: 'why' }
  | { kind: 'plan' }
  | { kind: 'whatIf'; move: string | null }
  | { kind: 'threat' }
  | { kind: 'better' }
  | { kind: 'define'; term: string }
  | { kind: 'opening' }
  | { kind: 'human' }
  | { kind: 'ease' }
  | { kind: 'distress' }
  | { kind: 'play'; move: string }
  | { kind: 'offTopic' }
  | { kind: 'unknown' };

const DIGITS: Record<string, string> = {
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9'
};
const NUMBER_WORDS: [RegExp, string][] = [
  [/\b(one|won|ek)\b|एक/g, '1'], [/\b(two|to|too|do)\b|दो/g, '2'], [/\b(three|tree|teen)\b|तीन/g, '3'], [/\b(four|for|char|chaar)\b|चार/g, '4'],
  [/\b(five|paanch|panch)\b|पाँच|पांच/g, '5'], [/\b(six|chhe|che)\b|छह|छः|छे/g, '6'], [/\b(seven|saat|sat)\b|सात/g, '7'], [/\b(eight|aath|ate)\b|आठ/g, '8']
];
const LETTER_WORDS: [RegExp, string][] = [
  [/\b(ay|ae)\b|(?<![\u0900-\u097F])ए(?![\u0900-\u097F])/g, 'a'], [/\b(bee|be)\b|बी/g, 'b'], [/\b(see|sea|si)\b|सी/g, 'c'], [/\b(dee|di)\b|डी/g, 'd'],
  [/\b(ee)\b|(?<![\u0900-\u097F])ई(?![\u0900-\u097F])/g, 'e'], [/\b(ef|eff)\b|एफ़|एफ/g, 'f'], [/\b(gee)\b/g, 'g'], [/\b(aitch|ach|ech)\b|एच/g, 'h']
];
const PIECE_WORDS: [RegExp, string][] = [
  [/\b(knight|night|nite|naait|ghoda|ghora|ghode|horse)\b|नाइट|घोड़ा|घोडा|घोड़े|घोड़े|घोडे/g, ' knight '],
  [/\b(rook|ruk|rukh|hathi|haathi|elephant)\b|रूक|रुक|हाथी/g, ' rook '],
  [/\b(bishop|bisop|oont|unt|camel)\b|बिशप|ऊँट|ऊंट/g, ' bishop '],
  [/\b(queen|kween|rani|wazir|vazir|vajir)\b|क्वीन|रानी|वज़ीर|वजीर/g, ' queen '],
  [/\b(king|raja)\b|किंग|राजा/g, ' king '],
  [/\b(pawn|porn|pyada|pyade|pyaada|piyada|sipahi)\b|प्यादा|प्यादे|प्यादों|सिपाही/g, ' pawn ']
];

/** Lower case, Devanagari digits, number and letter words, piece names (PRD 9 normaliser). */
export function normalise(text: string): string {
  let t = ' ' + text.toLowerCase().replace(/[०-९]/g, d => DIGITS[d]!).replace(/[.,!?।"“”'’]/g, ' ') + ' ';
  for (const [r, v] of PIECE_WORDS) t = t.replace(r, v);
  return t.replace(/\s+/g, ' ').trim();
}

const PIECE_LETTER: Record<string, string> = { knight: 'N', rook: 'R', bishop: 'B', queen: 'Q', king: 'K', pawn: '' };

/** Spoken square words to "e4": "ef three", "ई चार", "e 4". Only used on text that names a move. */
function squares(t: string): string {
  let s = ' ' + t + ' ';
  for (const [r, v] of LETTER_WORDS) s = s.replace(r, v);
  for (const [r, v] of NUMBER_WORDS) s = s.replace(r, v);
  return s.replace(/\b([a-h])\s+([1-8])\b/g, '$1$2').replace(/\s+/g, ' ').trim();
}

/** Find a legal move named in the text, as SAN, for the side to move in `fen`. */
export function parseMove(text: string, fen: string): string | null {
  let g: Chess;
  try { g = new Chess(fen); } catch { return null; }
  const legal = g.moves({ verbose: true });
  const t = squares(normalise(text));
  if (/\b(castle|castling|kesal)\b|कैसल/.test(t)) {
    const long = /\b(long|queen ?side|bada|bara)\b|बड़ा|लंबा/.test(t);
    const m = legal.find(x => x.san.startsWith(long ? 'O-O-O' : 'O-O') && (long || x.san.replace(/[+#]/, '') === 'O-O'));
    if (m) return m.san;
  }
  const sanToken = t.match(/\b([kqrbn]?[a-h]?[1-8]?x?[a-h][1-8](?:=?[qrbn])?)\b/gi);
  const piece = t.match(/\b(knight|rook|bishop|queen|king|pawn)\b/)?.[1];
  const sqs = [...t.matchAll(/\b([a-h][1-8])\b/g)].map(m => m[1]!);
  const to = sqs.at(-1);
  if (to) {
    const letter = piece != null ? PIECE_LETTER[piece] : undefined;
    let cands = legal.filter(m => m.to === to);
    if (letter !== undefined) cands = cands.filter(m => (m.piece === 'p' ? '' : m.piece.toUpperCase()) === letter);
    if (sqs.length > 1) { const from = sqs[sqs.length - 2]; const c = cands.filter(m => m.from === from); if (c.length) cands = c; }
    if (cands.length === 1) return cands[0]!.san;
    if (cands.length > 1 && letter === undefined) { const pawn = cands.filter(m => m.piece === 'p'); if (pawn.length === 1) return pawn[0]!.san; }
  }
  for (const tok of sanToken || []) {
    const clean = tok.replace(/^([kqrbn])/i, c => c.toUpperCase());
    const m = legal.find(x => x.san.replace(/[+#]/, '').toLowerCase() === clean.toLowerCase());
    if (m) return m.san;
  }
  return null;
}

const has = (t: string, ...rs: RegExp[]) => rs.some(r => r.test(t));

// Safety first: words a child might use when hurt or unsafe. Must be reviewed by a child-safety expert (PRD 8.8).
const DISTRESS = [
  /\b(hurt me|hits me|hit me|beat me|beats me|abuse|abused|touch(ed|es)? me|kill myself|want to die|suicide|self harm|cut myself|scared at home|unsafe)\b/,
  /मार(ता|ती|ते) है|मारते हैं|मुझे मारा|पीटता|पीटती|पीटते|गंदा छू|छूता है|मरना चाहता|मरना चाहती|मर जाना चाहता|आत्महत्या|खुद को चोट|डर लगता है घर|mujhe marta|mujhe maarta|marna chahta|marna chahti/
];
const EASE = [/\b(i can'?t do (it|this)|i can not do|too hard|i give up|i am bad at|i'?m bad at|i hate this|nahi hoga|nahin hoga|nahi ho raha|mushkil hai)\b/, /मुझसे नहीं होगा|नहीं हो रहा|नहीं होगा|मैं हार गया|बहुत मुश्किल|मुझे नहीं आता|मैं बुरा/];

const LESSON_NAMES: [RegExp, string][] = [
  [/italian|इटैलियन|इटालियन/, 'italian'], [/london|लंदन/, 'london'], [/caro|कारो/, 'caro'], [/queen'?s gambit|queens gambit|gambit|गैम्बिट|गैंबिट/, 'queens'],
  [/scotch|स्कॉच/, 'scotch'], [/french|फ्रेंच/, 'french'], [/sicilian|सिसिलियन/, 'sicilian'], [/king'?s indian|kings indian|किंग्स इंडियन/, 'kingsindian']
];

let glossaryIndex: [string, string][] | null = null;
function glossary(): [string, string][] {
  if (glossaryIndex) return glossaryIndex;
  const out: [string, string][] = [];
  for (const lang of ['en', 'hi'] as const) {
    const g = DICTS[lang].glossary as Record<string, { names: string[] }>;
    for (const [id, v] of Object.entries(g)) for (const n of v.names) out.push([normalise(n), id]);
  }
  out.sort((a, b) => b[0].length - a[0].length);
  return (glossaryIndex = out);
}
export function findTerm(t: string): string | null {
  const n = ' ' + normalise(t) + ' ';
  for (const [name, id] of glossary()) if (n.includes(' ' + name + ' ')) return id;
  return null;
}

/**
 * @param text what was heard or typed
 * @param fen the current position (to recognise moves), optional
 * @param lessons lesson ids that exist, for "teach me the Scotch"
 */
export function intent(text: string, fen?: string, lessons: string[] = []): Intent {
  const raw = text.toLowerCase().trim();
  const t = normalise(text);
  if (!t) return { kind: 'unknown' };
  if (has(raw, ...DISTRESS)) return { kind: 'distress' };
  if (has(raw, ...EASE)) return { kind: 'ease' };

  const question = has(t, /\b(why|how|what|where|which|who|kyu|kyun|kyon|kaise|kya|kahan|kaun|kaunsa|konsa)\b|क्यों|क्यूँ|कैसे|क्या|कहाँ|कहां|कौन|कौनसा|कौन सा|किस/);
  const whatIf = has(t, /\bwhat if\b|\bwhat about\b|\bif i (play|move|go)\b|\bagar\b|अगर|\bkya hoga\b|क्या होगा|तो क्या|\bhow about\b/);

  // Commands (short, no question words)
  if (!whatIf) {
    if (has(t, /\b(new game|naya game|start again|fresh game|free game|khula game|play again)\b|नया गेम|खुला गेम|नया खेल/)) return { kind: 'cmd', cmd: 'free' };
    if (has(t, /\b(go home|home|ghar chalo|main menu|back to home|exit|quit|band karo)\b|होम|घर चलो|बाहर चलो|बंद करो/) && !question) return { kind: 'cmd', cmd: 'home' };
    if (has(t, /\b(hint|ishara|ishaara|clue|help me|madad|give me a clue)\b|इशारा|हिंट|मदद करो|मदद/) && !has(t, /\bwhat is\b/)) return { kind: 'cmd', cmd: 'hint' };
    if (has(t, /\b(undo|take ?back|take (that|it|this) back|wapas|vapas|go back a move|back a move|chaal wapas|move back|takeback)\b|वापस|पीछे लो/)) return { kind: 'cmd', cmd: 'back' };
    if (has(t, /\b(easier|easy|aasan|asaan|slow down your|play weaker|weaker)\b|आसान/) && !question) return { kind: 'cmd', cmd: 'easier' };
    if (has(t, /\b(harder|stronger|tougher|mushkil khelo|play better|more difficult)\b|मुश्किल खेलो|मज़बूत खेलो|मजबूत खेलो|और मुश्किल/)) return { kind: 'cmd', cmd: 'harder' };
    if (has(t, /\b(repeat|say (it|that) again|phir se bolo|dobara bolo|again please)\b|फिर से बोलो|दोबारा बोलो|फिर बोलो/)) return { kind: 'cmd', cmd: 'repeat' };
    if (has(t, /\b(speak|talk|in|switch to)? ?english( mein| me| please)?\b|इंग्लिश|अंग्रेज़ी|अंग्रेजी/) && !has(t, /\bwhat\b/) && t.split(' ').length <= 5) return { kind: 'lang', lang: 'en' };
    if (has(t, /\b(speak|talk|in|switch to)? ?hindi( mein| me| please)?\b|हिंदी|हिन्दी/) && t.split(' ').length <= 5) return { kind: 'lang', lang: 'hi' };
  }
  if (has(t, /\b(are you (a )?(human|real|person|robot|computer|ai|machine)|who are you|tum kaun|aap kaun|insaan ho|human ho)\b|आप कौन हो|तुम कौन हो|इंसान हो|कंप्यूटर हो|रोबोट हो/)) return { kind: 'human' };

  // Teach me ... (lessons and stages)
  const teach = has(t, /\b(teach|learn|sikhao|sikha do|show me|lesson|seekhna|sikhna)\b|सिखाओ|सिखा दो|सीखना|सिखना|सबक/);
  for (const [r, id] of LESSON_NAMES) if (r.test(t) && (teach || !question) && lessons.includes(id)) return { kind: 'lesson', id };
  if (teach || !question) {
    if (has(t, /\bend ?game\b|एंड ?गेम|एंडगेम/)) return { kind: 'stage', stage: 'endgame' };
    if (has(t, /\bmid(dle)? ?game\b|मिड(ल|िल)? ?गेम/)) return { kind: 'stage', stage: 'middlegame' };
    if (has(t, /\bopenings?\b|ओपनिंग/) && teach) return { kind: 'stage', stage: 'opening' };
  }

  // Doubts
  if (whatIf) return { kind: 'whatIf', move: fen ? parseMove(text, fen) : null };
  if (has(t, /\b(why|kyu|kyun|kyon)\b.*\b(wrong|bad|mistake|galat|kharab|not good|stop|stopped|rok)|\b(wrong|galat|mistake|bad move)\b.*\b(why|kyu|kyun|kyon)\b|क्यों.*(गलत|ख़राब|खराब|रोका|गलती)|(गलत|ख़राब|खराब|गलती).*क्यों|\bwhat did i do wrong\b|\bwhere did i go wrong\b|मेरी गलती क्या|गलती कहाँ|\bwhat was wrong\b|\bwhy not\b|\bgalti (kya|kahan|kaha)\b|\b(kya|kahan) galti\b|क्या गलत किया|गलत क्या किया/)) return { kind: 'why' };
  if (has(t, /\b(threat\w*|attack(ing)?|dhamki|khatra|what do you want|what are you (trying|planning|going) to do|your plan|what will you do|aapka plan)\b|धमकी|ख़तरा|खतरा|आप क्या करना चाहते|तुम क्या करना चाहते|आपकी योजना|आप क्या करोगे/)) return { kind: 'threat' };
  if (has(t, /\b(who is (better|winning|ahead)|am i winning|am i losing|who is ahead|kaun jeet|kaun aage|kaun better|how am i doing|is it equal|evaluation|score)\b|कौन जीत|कौन आगे|कौन बेहतर|क्या मैं जीत|क्या मैं हार|बराबर है क्या/)) return { kind: 'better' };
  if (has(t, /\b(which opening|what opening|opening name|is opening|kaunsi opening|konsi opening|opening kaun|name of (this|the) opening)\b|कौन सी ओपनिंग|कौनसी ओपनिंग|ओपनिंग का नाम|ये कौन सी ओपनिंग/)) return { kind: 'opening' };
  if (has(t, /\b(what should i do|what do i do|what now|plan|what next|best move|kya karu|kya karoon|kya karun|kya khelu|kya kheloon|ab kya|next move|which move|kaunsi chaal|konsi chaal|suggest)\b|क्या करूँ|क्या करूं|क्या खेलूँ|क्या खेलूं|अब क्या|योजना|प्लान|कौन सी चाल|कौनसी चाल|अगली चाल/)) return { kind: 'plan' };
  // A move on its own ("knight f3") is a request to play it
  if (fen && !question && t.split(' ').length <= 6 && /[a-h][1-8]|castle|कैसल/.test(t)) { const m = parseMove(text, fen); if (m) return { kind: 'play', move: m }; }
  const term = findTerm(text);
  if (term && (question || has(t, /\b(meaning|mean|matlab|explain|define|samjhao|batao)\b|मतलब|समझाओ|बताओ/) || t.split(' ').length <= 3)) return { kind: 'define', term };

  if (has(t, /\b(weather|cricket|movie|song|joke|homework|food|game of|youtube|cartoon|school|birthday|pubg|free fire|minecraft|mausam|gaana|khana)\b|मौसम|गाना|खाना|फ़िल्म|फिल्म|स्कूल|मज़ाक|कार्टून/)) return { kind: 'offTopic' };
  return { kind: 'unknown' };
}
