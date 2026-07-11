import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Cliente del juego (D106): Vite + React + R3F. Los packages @polyheim/* se consumen como
// FUENTE TypeScript (main = src/index.ts, herencia del prototipo); Vite los transpila en su
// pipeline, así que quedan fuera del pre-bundle de dependencias.
export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    exclude: ['@polyheim/shared', '@polyheim/terrain', '@polyheim/atmosphere'],
  },
  server: {
    port: 5173,
    strictPort: true, // el CORS del game-server permite este origen exacto (config WORLD_CORS_ORIGINS)
  },
});
