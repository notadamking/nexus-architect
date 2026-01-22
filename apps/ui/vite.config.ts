import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const ENGINE_PORT = process.env.VITE_ENGINE_PORT || '47800';
const ENGINE_HOST = process.env.VITE_ENGINE_HOST || '127.0.0.1';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: false,
    proxy: {
      // Proxy /api requests to the engine server
      '/api': {
        target: `http://${ENGINE_HOST}:${ENGINE_PORT}`,
        changeOrigin: true,
      },
      // Proxy /health endpoint for System Health panel
      '/health': {
        target: `http://${ENGINE_HOST}:${ENGINE_PORT}`,
        changeOrigin: true,
      },
    },
  },
  define: {
    'import.meta.env.VITE_ENGINE_URL': JSON.stringify(
      process.env.VITE_ENGINE_URL || `ws://${ENGINE_HOST}:${ENGINE_PORT}/ws`
    ),
  },
});
