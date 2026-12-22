// Coach ka dimaag: levels, phases, lessons aur bolne wali lines. Screen ka code index.html mein hai.
import { Chess } from './chess.js';

export const win = s => s.mate != null ? (s.mate > 0 ? 100 : 0) : 100 / (1 + Math.exp(-0.00368208 * s.cp));
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export function phase(fen, ply) {
  const pieces = fen.split(' ')[0].replace(/[^nbrqNBRQ]/g, '').toLowerCase();
  if ([...pieces].reduce((a, c) => a + VAL[c], 0) <= 26) return 'endgame';
  return ply < 18 ? 'opening' : 'middlegame';
}

// before: engine lines for the student's position; after: engine line for the reply position (opponent's view)
export function judge(before, uci, after) {
  const best = win(before[0]);
  const isBest = before[0].pv[0] === uci;
  const now = isBest ? best : after ? 100 - win(after[0]) : best;
  const loss = Math.max(0, best - now);
  const only = isBest && before[1] && best - win(before[1]) >= 15;
  const kind = loss < 12 ? (only ? 'great' : 'ok') : now >= 55 ? 'missed' : 'danger';
  return { kind, loss, now, best };
}

// Coach apna move level ke hisaab se chunta hai: 0 aasan, 3 poori taakat
export function pickReply(lines, level, rnd = Math.random) {
  const room = [16, 9, 4, 0][level], top = win(lines[0]);
  if (lines[0].mate > 0) return lines[0].pv[0];
  const ok = lines.filter(l => top - win(l) <= room);
  return ok[Math.floor(rnd() * ok.length)].pv[0];
}

export function toSan(fen, pv, max = 6) {
  const g = new Chess(fen), out = [];
  for (const u of pv.slice(0, max)) {
    try { out.push(g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san); } catch { break; }
  }
  return out;
}

const NAME = {
  hi: { p: 'प्यादा', n: 'घोड़ा', b: 'बिशप', r: 'रूक', q: 'क्वीन', k: 'किंग' },
  en: { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }
};
export const pieceName = (t, lang) => (NAME[lang] || NAME.en)[t];
const obl = n => ({ 'प्यादा': 'प्यादे', 'घोड़ा': 'घोड़े' })[n] || n; // 'को' se pehle ka roop

