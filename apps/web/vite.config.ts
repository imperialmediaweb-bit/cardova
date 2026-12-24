import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
  },
  // Two builds: the browser's, and one the API loads to render public pages (one CommonJS
  // file set with everything inside, so the API needs none of the web app's packages).
  build: isSsrBuild
    ? {
        outDir: 'dist-server',
        copyPublicDir: false,
        rollupOptions: {
          output: {
            format: 'cjs',
            entryFileNames: '[name].cjs',
            chunkFileNames: '[name]-[hash].cjs',
          },
        },
      }
    : { manifest: true },
  ssr: { noExternal: true },
}));
