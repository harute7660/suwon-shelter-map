import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  root: fileURLToPath(new URL('./mobile', import.meta.url)),
  publicDir: false,
  plugins: [react()],
  build: { target: 'chrome105', assetsInlineLimit: 0, license: { fileName: 'licenses/third-party.md' } },
});
