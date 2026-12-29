import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

/**
 * Modos: `demo` y `test` usan el backend en memoria (datos ficticios, sin red); cualquier otro usa el
 * Supabase real. El build de producción nunca incluye los datos de la demo.
 */
export default defineConfig(({ mode }) => {
  const backend = mode === 'demo' || mode === 'test' ? 'memory' : 'real';
  return {
    plugins: [react()],
    resolve: {
      alias: {
        '#backend': fileURLToPath(new URL(`./src/core/backend/${backend}.ts`, import.meta.url)),
      },
    },
    build: {
      rolldownOptions: {
        output: {
          // Las librerías van aparte: cambian poco y el navegador las conserva entre versiones
          codeSplitting: { groups: [{ name: 'vendor', test: /node_modules/ }] },
        },
      },
      chunkSizeWarningLimit: 900,
    },
    test: {
      environment: 'jsdom',
      env: { TZ: 'Europe/Madrid' },
      setupFiles: ['src/testing-setup.ts'],
      include: ['src/**/*.spec.{ts,tsx}'],
      coverage: { include: ['src/domain/**/*.ts', 'src/core/**/*.ts'] },
    },
  };
});
