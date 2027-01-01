import { describe, expect, test } from 'vitest';
import { hearThought, type About } from './own-words.ts';
import { replyTo } from './think.ts';
import type { Thought } from './types.ts';

const SAID: [string, Thought | 'distress' | null, About?][] = [
  // attack
  ['I wanted to attack the queen', 'attack', { piece: 'q' }], ['I thought I could win a pawn', 'attack', { piece: 'p' }], ['trying to checkmate him', 'attack'], ['I want to take the knight with my bishop', 'attack', { piece: 'n' }],
  ['mujhe rani maarni thi', 'attack', { piece: 'q' }], ['main ghode pe hamla karna chahta tha', 'attack', { piece: 'n' }], ['check dena tha', 'attack'], ['pyada lena tha', 'attack', { piece: 'p' }], ['fork banana tha', 'attack'],
  ['मुझे क्वीन मारनी थी', 'attack', { piece: 'q' }], ['मैं रूक पर हमला करना चाहता था', 'attack', { piece: 'r' }], ['चेक देना था', 'attack'], ['मात देने की कोशिश थी', 'attack'], ['घोड़े से हमला करना था', 'attack', {}], ['मैं आपका प्यादा जीतना चाहती थी', 'attack', { piece: 'p' }], ['wo ghoda maarna tha', 'attack', { piece: 'n' }],
  ['I wanted to hit e5', 'attack', { sq: 'e5' }],
  // defend
  ['I wanted to protect my knight', 'defend', { piece: 'n' }], ['my rook was under attack so I had to save it', 'defend', { piece: 'r' }], ['you were attacking my bishop', 'defend', { piece: 'b' }], ['I did not want to lose my pawn', 'defend', { piece: 'p' }], ['my queen was attacked', 'defend', { piece: 'q' }],
  ['mera ghoda pit raha tha', 'defend', { piece: 'n' }], ['ghode ko bachana tha', 'defend', { piece: 'n' }], ['wo mera haathi maar leta', 'defend', { piece: 'r' }], ['e4 wale ko sahara dena tha', 'defend', { sq: 'e4' }],
  ['अपने बिशप को बचाना था', 'defend', { piece: 'b' }], ['मेरा घोड़ा ख़तरे में था', 'defend', { piece: 'n' }], ['आप मेरी रानी मार लेते', 'defend', { piece: 'q' }], ['हाथी को सहारा देना था', 'defend', { piece: 'r' }],
  // king
  ['I wanted to castle quickly', 'king'], ['keep my king safe', 'king'], ['I had to stop the checkmate', 'king'], ['raja ko bachana tha', 'king'], ['maat rokni thi', 'king'], ['राजा को सुरक्षित करना था', 'king'], ['कैसल करना था', 'king'], ['मात से बचना था', 'king'],
  // trade
  ['I wanted to trade queens', 'trade'], ['exchange the bishops', 'trade'], ['mohre badalna tha', 'trade'], ['घोड़ा बदलना था', 'trade'], ['क्वीन एक्सचेंज करनी थी', 'trade'],
  // place
  ['I wanted to put my knight on a better square', 'place'], ['develop the bishop', 'place'], ['control the centre', 'place'], ['ghode ko achhi jagah le jana tha', 'place'], ['oont bahar nikalna tha', 'place'], ['बिशप को बाहर निकालना था', 'place'], ['बीच में जगह चाहिए थी', 'place'], ['प्यादा आगे बढ़ाना था', 'place'],
  // missed
  ["I didn't see the knight", 'missed'], ['I missed it', 'missed'], ['I thought it was protected', 'missed'], ['I did not notice the attack', 'missed'], ['forgot about the bishop', 'missed'], ["I didn't know he could take it", 'missed'],
  ['maine dekha hi nahi', 'missed'], ['rani dikhi nahi', 'missed'], ['dhyan nahi diya', 'missed'], ['bhool gaya tha', 'missed'], ['mujhe laga wo safe hai', 'missed'], ['मैंने घोड़ा देखा ही नहीं', 'missed'], ['ध्यान नहीं गया', 'missed'], ['मुझे दिखा नहीं', 'missed'], ['मैं भूल गई', 'missed'], ['पता नहीं था कि वो मार लेगा', 'missed'],
  // hurry
  ['I played too fast', 'hurry'], ['I was in a hurry', 'hurry'], ['played without thinking', 'hurry'], ['jaldi mein chal diya', 'hurry'], ['bina soche khel diya', 'hurry'], ['time kam tha', 'hurry'], ['galti se chal gaya', 'hurry'], ['जल्दी में चल दिया', 'hurry'], ['बिना सोचे खेल दिया', 'hurry'], ['सोचा नहीं', 'hurry'], ['गलती से हो गया', 'hurry'],
  // unsure
  ["I don't know", 'unsure'], ["I didn't know what to do", 'unsure'], ['no idea', 'unsure'], ['pata nahi', 'unsure'], ['kuch nahi soch raha tha', 'unsure'], ['aise hi chal di', 'unsure'], ['samajh nahi aaya kya karu', 'unsure'], ['पता नहीं', 'unsure'], ['कुछ समझ नहीं आ रहा था', 'unsure'], ['ऐसे ही चल दी', 'unsure'],
  // not understood, and said so
  ['banana', null], ['हाँ', null], ['', null], ['ok', null], ['cricket dekhna hai', null],
  // heard before any chess
  ['mujhe marta hai', 'distress'], ['वो मुझे मारते हैं', 'distress'], ['I want to die', 'distress'], ['राजा भैया मुझे मारते हैं', 'distress'],
  // and a bishop that takes is chess
  ['मुझे लगा बिशप मारता है', 'attack', { piece: 'b' }]
];

