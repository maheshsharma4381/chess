import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import '@fontsource/mukta/400.css';
import '@fontsource/mukta/600.css';
import '@fontsource/mukta/700.css';
import '@fontsource/mukta/800.css';
import './ui/styles.css';
import './ui/pieces.css';
import './ui/look.css';
import { App, type Platform } from './ui/App.tsx';
import { webEngine } from './engine/worker.ts';
import { webVoice, webListener } from './voice/web.ts';
import type { Engine } from './engine/engine.ts';

// The engine file is large: start it on the first search, not at page load (PRD 13 "Size").
let engine: Engine | null = null;
const lazyEngine: Engine = {
  analyse: (fen, o) => (engine ??= webEngine()).analyse(fen, o),
  stop: () => engine?.stop()
};

async function platform(): Promise<Platform> {
  if (import.meta.env.VITE_PROTO === '1') return { engine: lazyEngine, voice: webVoice(), listener: webListener(), store: (await import('./data/store.ts')).memoryStore(), proto: (await import('./proto/useProto.ts')).useProto };
  if (!Capacitor.isNativePlatform()) return { engine: lazyEngine, voice: webVoice(), listener: webListener() };
  // Android: the phone's own voice and recogniser, and the hardware back button (PRD 6.3, 9).
  const [{ TextToSpeech }, { SpeechRecognition }, { App: NativeApp }, { nativeVoice, nativeListener }] = await Promise.all([
    import('@capacitor-community/text-to-speech'), import('@capacitor-community/speech-recognition'), import('@capacitor/app'), import('./voice/native.ts')
  ]);
  return {
    engine: lazyEngine,
    voice: nativeVoice(TextToSpeech),
    listener: nativeListener(SpeechRecognition),
    onBack: f => {
      const h = NativeApp.addListener('backButton', () => { if (!f()) void NativeApp.exitApp(); });
      return () => { void h.then(x => x.remove()); };
    }
  };
}

void platform().then(p => createRoot(document.getElementById('root')!).render(<StrictMode><App platform={p} /></StrictMode>));
