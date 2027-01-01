// Web voice: speechSynthesis for speaking, SpeechRecognition (Chrome, Edge) for listening (PRD 9).
import { LOCALE, MAX_LISTEN_MS, SILENCE_MS, silentVoice, noListener, type Listener, type Voice } from './voice.ts';

function synth(): SpeechSynthesis | null { return typeof speechSynthesis !== 'undefined' ? speechSynthesis : null; }

function allVoices(s: SpeechSynthesis): Promise<SpeechSynthesisVoice[]> {
  const now = s.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise(ok => {
    const done = () => { s.removeEventListener('voiceschanged', done); ok(s.getVoices()); };
    s.addEventListener('voiceschanged', done);
    setTimeout(done, 1500);
  });
}

/** Voices for a language, best first: exact locale, on-device, then the rest. */
export function rankVoices(vs: SpeechSynthesisVoice[], lang: string): SpeechSynthesisVoice[] {
  const want = (LOCALE[lang] || lang).toLowerCase();
  const fit = vs.filter(v => v.lang.toLowerCase().replace('_', '-').startsWith(lang));
  const score = (v: SpeechSynthesisVoice) => (v.lang.toLowerCase().replace('_', '-') === want ? 4 : 0) + (v.localService ? 2 : 0) + (/google|microsoft/i.test(v.name) ? 1 : 0);
  return fit.sort((a, b) => score(b) - score(a));
}

export function webVoice(): Voice {
  const s = synth();
  if (!s || typeof SpeechSynthesisUtterance === 'undefined') return silentVoice;
  let preferred = '';
  const pickVoice = async (lang: string) => {
    const ranked = rankVoices(await allVoices(s), lang);
    return ranked.find(v => v.name === preferred) ?? ranked[0] ?? null;
  };
  return {
    async ready(lang) { return (await pickVoice(lang)) ? 'ok' : 'missing'; },
    async voices(lang) { return rankVoices(await allVoices(s), lang).map(v => v.name); },
    choose(name) { preferred = name; },
    async speak(text, o) {
      const v = await pickVoice(o.lang);
      if (!v) throw new Error('missing');
      s.cancel();
      await new Promise<void>((ok, no) => {
        const u = new SpeechSynthesisUtterance(text);
        u.voice = v; u.lang = v.lang; u.rate = o.rate;
        const guard = setTimeout(ok, 4000 + text.length * 150);
        u.onend = () => { clearTimeout(guard); ok(); };
        u.onerror = e => { clearTimeout(guard); if (/cancel|interrupt/.test(e.error)) ok(); else no(new Error(e.error)); };
        s.speak(u);
      });
    },
    stop() { s.cancel(); }
  };
}

type Rec = {
  lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number;
  start(): void; stop(): void; abort(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null; onspeechstart?: (() => void) | null;
};

function recCtor(): (new () => Rec) | null {
  const w = globalThis as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

/** The phrases heard, as one text. Chrome on Android may send a phrase again with more words each time, instead of only the new ones. */
export function joinHeard(parts: string[]): string {
  let all = '';
  for (const p of parts) {
    const next = p.replace(/\s+/g, ' ').trim();
    if (!next) continue;
    all = !all || (next + ' ').toLowerCase().startsWith(all.toLowerCase() + ' ') ? next : all + ' ' + next;
  }
  return all;
}

export function webListener(): Listener {
  const Ctor = recCtor();
  if (!Ctor) return noListener;
  let cur: Rec | null = null;
  return {
    async available() { return true; },
    listen(o) {
      return new Promise((ok, no) => {
        const r = new Ctor();
        cur = r;
        r.lang = LOCALE[o.lang] || o.lang; r.interimResults = true; r.continuous = true; r.maxAlternatives = 1;
        let heard = '', refused = false, quiet: ReturnType<typeof setTimeout> | undefined;
        const end = () => { clearTimeout(quiet); clearTimeout(total); try { r.stop(); } catch { /* already stopped */ } };
        const later = () => { clearTimeout(quiet); quiet = setTimeout(end, SILENCE_MS); };
        const total = setTimeout(end, MAX_LISTEN_MS);
        r.onresult = e => {
          heard = joinHeard(Array.from(e.results, x => x[0].transcript));
          later();
        };
        r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') refused = true; end(); };
        r.onend = () => { clearTimeout(quiet); clearTimeout(total); if (cur === r) cur = null;
          if (refused) no(new Error('microphone not allowed')); else ok(heard);
        };
        quiet = setTimeout(end, SILENCE_MS + 3500);
        try { r.start(); } catch { ok(''); }
      });
    },
    stop() { try { cur?.stop(); } catch { /* ignore */ } }
  };
}
