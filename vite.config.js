import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: 4173,
    strictPort: true,
    proxy: { '/api': 'http://localhost:4174' }
  },
  preview: { host: '0.0.0.0', port: 4173, strictPort: true }
});
