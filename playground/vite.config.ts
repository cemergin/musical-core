import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// musical-core playground — dev tool, no PWA / no service worker.
export default defineConfig({
  plugins: [react()],
  base: '/',
  server: {
    port: 5175,
    host: true,
    strictPort: true,
  },
  // The local musical-core workspace dep changes constantly during
  // development. Pre-bundling it caches a stale snapshot whose export
  // surface diverges every time we add a module — symptom: runtime
  // "does not provide an export named X" even though the source has it.
  // Excluding from optimizeDeps makes Vite serve it as source ESM.
  optimizeDeps: {
    // The local musical-core workspace dep changes constantly during
    // development. Pre-bundling caches a stale snapshot whose export
    // surface diverges every time we add a module.
    exclude: ['musical-core'],
    // But excluding musical-core also bypasses Vite's automatic
    // CJS→ESM interop for its transitive deps. Include CJS-style deps
    // explicitly so they get pre-bundled into proper ESM.
    include: ['dexie'],
  },
});
