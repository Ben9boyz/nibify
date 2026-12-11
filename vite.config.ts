import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';

// The Nibify extension: one IIFE file that Spicetify loads on every page. Svelte parts are bundled in.
export default defineConfig({
  plugins: [svelte({ compilerOptions: { css: 'injected' } })],
  build: {
    outDir: 'dist/Extensions',
    emptyOutDir: false,
    target: 'chrome120',
    lib: { entry: 'src/extension.ts', formats: ['iife'], name: 'nibify', fileName: () => 'nibify.js' },
    cssCodeSplit: false,
    // the fonts go inside nibify.js: Spicetify loads one file
    assetsInlineLimit: 1_000_000,
  },
  resolve: process.env.VITEST ? { conditions: ['browser'] } : undefined,
  test: { environment: 'jsdom', globals: true, include: ['test/**/*.test.ts'], setupFiles: ['test/setup.ts'] },
});
