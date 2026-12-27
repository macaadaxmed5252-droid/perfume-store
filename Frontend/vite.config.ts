import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

/** The API port set in Backend/.env. */
const backend = fileURLToPath(new URL('../Backend', import.meta.url));

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@shared': fileURLToPath(new URL('../Backend/src/shared', import.meta.url)) }, dedupe: ['zod'] },
  build: { rolldownOptions: { output: { codeSplitting: { groups: [
    { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/ },
    { name: 'charts', test: /node_modules[\\/](recharts|victory-vendor|d3-[a-z]+|@reduxjs|redux|react-redux|reselect|immer|decimal.js-light|es-toolkit|internmap)[\\/]/ },
    { name: 'motion', test: /node_modules[\\/](motion|framer-motion|motion-dom|motion-utils)[\\/]/ },
    { name: 'data', test: /node_modules[\\/](zod|@tanstack)[\\/]/ },
  ] } } } },
  server: { port: 5173, strictPort: true, proxy: { '/api': `http://localhost:${loadEnv(mode, backend, 'PORT')['PORT'] ?? 4000}` }, fs: { allow: ['..'] } },
}));
