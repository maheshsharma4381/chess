import type { CapacitorConfig } from '@capacitor/cli';

// Android app (PRD 14, Phase 4). appId is permanent once published on Play: the owner should confirm it before the first upload.
const config: CapacitorConfig = {
  appId: 'app.chesscoach.coach',
  appName: 'Chess Coach',
  webDir: 'dist',
  android: { allowMixedContent: false }
};

export default config;
