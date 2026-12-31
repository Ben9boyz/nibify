import { svelte } from '@sveltejs/vite-plugin-svelte';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

/** which nibify this is: its commit, that commit's day, and its time in seconds. (Commits that only add the built files of the
 *  one before them, build.mjs --release, are that one) */
export const stamp = (): { build: string; at: number } => {
  try {
    const [hash, day, at] = execSync('git log -1 --invert-grep --grep="^Built " --format="%h %cs %ct"', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim().split(' ');
    return { build: `${hash}, ${day}`, at: Number(at) };
  } catch {
    return { build: 'unknown', at: 0 };
  }
};
const { build, at } = stamp();
/** what a release is called: up by .01 for a small change, to the next tenth for a bunch of features */
const version = readFileSync('VERSION', 'utf8').trim();

// The Nibify extension: one IIFE file that Spicetify loads on every page. Svelte parts are bundled in.
export default defineConfig({
  define: { __NIB_VERSION__: JSON.stringify(version), __NIB_BUILD__: JSON.stringify(build), __NIB_AT__: String(at) },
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
