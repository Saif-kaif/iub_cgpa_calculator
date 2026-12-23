import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

const empty = fileURLToPath(new URL('./src/lib/empty.ts', import.meta.url));

export default defineConfig({
  // Relative URLs, so the build can be hosted under any path.
  base: './',
  plugins: [react(), tailwindcss(), { name: 'plain-tags', transformIndexHtml: { order: 'post', handler: (h) => h.replaceAll(' crossorigin', '') } }],
  // jsPDF's optional HTML-rendering extras are never used here.
  resolve: { alias: { html2canvas: empty, dompurify: empty, canvg: empty } },
  build: { target: 'es2022', chunkSizeWarningLimit: 1600, modulePreload: { polyfill: false } },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
