import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { legacyCssDownlevelPlugin } from './scripts/legacyCssPlugin.mjs';

export default defineConfig({
  plugins: [react()],
  css: {
    postcss: {
      plugins: [legacyCssDownlevelPlugin()],
    },
  },
  build: {
    target: ['es2019', 'chrome61', 'safari12'],
    cssTarget: 'chrome61',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
            return 'vendor-react';
          }
          if (id.includes('node_modules/@supabase')) {
            return 'vendor-supabase';
          }
          return undefined;
        },
      },
    },
  },
});