export const LINES = {
  hi: {
    hello: 'नमस्ते। मैं आपका चेस कोच हूँ। हम साथ खेलेंगे, और मैं बोलकर सिखाऊँगा। कुछ भी पूछना हो तो बोर्ड के बाहर कहीं भी छुओ और बोलो।',
    danger: a => `रुको, ये चाल वापस लेते हैं। हर चाल से पहले खुद से पूछो, सामने वाला अब क्या करेगा? ${a.cap ? `यहाँ मैं आपका ${a.cap} मार लेता।` : `यहाँ मेरे पास ${a.sq} पर ज़ोरदार जवाब था।`} दोबारा सोचो।`,
    missed: () => 'चाल बुरी नहीं है, पर यहाँ इससे कहीं बेहतर मौका है। तीन चीज़ें देखो, चेक, फिर मारने वाली चालें, फिर धमकी। दोबारा कोशिश करो।',
    hint: a => `एक इशारा देता हूँ। अपने ${obl(a.piece)} को देखो, जो ${a.from} पर है।`,
    show: a => `ये देखो। ${obl(a.piece)} को ${a.to} पर ले जाओ। चाल खेलो, फिर सोचो कि ये क्यों अच्छी है।`,
    great: ['शाबाश। यही सबसे सही चाल थी।', 'बहुत बढ़िया। आपने अकेली सही चाल ढूँढ ली।', 'वाह, बिल्कुल सही देखा।'],
    middlegame: 'अब मिडिलगेम शुरू। यहाँ रटना नहीं, योजना चाहिए। देखो, आपका सबसे सुस्त मोहरा कौन सा है? पहले उसे काम पर लगाओ। और देखो कि मैं क्या करना चाहता हूँ।',
    endgame: 'अब एंडगेम है। अब किंग छुपता नहीं, लड़ता है। किंग को बीच में लाओ, और देखो कौन सा प्यादा आगे जाकर क्वीन बन सकता है।',
    detour: a => `इस ओपनिंग में यहाँ ${obl(a.piece)} को ${a.to} पर लाते हैं। पहले यही लाइन सीख लेते हैं।`,
    youWin: 'शह और मात। आप जीत गए, बहुत बढ़िया खेले। नया गेम चाहिए तो बोलो, नया गेम।',
    iWin: 'शह और मात। इस बार मैं जीता। हार से ही सीखते हैं। चाहो तो पूछो, मेरी गलती कहाँ हुई?',
    draw: 'गेम बराबरी पर खत्म हुआ। नया गेम चाहिए तो बोलो, नया गेम।',
    back: 'ठीक है, चाल वापस। आराम से सोचो।',
    free: 'चलो खुला गेम खेलते हैं। आप सफ़ेद हो, पहली चाल आपकी।',
    noai: 'अभी मैं खुलकर जवाब नहीं दे पा रहा। आप बोल सकते हो, इशारा दो, चाल वापस, एंडगेम सिखाओ, या नया गेम।',
    unheard: 'मैं सुन नहीं पाया। एक बार फिर बोलो।',
    recall: a => a.n ? 'आपकी बारी।' : 'अब बिना तीर के, याद से खेलो। जो चाल सीखी थी, वही खेलो।',
    goal: a => a.win,
    fix: 'ये आपके ही गेम की स्थिति है। पिछली बार यहाँ चूक हुई थी। इस बार सही चाल ढूँढो।',
    fixed: ['सही। इस बार आपने पकड़ लिया।', 'बहुत अच्छे। ये गलती अब ठीक हो रही है।'],
    easier: 'ठीक है, मैं थोड़ा आसान खेलूँगा।', harder: 'ठीक है, अब मैं और मज़बूत खेलूँगा।'
  },
  en: {
    hello: 'Hello. I am your chess coach. We will play together and I will teach by talking. To ask me anything, touch anywhere outside the board and speak.',
    danger: a => `Wait, let us take that back. Before every move ask yourself, what will my opponent do now? ${a.cap ? `Here I would take your ${a.cap}.` : `Here I had a strong reply on ${a.sq}.`} Think again.`,
    missed: () => 'Not a bad move, but there is a much better chance here. Look for checks, then captures, then threats. Try again.',
    hint: a => `Here is a hint. Look at your ${a.piece} on ${a.from}.`,
    show: a => `Look here. Move the ${a.piece} to ${a.to}. Play it, then think about why it is good.`,
    great: ['Well done. That was the best move.', 'Excellent. You found the only good move.', 'Very well seen.'],
    middlegame: 'Now the middlegame begins. You need a plan, not memory. Which of your pieces is doing the least? Improve that one first, and watch what I want to do.',
    endgame: 'This is an endgame now. The king stops hiding and starts fighting. Bring it to the centre, and see which pawn can become a queen.',
    detour: a => `In this opening the ${a.piece} goes to ${a.to} here. Let us learn this line first.`,
    youWin: 'Checkmate. You win, very well played. Say new game to play again.',
    iWin: 'Checkmate. I win this time. We learn from losses. You can ask me where you went wrong.',
    draw: 'The game is a draw. Say new game to play again.',
    back: 'All right, move taken back. Take your time.',
    free: 'Let us play a free game. You are White, so you move first.',
    noai: 'I cannot answer freely right now. You can say hint, take back, teach me an endgame, or new game.',
    unheard: 'I did not catch that. Please say it again.',
    recall: a => a.n ? 'Your move.' : 'Now without arrows, from memory. Play the moves you learned.',
    goal: a => a.win,
    fix: 'This position is from your own game. Last time you slipped here. Find the right move this time.',
    fixed: ['Correct. You saw it this time.', 'Very good. This mistake is getting fixed.'],
    easier: 'All right, I will play a little easier.', harder: 'All right, I will play stronger now.'
  }
};

