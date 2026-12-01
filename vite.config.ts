import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // In dev, the UI runs on Vite (5173) and the API on Express (3001).
    proxy: { '/api': 'http://localhost:3001' },
  },
});
