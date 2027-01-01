// Android voice (PRD 9): the phone's own text-to-speech and speech recogniser, through Capacitor community plugins.
// The plugins are passed in, so this file can be tested without a phone.
import { LOCALE, MAX_LISTEN_MS, type Listener, type Voice } from './voice.ts';

interface TtsVoice { lang: string; name: string; localService: boolean }
export interface TtsPlugin {
  speak(o: { text: string; lang?: string; rate?: number; voice?: number }): Promise<void>;
  stop(): Promise<void>;
  getSupportedVoices(): Promise<{ voices: TtsVoice[] }>;
  isLanguageSupported(o: { lang: string }): Promise<{ supported: boolean }>;
}
export interface SttPlugin {
  available(): Promise<{ available: boolean }>;
  checkPermissions(): Promise<{ speechRecognition: string }>;
  requestPermissions(): Promise<{ speechRecognition: string }>;
  start(o: { language?: string; maxResults?: number; partialResults?: boolean; popup?: boolean }): Promise<{ matches?: string[] }>;
  stop(): Promise<void>;
}

const tag = (lang: string) => LOCALE[lang] || lang;
const fits = (v: TtsVoice, lang: string) => v.lang.toLowerCase().replace('_', '-').startsWith(lang);

export function nativeVoice(tts: TtsPlugin): Voice {
  let preferred = '';
  const all = () => tts.getSupportedVoices().then(r => r.voices, () => [] as TtsVoice[]);
  return {
    async ready(lang) {
      try { return (await tts.isLanguageSupported({ lang: tag(lang) })).supported ? 'ok' : 'missing'; } catch { return 'unsupported'; }
    },
    async voices(lang) {
      return (await all()).filter(v => fits(v, lang)).sort((a, b) => Number(b.localService) - Number(a.localService)).map(v => v.name);
    },
    choose(name) { preferred = name; },
    async speak(text, o) {
      const vs = preferred ? await all() : [];
      const i = vs.findIndex(v => v.name === preferred && fits(v, o.lang));
      await tts.speak({ text, lang: tag(o.lang), rate: o.rate, ...(i >= 0 ? { voice: i } : {}) });
    },
    stop() { void tts.stop().catch(() => {}); }
  };
}

/** Listens once; the phone's recogniser ends by itself after a short silence. Throws when the microphone is not allowed.
 *  Stopped at the time limit, it still gets `graceMs` to hand over what was said until then. */
export function nativeListener(stt: SttPlugin, maxMs = MAX_LISTEN_MS, graceMs = 1500): Listener {
  return {
    async available() { try { return (await stt.available()).available; } catch { return false; } },
    async listen(o) {
      let perm = (await stt.checkPermissions()).speechRecognition;
      if (perm !== 'granted') perm = (await stt.requestPermissions()).speechRecognition;
      if (perm !== 'granted') throw new Error('microphone not allowed');
      let timer: ReturnType<typeof setTimeout> | undefined;
      const cap = new Promise<{ matches?: string[] }>(ok => { timer = setTimeout(() => { void stt.stop().catch(() => {}); timer = setTimeout(() => ok({}), graceMs); }, maxMs); });
      try {
        const r = await Promise.race([stt.start({ language: tag(o.lang), maxResults: 1, partialResults: false, popup: false }), cap]);
        return (r.matches?.[0] ?? '').trim();
      } catch { return ''; } finally { clearTimeout(timer); }
    },
    stop() { void stt.stop().catch(() => {}); }
  };
}