// line: poori opening. why: student ke har move ki wajah, usi order mein.
export const STAGES = [
  { id: 'basics', p: 'wp', hi: 'मोहरों की चाल', en: 'How the pieces move' },
  { id: 'opening', p: 'wn', hi: 'ओपनिंग', en: 'Opening' },
  { id: 'middlegame', p: 'wr', hi: 'मिडिलगेम', en: 'Middlegame' },
  { id: 'endgame', p: 'wq', hi: 'एंडगेम', en: 'Endgame' }
];
// goal: collect = saare kaale pyade maaro, best = sahi chaal, mate = maat, queen = pyada queen bane. win: ant mein bolne wali baat.
const basic = (p, thi, ten, fen, hi, en, whi, wen) => ({ phase: 'basics', p, t: { hi: thi, en: ten }, side: 'w', goal: 'collect', fen: fen + ' w - - 0 1', hi: [hi], en: [en], win: { hi: whi, en: wen } });
export const LESSONS = {
  rook: basic('wr', 'रूक', 'Rook', '8/3p3p/8/8/8/3p4/8/R7', 'ये रूक है। ये सीधा चलता है, ऊपर नीचे और दाएँ बाएँ, जितने घर चाहो। रूक से सारे काले प्यादे मारो।', 'This is the rook. It moves in straight lines, as far as you like. Capture all the black pawns with it.', 'रूक सीधी खुली लाइन में सबसे ताकतवर होता है।', 'A rook is strongest on an open straight line.'),
  bishop: basic('wb', 'बिशप', 'Bishop', '8/6p1/8/2p5/8/8/8/2B5', 'ये बिशप है। ये तिरछा चलता है, और हमेशा अपने ही रंग के घर पर रहता है। दोनों प्यादे मारो।', 'This is the bishop. It moves diagonally and always stays on one colour. Capture both pawns.', 'बिशप को लंबी खुली तिरछी लाइन पसंद है।', 'A bishop loves a long open diagonal.'),
  queen: basic('wq', 'क्वीन', 'Queen', '8/1p5p/8/4p3/8/8/1p6/3Q4', 'ये क्वीन है, सबसे ताकतवर मोहरा। ये रूक और बिशप, दोनों की तरह चलती है। सारे प्यादे मारो।', 'This is the queen, the strongest piece. She moves like a rook and a bishop together. Capture all the pawns.', 'क्वीन ताकतवर है, इसलिए उसे बहुत जल्दी बाहर मत निकालो।', 'The queen is strong, so do not bring her out too early.'),
  king: basic('wk', 'किंग', 'King', '8/8/8/2p5/8/4p3/8/4K3', 'ये किंग है। ये हर तरफ़ चलता है, पर सिर्फ़ एक घर। जिस घर पर हमला हो, वहाँ किंग नहीं जा सकता। दोनों प्यादे मारो।', 'This is the king. It moves in any direction, but only one square, and never onto an attacked square. Capture both pawns.', 'किंग को बचाना ही पूरा खेल है।', 'Keeping the king safe is what the game is about.'),
  knight: basic('wn', 'घोड़ा', 'Knight', '8/8/3p4/8/2p1p3/8/8/1N6', 'ये घोड़ा है। ये ढाई घर चलता है, दो घर सीधा और एक घर मुड़कर। यही अकेला मोहरा है जो कूद सकता है। सारे प्यादे मारो।', 'This is the knight. It goes two squares straight and one to the side, and it can jump. Capture all the pawns.', 'घोड़ा बीच में सबसे ज़्यादा घरों पर नज़र रखता है।', 'A knight controls the most squares from the centre.'),
  pawn: basic('wp', 'प्यादा', 'Pawn', '8/8/2p5/8/8/3p4/4P3/8', 'ये प्यादा है। ये सीधा आगे चलता है, पर तिरछा मारता है। दोनों प्यादे मारो, और आखिरी लाइन तक पहुँचकर क्वीन बनो।', 'This is the pawn. It moves straight ahead but captures diagonally. Capture both pawns, then reach the last row and become a queen.', 'हर प्यादे में एक क्वीन छुपी होती है।', 'Every pawn has a queen hidden inside.'),
  italian: { phase: 'opening', p: 'wb', t: { hi: 'इटैलियन गेम', en: "Italian Game" }, name: 'Italian Game', side: 'w',
    line: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O',
    hi: ['इटैलियन गेम सीखते हैं। पहला नियम, बीच पर कब्ज़ा। प्यादा e4 पर लाओ। इससे बिशप और क्वीन का रास्ता भी खुलता है।',
      'अब घोड़ा f3 पर। एक ही चाल में मोहरा बाहर आया, और मेरे e5 पर हमला भी हो गया।',
      'अब बिशप c4 पर। इसकी नज़र f7 पर है, जो मेरे किंग के पास सबसे कमज़ोर घर है।',
      'अब छोटा प्यादा c3 पर। ये आगे d4 खेलने की तैयारी है, ताकि बीच आपका हो जाए।',
      'अब d3। जल्दी मत करो। e4 को मज़बूत करो और दूसरे बिशप का रास्ता खोलो।',
      'अब कैसल करो। किंग को दो घर दाईं तरफ़ ले जाओ। हमला करने से पहले किंग सुरक्षित होना चाहिए।'],
    en: ['Let us learn the Italian Game. Rule one, take the centre. Move the pawn to e4. It also opens the bishop and the queen.',
      'Now the knight to f3. One move, two jobs. It comes out and attacks my pawn on e5.',
      'Now the bishop to c4. It looks at f7, the weakest square near my king.',
      'Now the pawn to c3. This prepares d4, so that the centre becomes yours.',
      'Now d3. No hurry. Support e4 and open the way for your other bishop.',
      'Now castle. Move the king two squares to the right. Make the king safe before you attack.'],
    end: { hi: 'ओपनिंग पूरी हुई। अब योजना ये है, b1 का घोड़ा d2 होकर f1 और फिर g3 जाएगा, और सही समय पर d4 खेलोगे। अब आप खुद सोचकर खेलो।',
      en: 'The opening is done. The plan now is knight from b1 to d2, f1 and g3, and d4 at the right time. Now think and play on your own.' } },
  london: { phase: 'opening', p: 'wb', t: { hi: 'लंदन सिस्टम', en: "London System" }, name: 'London System', side: 'w',
    line: 'd4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6 Bg3 O-O',
    hi: ['लंदन सिस्टम सीखते हैं। इसमें रटना कम है। प्यादा d4 पर लाओ।',
      'अब बिशप f4 पर। e3 खेलने से पहले इसे बाहर लाते हैं, वरना ये अंदर बंद हो जाएगा।',
      'अब e3। इससे d4 मज़बूत हुआ और दूसरा बिशप खुल गया।', 'अब घोड़ा f3 पर। ये e5 घर पर नज़र रखता है।',
      'अब c3। मैंने c5 से d4 पर दबाव डाला, आप उसे सहारा दो। ये प्यादों का पिरामिड है।',
      'अब b1 वाला घोड़ा d2 पर। यहाँ से ये e4 में मदद करेगा।', 'बिशप को g3 पर हटाओ। मैं इसे मारूँ तो h वाला प्यादा लेगा, और आपका रूक खुल जाएगा।'],
    en: ['Let us learn the London System. It needs little memory. Move the pawn to d4.',
      'Now the bishop to f4. Bring it out before e3, or it gets locked in.', 'Now e3. It supports d4 and opens the other bishop.',
      'Now the knight to f3. It watches the e5 square.', 'Now c3. I pressed d4 with c5, so support it. This is the pawn pyramid.',
      'Now the knight from b1 to d2. From there it helps with e4.', 'Move the bishop back to g3. If I take it, your h pawn takes back and your rook opens up.'],
    end: { hi: 'लंदन की जमावट पूरी। योजना है घोड़ा e5 पर, बिशप d3 पर, और फिर किंग की तरफ़ हमला। अब आप खेलो।',
      en: 'The London setup is ready. The plan is knight to e5, bishop to d3, then attack the king side. Now you play.' } },
  queens: { phase: 'opening', p: 'wp', t: { hi: 'क्वीन्स गैम्बिट', en: "Queen's Gambit" }, name: "Queen's Gambit", side: 'w',
    line: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7',
    hi: ['क्वीन्स गैम्बिट सीखते हैं। प्यादा d4 पर लाओ।', 'अब c4। आप किनारे का प्यादा देकर मेरा बीच वाला प्यादा हटाना चाहते हो।',
      'अब घोड़ा c3 पर। d5 पर दबाव बढ़ाओ।', 'अब बिशप g5 पर। मेरा f6 वाला घोड़ा d5 को बचा रहा है, आप उसी को बाँध रहे हो।',
      'अब e3। c4 को सहारा मिला और दूसरा बिशप खुला।', 'अब घोड़ा f3 पर। लगभग सारे मोहरे बाहर, अब कैसल की तैयारी।'],
    en: ["Let us learn the Queen's Gambit. Move the pawn to d4.", 'Now c4. You offer a side pawn to remove my centre pawn.',
      'Now the knight to c3. Add pressure on d5.', 'Now the bishop to g5. My knight on f6 defends d5, and you pin it.',
      'Now e3. It supports c4 and opens the other bishop.', 'Now the knight to f3. Your pieces are nearly all out. Get ready to castle.'],
    end: { hi: 'ओपनिंग पूरी। योजना है रूक को c1 पर लाना और c लाइन पर दबाव बनाना। अब आप खेलो।',
      en: 'The opening is done. The plan is rook to c1 and pressure on the c file. Now you play.' } },
  caro: { phase: 'opening', p: 'bp', t: { hi: 'कारो कान', en: "Caro-Kann" }, name: 'Caro-Kann', side: 'b',
    line: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6',
    hi: ['कारो कान सीखते हैं। इस बार आप काले हो। मैंने e4 खेला, आप c6 खेलो। ये अगली चाल d5 की तैयारी है।',
      'अब d5। मेरे बीच पर सीधा हमला, और पीछे c6 का सहारा।', 'अब d5 वाले प्यादे से e4 पर मारो।',
      'अब बिशप f5 पर। ये खुलकर बाहर आया और मेरे घोड़े पर हमला भी किया।', 'मैंने बिशप पर हमला किया। उसे g6 पर हटाओ।',
      'ध्यान दो, मैं h5 खेलकर आपका बिशप फँसाना चाहता हूँ। h6 खेलो, ताकि बिशप के पास h7 पर जगह रहे।'],
    en: ['Let us learn the Caro-Kann. This time you are Black. I played e4, you play c6. It prepares d5.',
      'Now d5. A direct hit on my centre, with c6 behind it.', 'Now take on e4 with the d5 pawn.',
      'Now the bishop to f5. It comes out freely and attacks my knight.', 'I attacked your bishop. Move it back to g6.',
      'Careful, I want to play h5 and trap your bishop. Play h6, so that it has the h7 square.'],
    end: { hi: 'ओपनिंग पूरी। आपकी जमावट मज़बूत है। योजना है घोड़े d7 और f6 पर, फिर e6 और कैसल। अब आप खेलो।',
      en: 'The opening is done. Your position is solid. The plan is knights to d7 and f6, then e6 and castle. Now you play.' } },
  fork: { phase: 'middlegame', p: 'wn', t: { hi: 'फोर्क', en: "Fork" }, goal: 'best', win: { hi: 'फोर्क में सामने वाला एक ही मोहरा बचा सकता है। हर चाल पर देखो, घोड़ा कहाँ दो निशाने लगा सकता है।', en: 'In a fork only one piece can be saved. On every move, look for a square where your knight hits two targets.' }, name: 'Knight fork', side: 'w', fen: 'r3k2r/ppp2ppp/2n5/3N4/8/8/PPP2PPP/R3K2R w KQkq - 0 1', best: 'Nxc7+',
    hi: ['मिडिलगेम का पहला हथियार, फोर्क। एक मोहरा, दो निशाने। देखो, आपका घोड़ा कहाँ जाकर मेरे किंग और रूक दोनों पर हमला करेगा?'],
    en: ['The first weapon of the middlegame is the fork. One piece, two targets. Where can your knight attack my king and rook together?'] },
  pin: { phase: 'middlegame', p: 'wr', t: { hi: 'पिन', en: 'Pin' }, name: 'Pin', goal: 'best', side: 'w', fen: '4k3/8/3p4/4n3/8/8/3P2PP/4R1K1 w - - 0 1', best: 'd4',
    win: { hi: 'जो मोहरा हिल नहीं सकता, उस पर और हमला करो। पिन का यही फ़ायदा है।', en: 'When a piece cannot move, attack it again. That is the power of a pin.' },
    hi: ['मेरा घोड़ा बँधा हुआ है। वो हटा, तो पीछे मेरा किंग रूक के सामने आ जाएगा। अब इस बँधे घोड़े पर सबसे सस्ते मोहरे से हमला करो।'],
    en: ['My knight is pinned. If it moves, my king is open to your rook. Attack the pinned knight with your cheapest piece.'] },
  backrank: { phase: 'middlegame', p: 'wr', t: { hi: 'आखिरी लाइन की मात', en: 'Back rank mate' }, name: 'Back rank mate', goal: 'mate', side: 'w', fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', best: 'Rd8#',
    win: { hi: 'मेरा किंग अपने ही प्यादों के पीछे फँस गया। अपने गेम में एक प्यादा आगे करके किंग के लिए खिड़की बनाओ।', en: 'My king was trapped behind its own pawns. In your games, push one pawn to give your king a window.' },
    hi: ['मेरा किंग अपने ही प्यादों के पीछे बंद है। एक चाल में मात ढूँढो।'], en: ['My king is shut in behind its own pawns. Find mate in one.'] },
  opera: { phase: 'middlegame', p: 'wq', t: { hi: 'ओपेरा गेम', en: "Opera Game" }, goal: 'mate', win: { hi: 'मॉर्फी ने क्वीन दे दी, क्योंकि मात सबसे बड़ी चीज़ है। हर मोहरा हमले में शामिल था।', en: 'Morphy gave up his queen because checkmate is worth more than any piece. Every piece joined the attack.' }, name: 'Morphy, Opera Game 1858', side: 'w', fen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 1 16', best: 'Qb8+',
    hi: ['ये मशहूर ओपेरा गेम है, पॉल मॉर्फी ने अठारह सौ अट्ठावन में खेला था। दो चाल में मात है। इशारा, सबसे महँगा मोहरा देने से मत डरो।'],
    en: ['This is the famous Opera Game, played by Paul Morphy in 1858. There is mate in two. Hint, do not fear giving up your most valuable piece.'] },
  sacrifice: { phase: 'middlegame', p: 'wb', t: { hi: 'किंग पर हमला', en: "King attack" }, goal: 'best', win: { hi: 'बिशप देकर किंग बाहर आ गया। अब घोड़ा g5 पर और क्वीन h5 पर आती है। हमला तभी करो जब तीन मोहरे साथ हों।', en: 'The bishop dragged the king out. Next come the knight to g5 and the queen to h5. Attack when three pieces can join.' }, name: 'Greek gift', side: 'w', fen: 'r1bq1rk1/pppn1ppp/2n1p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 1', best: 'Bxh7+',
    hi: ['अब किंग पर हमला। मेरे किंग के पास बचाव का घोड़ा नहीं है। आपके बिशप, घोड़ा और क्वीन, तीनों वहाँ पहुँच सकते हैं। पहली चाल कौन सी होगी?'],
    en: ['Now an attack on the king. No knight guards my king. Your bishop, knight and queen can all get there. What is the first move?'] },
  opposition: { phase: 'endgame', p: 'wk', t: { hi: 'अपोज़ीशन', en: "Opposition" }, goal: 'queen', win: { hi: 'किंग आगे, प्यादा पीछे। अपोज़ीशन लेकर ही रास्ता खुलता है।', en: 'King in front, pawn behind. The opposition is what opens the road.' }, name: 'Opposition', side: 'w', fen: '8/4k3/8/3K4/8/4P3/8/8 w - - 0 1', best: 'Ke5',
    hi: ['एंडगेम का सबसे ज़रूरी सबक, अपोज़ीशन। जब दोनों किंग आमने सामने हों, तो जिसकी बारी है उसी को हटना पड़ता है। ऐसी चाल ढूँढो कि हमारे किंग आमने सामने आ जाएँ और बारी मेरी हो। यहाँ सिर्फ़ एक चाल जीतती है।'],
    en: ['The most important endgame lesson, the opposition. When the kings face each other, whoever must move has to give way. Find the move that puts our kings face to face with me to move. Only one move wins here.'] },
  lucena: { phase: 'endgame', p: 'wr', t: { hi: 'रूक का पुल', en: "Rook bridge" }, goal: 'queen', win: { hi: 'पुल बनाकर रूक ने चेक रोक लिए। रूक एंडगेम में ये तरीका बार बार काम आता है।', en: 'The rook built a bridge and stopped the checks. You will use this again and again.' }, name: 'Lucena, rook endgame', side: 'w', fen: '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1', best: 'Rd1+',
    hi: ['रूक एंडगेम, लुसेना पोज़ीशन। आपका प्यादा क्वीन बनने से एक कदम दूर है, पर आपका किंग रास्ते में है। पहले मेरे किंग को दूर भगाओ, फिर रूक से पुल बनाओ।'],
    en: ['A rook endgame, the Lucena position. Your pawn is one step from becoming a queen, but your own king is in the way. First push my king away, then build a bridge with the rook.'] },
  queenmate: { phase: 'endgame', p: 'wq', t: { hi: 'क्वीन से मात', en: "Queen mate" }, goal: 'mate', win: { hi: 'डिब्बा छोटा करो, किंग को पास लाओ, फिर मात। यही तरीका हर बार चलेगा।', en: 'Shrink the box, bring the king, give mate. It works every time.' }, name: 'Queen mate', side: 'w', fen: '8/8/8/4k3/8/8/4K3/1Q6 w - - 0 1',
    hi: ['क्वीन और किंग से मात देना सीखो। क्वीन से मेरे किंग का डिब्बा छोटा करते जाओ, फिर अपना किंग पास लाओ। ध्यान रहे, मेरे पास चलने की जगह बचे, वरना स्टेलमेट हो जाएगा।'],
    en: ['Learn to mate with queen and king. Use the queen to shrink the box around my king, then bring your own king closer. Leave me a move, or it is stalemate.'] }
};

