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
});
