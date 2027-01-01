import { describe, expect, it, vi } from 'vitest';
import { nativeListener, nativeVoice, type SttPlugin, type TtsPlugin } from './native.ts';

const tts = (): TtsPlugin & { spoken: unknown[] } => {
  const spoken: unknown[] = [];
  return {
    spoken,
    async speak(o) { spoken.push(o); },
    async stop() {},
    async getSupportedVoices() { return { voices: [{ lang: 'en-US', name: 'en1', localService: true }, { lang: 'hi-IN', name: 'hi-net', localService: false }, { lang: 'hi_IN', name: 'hi-local', localService: true }] }; },
    async isLanguageSupported({ lang }) { return { supported: lang === 'hi-IN' }; }
  };
};

describe('nativeVoice', () => {
  it('reports languages, lists voices on-device first, and speaks with the chosen voice', async () => {
    const t = tts(), v = nativeVoice(t);
    expect(await v.ready('hi')).toBe('ok');
    expect(await v.ready('en')).toBe('missing');
    expect(await v.voices('hi')).toEqual(['hi-local', 'hi-net']);
    await v.speak('नमस्ते', { lang: 'hi', rate: 1 });
    v.choose('hi-local');
    await v.speak('फिर से', { lang: 'hi', rate: 0.8 });
    expect(t.spoken).toEqual([{ text: 'नमस्ते', lang: 'hi-IN', rate: 1 }, { text: 'फिर से', lang: 'hi-IN', rate: 0.8, voice: 2 }]);
  });
});

const stt = (o: Partial<SttPlugin> = {}): SttPlugin => ({
  async available() { return { available: true }; },
  async checkPermissions() { return { speechRecognition: 'granted' }; },
  async requestPermissions() { return { speechRecognition: 'granted' }; },
  async start() { return { matches: [' ये चाल क्यों गलत है '] }; },
  async stop() {},
  ...o
});

describe('nativeListener', () => {
  it('returns what was heard, in the right language', async () => {
    const start = vi.fn(async () => ({ matches: ['threat kya hai'] }));
    expect(await nativeListener(stt({ start })).listen({ lang: 'hi' })).toBe('threat kya hai');
    expect(start).toHaveBeenCalledWith(expect.objectContaining({ language: 'hi-IN', popup: false }));
  });
  it('asks for the microphone once, and throws when refused so the text box can take over', async () => {
    const request = vi.fn(async () => ({ speechRecognition: 'denied' }));
    const l = nativeListener(stt({ checkPermissions: async () => ({ speechRecognition: 'prompt' }), requestPermissions: request }));
    await expect(l.listen({ lang: 'hi' })).rejects.toThrow();
    expect(request).toHaveBeenCalledOnce();
  });
  it('keeps what was said when the time limit ends a long answer', async () => {
    let finish = (_: { matches: string[] }) => {};
    const l = nativeListener(stt({ start: () => new Promise(ok => { finish = ok; }), stop: async () => { setTimeout(() => finish({ matches: ['a long answer'] }), 20); } }), 30, 500);
    expect(await l.listen({ lang: 'en' })).toBe('a long answer');
  });
  it('stops after the time limit with nothing heard', async () => {
    const stop = vi.fn(async () => {});
    const l = nativeListener(stt({ start: () => new Promise(() => {}), stop }), 30, 30);
    expect(await l.listen({ lang: 'en' })).toBe('');
    expect(stop).toHaveBeenCalled();
  });
});