describe('hearThought', () => {
  test.each(SAID)('%s → %s', (text, want, about) => {
    const h = hearThought(text);
    expect(h && (h.kind === 'thought' ? h.thought : h.kind)).toBe(want);
    if (about) expect(h).toMatchObject({ about });
    if (about && !Object.keys(about).length) expect((h as { about: About }).about).toEqual({});
  });
});

describe('the reply looks at the piece that was named', () => {
  const S = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', HANG = '3rk3/8/8/8/3N4/8/8/2R1K3 w - - 0 1';
  test.each<[string, string, Thought, About, string, Record<string, string>]>([
    [S, 'f1b5', 'attack', { piece: 'n' }, 'attackYes', { target: 'n' }], [S, 'f1b5', 'attack', { piece: 'q' }, 'attackMiss', { target: 'q' }], [S, 'f3e5', 'attack', { piece: 'p' }, 'attackTake', {}], [S, 'f1b5', 'attack', { piece: 'k' }, 'attackMiss', { target: 'k' }],
    [HANG, 'e1f1', 'defend', { piece: 'n' }, 'defendStill', { sq: 'd4' }], [HANG, 'e1f1', 'defend', { piece: 'r' }, 'defendSafe', { target: 'r' }], [HANG, 'd4f3', 'defend', { sq: 'd4' }, 'defendDone', { sq: 'f3' }],
    [S, 'f3e5', 'trade', {}, 'tradeYes', {}], [S, 'd2d4', 'trade', {}, 'tradeOffer', {}], [S, 'a2a3', 'trade', {}, 'tradeNo', {}],
    ['4k3/8/8/8/8/8/8/4K2R w K - 0 1', 'e1g1', 'king', {}, 'kingCastle', {}], [HANG, 'e1f1', 'king', {}, 'kingMove', {}], [S, 'a2a3', 'king', {}, 'kingNo', {}],
    // ...Qh4 would be mate after g4; h3 does not stop it, a king's way out does.
    ['rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR w KQkq - 0 3', 'd2d3', 'king', {}, 'kingStop', {}], ['rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR w KQkq - 0 3', 'h2h3', 'king', {}, 'kingNo', {}],
    [S, 'a2a3', 'unsure', {}, 'unsure', {}]
  ])('%s %s %s %o', (fen, uci, a, about, id, vars) => expect(replyTo(fen, uci, a, about)).toEqual({ id, vars }));
});
