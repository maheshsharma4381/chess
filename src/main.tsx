import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/baloo-2/500.css';
import '@fontsource/baloo-2/700.css';
import '@fontsource/mukta/400.css';
import '@fontsource/mukta/600.css';
import './ui/styles.css';
import './ui/pieces.css';
import { App } from './ui/App.tsx';
import { webEngine } from './engine/worker.ts';
import { webVoice, webListener } from './voice/web.ts';
import type { Engine } from './engine/engine.ts';

// The engine file is large: start it on the first search, not at page load (PRD 13 "Size").
let engine: Engine | null = null;
const lazyEngine: Engine = {
  analyse: (fen, o) => (engine ??= webEngine()).analyse(fen, o),
  stop: () => engine?.stop()
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App platform={{ engine: lazyEngine, voice: webVoice(), listener: webListener() }} />
  </StrictMode>
);
