// The learner's own words for "what were you thinking?" (spec 2027-01-01 coach deeper), sorted by rules on the device:
// Hindi, English and Hinglish. Nothing is guessed: what no rule knows is null, and the coach says so. Words are not stored.
import type { PieceSymbol, Square } from 'chess.js';
import type { Thought } from './types.ts';
import { intent, normalise } from './intent.ts';

/** What the words named: the piece or the square the learner meant. */
export interface About { piece?: PieceSymbol; sq?: Square }
export type Heard = { kind: 'distress' } | { kind: 'thought'; thought: Thought; about: About } | null;

const PIECE: Record<string, PieceSymbol> = { knight: 'n', rook: 'r', bishop: 'b', queen: 'q', king: 'k', pawn: 'p' };
const P = '(?:knight|rook|bishop|queen|king|pawn)';
/** Spelling differences of Hindi typing: the dot below a letter and the moon above it. */
const plain = (s: string) => s.normalize('NFD').replace(/\u093C/g, '').replace(/\u0901/g, '\u0902').normalize('NFC');

const NO = '(?:nahi|nahin|nhi|nai|nahi n)', NOT = '(?:did not|didn ?t|do not|don ?t|could not|couldn ?t|never|failed to)';
const UNSURE_WHAT = /\bknow what\b|\bkya (kar|khel|chal)\w*|क्या (कर|खेल|चल)/;
const MISSED = new RegExp([
  `\\b${NOT} (even |really )?(see|saw|notice|spot|realise|realize|expect|look|check)\\b`, '\\b(did not|didn ?t) know \\w', '\\b(missed|overlooked|forgot|unaware|oversight)\\b',
  `\\b${NO} (dekh|dikh|diya dhyan|socha tha ki)\\w*`, `\\b(dekh|dikh)\\w* (hi |to |bhi )?${NO}\\b`, `\\b(dhyan|dhyaan|nazar|najar) (hi |mein |me )?${NO}\\b`, '\\b(bhool|bhul|chook)\\w*', `\\bpata (hi )?${NO} (tha|chala)\\b`,
  'नहीं? (देख|दिख)', '(देखा|दिखा|देखी|दिखी|देखे|दिखे)( ही| तो)? नही', '(ध्यान|नजर)( ही| में)? नही', 'भूल', 'चूक', 'पता( ही)? नहीं? (था|चला)',
  '\\b(thought|laga|lga|socha)\\b.*\\b(safe|protected|guarded|surakshit|free)\\b', '(लगा|सोचा).*सुरक्षित'
].join('|'));
const HURRY = new RegExp([
  '\\b(hurry|hurried|rushed|rushing|too fast|too quick\\w*|without thinking|mis ?click\\w*|mouse slip|by mistake|by accident)\\b', `\\b${NOT} think\\b`, '\\b(no|low on|short of|less) time\\b',
  '\\bbina (soche|sochey|dekhe)\\b', `\\bsoch\\w* (hi )?${NO}\\b`, '\\b(time|samay|waqt) (kam|nahi|nhi|khatam)\\b', '\\bgalti se\\b', '\\bjaldi (me|mein|mai|main)\\b', '\\bjaldbazi\\b',
  'बिना (सोचे|देखे)', 'सोच\\S*( ही)? नही', '(समय|टाइम|वक्त) (कम|नही|खत्म)', 'गलती से', 'जल्दी में', 'जल्दबाजी', 'हडबडी'
].join('|'));
const UNSURE = new RegExp([
  '\\b(no idea|not sure|no plan|random|randomly|confused|just played|just moved|nothing)\\b', `\\b${NOT} (know|understand)\\b`, '\\b(i )?dunno\\b',
  `\\b(pata|malum|maloom|samajh|samaj|kuch|idea|plan) (hi )?${NO}\\b`, `\\b${NO} pata\\b`, '\\b(aise|yu|yun|yuhi|yunhi) ?hi\\b', '\\b(tukka|confuse)\\b',
  '(पता|मालूम|समझ|कुछ|प्लान|योजना|आइडिया)( ही)? नही', 'नहीं? पता', '(ऐसे|यूं) ?ही', 'तुक्का', 'क(ं|न्)फ्यूज'
].join('|'));
const SAVE = '(safe\\w*|protect\\w*|sav(e|ing)|guard\\w*|hide|bach\\w*|bcha\\w*|surakshit|सुरक्षित|सेफ|बच\\S*)', HALT = '(stop\\w*|avoid\\w*|prevent\\w*|block\\w*|escape\\w*|bach\\w*|rok\\w*|nikal\\w*|बच\\S*|रोक\\S*|निकल\\S*)';
const KING = new RegExp([
  '\\b(castl\\w*|kesal|kaisal)\\b', 'कैसल', `king.*${SAVE}`, `${SAVE}.*king`,
  `(\\b(mate|checkmate|maat|mat|check)\\b|मात|चेक).*${HALT}`, `${HALT}.*(\\b(mate|checkmate|maat|check)\\b|मात|चेक)`
].join('|'));
const TRADE = /\b(trad(e|es|ed|ing)|exchang\w*|swap\w*|simplif\w*|adla|badli|badalna|badalne|barabari)\b|ट्रेड|एक्सचेंज|अदला|बदली|बदलना|बदलने|बराबरी/;
/** The other side as the one who takes or attacks. */
const THEIRS = new RegExp([
  '\\b(he|she|they|you|opponent|coach|computer)\\b.{0,20}\\b(tak(e|es|ing)|attack\\w*|captur\\w*|win|kill\\w*|threat\\w*|hit)\\b', '\\b(was|is|were|being|got|get) (being |getting )?(attacked|taken|captured|threatened|hit)\\b',
  '\\b(wo|woh|vo|voh|aap|tum|coach|saamne|samne)\\b.*\\b(mera|meri|mere)\\b.*\\b(maar|mar|le|attack|hamla)\\w*', '(वो|वह|आप|तुम|कोच|सामने).*(मेरा|मेरी|मेरे).*(मार|ले |ले$|लेत|हमल|अटैक)'
].join('|'));
const DEFEND = new RegExp([
  `\\b(defen[dcs]\\w*|protect\\w*|sav(e|ed|ing)|guard\\w*|cover\\w*|support\\w*|safe\\w*|escap\\w*|run away|danger|los(e|ing)|avoid\\w*|block\\w*|stop\\w*|prevent\\w*)\\b`,
  '\\b(bach|bcha|rok|sambhal|hata|bhaga)\\w*', '\\b(raksha|surakshit|khatra|khatre|sahara|pit (raha|rahi|rahe|jata|jati|jaata|jaati))\\b',
  'बच|रक्षा|सुरक्षित|खतर|पिट|रोक|सहारा|हटा|भगा|डिफें|सेफ|संभाल|सम्भाल'
].join('|'));
const ATTACK = new RegExp([
  '\\b(attack\\w*|threat\\w*|check\\w*|mat(e|ing)|win\\w*|tak(e|ing)|took|captur\\w*|kill\\w*|grab\\w*|fork\\w*|pin|pinn\\w*|trap\\w*|hit|pressur\\w*|chas\\w*|sacrific\\w*|aggressive\\w*)\\b',
  '\\b(hamla|hamle|hmla|maar\\w*|marna|marne|marke|maru|lena|le lu|le loon|jeet\\w*|pakad\\w*|fasa\\w*|phasa\\w*|dhamki|shah|sheh|maat|kurbani|dabav|dabaav)\\b',
  'हमल|अटैक|चेक|मात|मार|जीत|लेना|लेने|ले लूं|पकड|फसा|फंसा|धमकी|शह|फोर्क|पिन|दबाव|कुर्बान|वार कर'
].join('|'));
const PLACE = new RegExp([
  '\\b(square\\w*|develop\\w*|improv\\w*|position\\w*|activ\\w*|cent(re|er)|control\\w*|space|better (place|spot)|good (place|spot)|bring\\w*|open\\w*|forward|push\\w*|promot\\w*|advance\\w*)\\b',
  '\\b(behtar|behtr|jagah|jagh|ghar|bahar|baahar|nikal\\w*|beech|bich|aage|khol\\w*)\\b', 'बेहतर|जगह|घर|बाहर|निकाल|सेंटर|बीच|आगे|खोल|डेवलप|विकास|कंट्रोल|पोजीशन|पोजिशन'
].join('|'));
const HASTE = /\b(quick\w*|fast|jaldi|jldi|time)\b|जल्दी/;

