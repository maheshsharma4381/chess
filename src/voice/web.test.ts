import { afterEach, describe, expect, it } from 'vitest';
import { joinHeard, webListener } from './web.ts';

describe('joinHeard', () => {
  it.each<[string, string[], string]>([
    ['a computer: each phrase once', ['मुझे रानी पर', ' हमला करना था'], 'मुझे रानी पर हमला करना था'],
    ['an Android phone: each result holds all that came before', ['मुझे', 'मुझे रानी', 'मुझे रानी पर हमला'], 'मुझे रानी पर हमला'],
    ['the same phrase twice', ['knight to f3', 'Knight to f3'], 'Knight to f3'],
    ['an empty one between', ['knight', '', 'knight to f3'], 'knight to f3'],
    ['a word that only begins the same', ['pawn', 'pawns'], 'pawn pawns'],
    ['nothing', [], '']
  ])('%s', (_, parts, want) => expect(joinHeard(parts)).toBe(want));
});

describe('webListener', () => {
  afterEach(() => { delete (globalThis as Record<string, unknown>).SpeechRecognition; });
  it('hears a phrase once on a phone that sends it again and again as final', async () => {
    (globalThis as Record<string, unknown>).SpeechRecognition = class {
      onresult?: (e: unknown) => void; onend?: () => void;
      start() {
        const all: unknown[] = [];
        for (const t of ['mujhe', 'mujhe rani', 'mujhe rani maarni thi']) { all.push({ isFinal: true, 0: { transcript: t } }); this.onresult?.({ resultIndex: all.length - 1, results: all }); }
        this.onend?.();
      }
      stop() {} abort() {}
    };
    expect(await webListener().listen({ lang: 'hi' })).toBe('mujhe rani maarni thi');
  });
});
