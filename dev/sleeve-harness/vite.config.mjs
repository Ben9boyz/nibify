// Stand-in Spotify windows with compact's and nibify's styles (window.html, drop.html, press.html). Run from the repo root:
//   npx vite --config dev/sleeve-harness/vite.config.mjs --port 5198 --strictPort
// then e.g. `node dev/sleeve-harness/drop.cjs` (Playwright; writes PNGs to the current folder).
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { fileURLToPath } from 'node:url';
import { spreadSheet } from '../../scripts/spread.mjs';

// (the theme as build.mjs leaves it, or its cost measured here is one Spotify never has)
const spreadOut = { name: 'spread', enforce: 'pre', transform: (css, id) => (/(nibify|skins|user)\.css\?inline/.test(id) ? spreadSheet(css) : undefined) };

export default {
  root: fileURLToPath(new URL('.', import.meta.url)),
  define: { __NIB_VERSION__: '"1.0"', __NIB_BUILD__: '"harness"', __NIB_AT__: '0' },
  plugins: [spreadOut, svelte({ compilerOptions: { css: 'injected' } })],
  server: { fs: { allow: [fileURLToPath(new URL('../..', import.meta.url))] } },
  resolve: { conditions: ['browser'] },
};