const MINE = '(?:my|mera|mere|meri|apna|apne|apni|मेरा|मेरे|मेरी|अपना|अपने|अपनी)', YOURS = '(?:his|her|your|their|opponent s|uska|uske|uski|aapka|aapke|aapki|tumhara|tumhare|tumhari|unka|unke|unki|उसका|उसके|उसकी|आपका|आपके|आपकी|तुम्हारा|तुम्हारे|तुम्हारी|उनका|उनके|उनकी)';

/** The one piece or square the words are about. With two that could be meant, none: the coach then answers in general. */
function about(t: string, a: Thought): About {
  if (a !== 'attack' && a !== 'defend') return {};
  const not = a === 'attack' ? MINE : YOURS, found = new Set<PieceSymbol>();
  for (const m of t.matchAll(new RegExp(`(?<= |^)(\\S+ )?(${P})s?(?= |$)( \\S+)?`, 'g'))) {
    const pre = (m[1] ?? '').trim(), post = (m[3] ?? '').trim();
    if (new RegExp(`^${not}$`).test(pre) || /^(with|from|by|using)$/.test(pre) || /^(se|से)$/.test(post)) continue;
    found.add(PIECE[m[2]!]!);
  }
  const sqs = [...new Set([...t.matchAll(/\b([a-h][1-8])\b/g)].map(m => m[1]!))];
  return { ...(found.size === 1 ? { piece: [...found][0]! } : {}), ...(sqs.length === 1 && !found.size ? { sq: sqs[0] as Square } : {}) };
}

/** What the learner said, sorted into one thought. */
export function hearThought(text: string): Heard {
  const t = plain(normalise(plain(text))).replace(/[-–,;:()]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  // "The bishop takes" in Hindi uses the word for hitting: about a piece it is chess, about anyone else it is heard first.
  const rest = t.replace(new RegExp(`\\b${P} (को |ko )?(मार(ता|ती|ते)|maa?r(ta|ti|te)) (है|हैं|hai|hain)`, 'g'), ' ');
  if (rest.trim() && (intent(rest).kind === 'distress' || intent(text).kind === 'distress' && rest === t)) return { kind: 'distress' };
  const is = (thought: Thought): Heard => ({ kind: 'thought', thought, about: about(t, thought) });
  if (UNSURE_WHAT.test(t)) return is('unsure');
  if (MISSED.test(t)) return is('missed');
  if (HURRY.test(t)) return is('hurry');
  if (UNSURE.test(t)) return is('unsure');
  if (KING.test(t)) return is('king');
  if (TRADE.test(t)) return is('trade');
  if (THEIRS.test(t) || DEFEND.test(t)) return is('defend');
  if (ATTACK.test(t)) return is('attack');
  if (PLACE.test(t)) return is('place');
  return HASTE.test(t) ? is('hurry') : null;
}
