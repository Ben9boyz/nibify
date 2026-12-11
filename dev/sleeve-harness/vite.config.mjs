// A stand-in Spotify window for the sleeve (src/lib/sleeve.ts, src/lib/fly.ts): compact's and nibify's styles, a
// scrolled 2D grid, and the swaps Spotify does. Run from the repo root:
//   npx vite --config dev/sleeve-harness/vite.config.mjs --port 5198 --strictPort
// then e.g. `node dev/sleeve-harness/both.cjs` (Playwright; writes PNGs to the current folder).
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { fileURLToPath } from 'node:url';

export default {
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [svelte({ compilerOptions: { css: 'injected' } })],
  server: { fs: { allow: [fileURLToPath(new URL('../..', import.meta.url))] } },
  resolve: { conditions: ['browser'] },
};