// Chhote commands turant samajhne ke liye. Baaki sab AI ke paas jaata hai.
export function intent(text) {
  const t = text.toLowerCase().trim();
  if (t.split(/\s+/).length > 7) return null;
  if (/\b(why|how|what|where|kyu|kyun|kyon|kaise|kya|kahan)\b|क्यों|कैसे|क्या|कहाँ|कहां/.test(t)) return null;
  const has = r => r.test(t);
  if (has(/italian|इटैलियन|इटालियन/)) return { lesson: 'italian' };
  if (has(/london|लंदन/)) return { lesson: 'london' };
  if (has(/caro|कारो/)) return { lesson: 'caro' };
  if (has(/gambit|गैम्बिट|गैंबिट/)) return { lesson: 'queens' };
  if (has(/end ?game|एंड ?गेम|एंडगेम/)) return { next: 'endgame' };
  if (has(/mid(dle)? ?game|मिड(ल|िल)? ?गेम/)) return { next: 'middlegame' };
  if (has(/opening|ओपनिंग/)) return { next: 'opening' };
  if (has(/new game|naya game|नया गेम|free game|khula game|खुला गेम/)) return { cmd: 'free' };
  if (has(/\bhome\b|होम|ghar chalo|घर चलो|बाहर चलो/)) return { cmd: 'home' };
  if (has(/hint|ishara|इशारा|हिंट/)) return { cmd: 'hint' };
  if (has(/undo|take ?back|wapas|vapas|वापस/)) return { cmd: 'back' };
  if (has(/^(speak |in )?english|english (mein|me)\b|इंग्लिश|अंग्रेज़ी|अंग्रेजी/)) return { lang: 'en' };
  if (has(/^(speak |in )?hindi|hindi (mein|me)\b|हिंदी|हिन्दी/)) return { lang: 'hi' };
  if (has(/easier|aasan|आसान/)) return { cmd: 'easier' };
  if (has(/harder|mushkil|मुश्किल/)) return { cmd: 'harder' };
  return null;
}
