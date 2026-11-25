import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Mesurée seulement avec `test:coverage` (la CI la publie) : `pnpm test` reste rapide.
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // index.ts ne fait que réexporter les autres fichiers.
      exclude: ['src/**/*.spec.ts', 'src/index.ts'],
      reporter: ['text-summary', 'json-summary'],
    },
  },
});
