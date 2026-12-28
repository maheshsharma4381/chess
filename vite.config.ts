import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  // The main chunk is about 700 kB, most of it the hi and en text (about 200 kB of JSON) loaded up front.
  // Splitting the text by language would shrink it; until then the warning sits a little above today's size.
  build: { target: 'es2022', chunkSizeWarningLimit: 750 },
  server: { port: 5173 },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    environment: 'node',
    pool: 'forks',
    maxWorkers: 2,
    testTimeout: 60000,
    coverage: { include: ['src/core/**/*.ts'], exclude: ['**/*.test.ts'], reporter: ['text-summary', 'text'] }
  }
});
