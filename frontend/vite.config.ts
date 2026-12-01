import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const codespace = process.env.CODESPACE_NAME;
const domain = process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN || 'app.github.dev';
const webPort = process.env.WEB_PORT || '8080';
export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        // Keep the map engine in the browser cache across guide-only releases.
        codeSplitting: { groups: [{ name: 'maplibre', test: /node_modules[\\/]maplibre-gl[\\/]dist[\\/]maplibre-gl\.mjs$/ }] },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    allowedHosts: codespace ? [`${codespace}-${webPort}.${domain}`] : [],
    watch: { usePolling: process.env.WATCH_POLLING === 'true' },
    proxy: { '/api': { target: process.env.API_PROXY_TARGET || 'http://127.0.0.1:8000', changeOrigin: true } },
  },
});
