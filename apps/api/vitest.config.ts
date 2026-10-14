import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// En local, les tests lisent le même .env que l'API (à la racine du dépôt).
// En CI, les variables sont fournies par le workflow.
const envFile = resolve(process.cwd(), '../../.env');
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

// SWC compile les décorateurs NestJS avec leurs métadonnées (injection de dépendances),
// ce que le transformeur par défaut de Vitest ne fait pas.
export default defineConfig({
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: {
    include: ['src/**/*.spec.ts', 'test/**/*.e2e-spec.ts', 'prisma/seed/**/*.spec.ts'],
    environment: 'node',
    // Les tests de bout en bout partagent la même base : les faire tourner en parallèle
    // provoque des échecs qui n'ont rien à voir avec le code (attentes, contention).
    fileParallelism: false,
    // Mesurée seulement avec `test:coverage` (la CI la publie) : `pnpm test` reste rapide.
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // Le client Prisma est généré, et main.ts ne fait que démarrer le serveur.
      exclude: ['src/generated/**', 'src/main.ts', 'src/**/*.spec.ts'],
      reporter: ['text-summary', 'json-summary'],
    },
  },
});
