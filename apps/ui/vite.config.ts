import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: false,
  },
  define: {
    'import.meta.env.VITE_ENGINE_URL': JSON.stringify(
      process.env.VITE_ENGINE_URL || 'ws://127.0.0.1:47800/ws'
    ),
  },
});
