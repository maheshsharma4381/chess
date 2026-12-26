// All speaking and listening goes through Voice and Listener (PRD 7, 9). Web and native implementations.
export type VoiceStatus = 'ok' | 'missing' | 'unsupported';

export interface Voice {
  ready(lang: string): Promise<VoiceStatus>;
  speak(text: string, o: { lang: string; rate: number }): Promise<void>;
  stop(): void;
  /** Names of the voices for a language, best first (for Settings). */
  voices(lang: string): Promise<string[]>;
  /** Prefer this voice name when it exists. */
  choose(name: string): void;
}

export interface Listener {
  available(lang: string): Promise<boolean>;
  /** Listens once after a touch. Stops after 1.5 s of silence or 9 s in total. Resolves with what was heard ('' for nothing).
   *  Throws when the microphone is not allowed. */
  listen(o: { lang: string }): Promise<string>;
  stop(): void;
}

export const LOCALE: Record<string, string> = { hi: 'hi-IN', en: 'en-IN' };
export const SILENCE_MS = 1500;
export const MAX_LISTEN_MS = 9000;

/** A voice that says nothing: the coach's words show as captions instead. */
export const silentVoice: Voice = {
  async ready() { return 'unsupported'; },
  async speak() { /* nothing */ },
  stop() { /* nothing */ },
  async voices() { return []; },
  choose() { /* nothing */ }
};
export const noListener: Listener = {
  async available() { return false; },
  async listen() { return ''; },
  stop() { /* nothing */ }
};
