/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

// En développement, les appels /api sont transmis à l'API NestJS (pnpm dev:api).
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    host: true,
    port: Number(process.env.VITE_PORT) || 5273,
    proxy: { '/api': `http://127.0.0.1:${process.env.API_PORT || 3000}` },
  },
  build: {
    sourcemap: true,
  },
  css: {
    devSourcemap: true,
  },
  test: {
    // Mesurée seulement avec `test:coverage` (la CI la publie) : `pnpm test` reste rapide.
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,vue}'],
      // main.ts ne fait que monter l'application ; les .d.ts n'ont pas de code.
      exclude: ['src/**/*.spec.ts', 'src/**/*.d.ts', 'src/main.ts'],
      reporter: ['text-summary', 'json-summary'],
    },
  },
});
