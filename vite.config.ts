import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    target: ['es2019', 'chrome80', 'safari13'],
    sourcemap: false,
    outDir: 'dist',
    assetsDir: 'assets'
  }
});
