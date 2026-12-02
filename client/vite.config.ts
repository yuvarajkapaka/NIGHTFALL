import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const SERVER = process.env.VITE_DEV_SERVER ?? 'http://localhost:3001';

// Absolute site URL for link-preview tags (crawlers need absolute image URLs).
// Render sets RENDER_EXTERNAL_URL at build time; VITE_PUBLIC_URL overrides it.
const PUBLIC_URL = (process.env.VITE_PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/+$/, '');

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    { name: 'public-url', transformIndexHtml: (html) => html.replaceAll('__PUBLIC_URL__', PUBLIC_URL) },
  ],
  server: {
    host: true, // reachable from phones on the same Wi-Fi
    port: 5173,
    proxy: {
      '/socket.io': { target: SERVER, ws: true, changeOrigin: true },
      '/health': SERVER,
    },
  },
  build: { target: 'es2022', sourcemap: false, chunkSizeWarningLimit: 800 },
});
