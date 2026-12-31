import { svelte } from '@sveltejs/vite-plugin-svelte';
import { execSync } from 'node:child_process';
import { defineConfig } from 'vitest/config';

/** which nibify this is, for the reports: its commit and that commit's day */
const build = () => {
  try {
    return execSync('git log -1 --format="%h, %cs"', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return 'unknown';
  }
};

// The Nibify extension: one IIFE file that Spicetify loads on every page. Svelte parts are bundled in.
export default defineConfig({
  define: { __NIB_BUILD__: JSON.stringify(build()), __NIB_HOME__: JSON.stringify(process.cwd()) },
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
  // (vitest gives a style sheet as an empty one otherwise: skin.ts reads the themes' own)
  test: { css: { include: [/skins\.css/] }, environment: 'jsdom', globals: true, include: ['test/**/*.test.ts'], setupFiles: ['test/setup.ts'] },
});
