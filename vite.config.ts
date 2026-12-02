import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// base './' + single-file bundle: dist/index.html carries all JS/CSS inline,
// so the built game opens by double-click from disk (file://) with no server.
// Production release builds omit window.__ctTest unless CT_TEST_BRIDGE=1 (dev/test builds only).
export default defineConfig(({ command }) => ({
  base: './',
  plugins: [react(), tailwindcss(), viteSingleFile()],
  define: {
    __CT_TEST_BRIDGE__: JSON.stringify(command === 'serve' || process.env.CT_TEST_BRIDGE === '1' || !!process.env.VITEST),
  },
  build: { assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 2000 },
}));
