// Stand-in Spotify windows with compact's and nibify's styles (window.html, drop.html, press.html). Run from the repo root:
//   npx vite --config dev/sleeve-harness/vite.config.mjs --port 5198 --strictPort
// then e.g. `node dev/sleeve-harness/drop.cjs` (Playwright; writes PNGs to the current folder).
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { fileURLToPath } from 'node:url';

export default {
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [svelte({ compilerOptions: { css: 'injected' } })],
  server: { fs: { allow: [fileURLToPath(new URL('../..', import.meta.url))] } },
  resolve: { conditions: ['browser'] },
};
