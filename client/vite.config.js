import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    proxy: {
      '/api': { target: 'http://localhost:4000', changeOrigin: true },
      '/r': { target: 'http://localhost:4000', changeOrigin: true },
      '/docs': { target: 'http://localhost:4000', changeOrigin: true },
      '/openapi.json': { target: 'http://localhost:4000', changeOrigin: true },
      '/health': { target: 'http://localhost:4000', changeOrigin: true },
    },
  },
});
