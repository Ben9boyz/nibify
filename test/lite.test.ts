// #16 Lite mode: for low-end computers. No blur or backdrop-filter outside full screen (3D left alone, it has its own
// switch), and albums open straight to Spotify's page, whatever "An album opens" says, which is kept for when it's off.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fireEvent } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { loadSettings, setAlbumOpens, setLite, settings } from '../src/lib/settings.svelte';
import { startLite } from '../src/lib/lite.svelte';
import { startDrops } from '../src/twod/drop';
import { createFakeSpotify } from '../src/spotify/fake';

const saved = () => JSON.parse(localStorage.getItem('nibify:settings')!);

describe('the Lite mode switch', () => {
  afterEach(() => setLite(false));

  it('is off at first, and kept between restarts', () => {
    localStorage.clear();
    expect(loadSettings().lite).toBe(false);
    setLite(true);
    expect(saved().lite).toBe(true);
    expect(loadSettings().lite).toBe(true);
  });

  it('marks the body while it is on, and leaves no mark when stopped', () => {
    const stop = startLite();
    flushSync();
    expect(document.body.classList.contains('nib-lite')).toBe(false);
    setLite(true);
    flushSync();
    expect(document.body.classList.contains('nib-lite')).toBe(true);
    setLite(false);
    flushSync();
    expect(document.body.classList.contains('nib-lite')).toBe(false);
    setLite(true);
    flushSync();
    stop();
    expect(document.body.classList.contains('nib-lite')).toBe(false);
  });
});

describe('an album, in Lite mode', () => {
  let stop = () => {};
  beforeEach(() => {
    document.body.innerHTML = `
      <div class="Root__main-view"><div class="acc-page"><div class="acc-grid" style="grid-template-columns: 100px 100px">
        <div class="acc-card" data-uri="spotify:album:a" tabindex="0"><div class="acc-cover"><img src="cover:a"></div></div>
      </div></div></div>`;
  });
  afterEach(() => {
    stop();
    setLite(false);
    setAlbumOpens('drop');
  });

  it.each(['drop', 'pull', 'sleeve'] as const)('opens Spotify’s page straight away, though "An album opens" says %s, which stays as it was', async (opens) => {
    setAlbumOpens(opens);
    setLite(true);
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startDrops(spotify);
    await fireEvent.click(document.querySelector('.acc-card')!);
    expect(spotify.location()).toBe('/album/a');
    expect(document.querySelector('.nib-drop, .nib-flip, .nib-flight, .nib-pull')).toBeNull();
    expect(settings.albumOpens).toBe(opens);
    expect(saved().albumOpens).toBe(opens);
  });

  it('opens as "An album opens" says again once Lite mode is off', async () => {
    setAlbumOpens('drop');
    setLite(true);
    setLite(false);
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startDrops(spotify);
    await fireEvent.click(document.querySelector('.acc-card')!);
    expect(spotify.location()).toBe('/accueil');
    expect(document.querySelector('.nib-drop')).toBeTruthy();
  });
});

// The styles, read as text. Lite mode's one rule takes backdrop-filter off everything but full screen and 3D; a
// filter's blur can't be taken off that way without losing the filters that aren't blur, so outside full screen
// there must be none.
describe('the styles under Lite mode', () => {
  const PARTS = join(__dirname, '../src/parts');
  const FULL = 'FullScreen.svelte';
  const theme = readFileSync(join(__dirname, '../src/theme/nibify.css'), 'utf8');
  const sheets = [
    ...readdirSync(PARTS)
      .filter((f) => f.endsWith('.svelte'))
      .map((file) => ({ file, css: readFileSync(join(PARTS, file), 'utf8').split('<style>')[1] ?? '' })),
    { file: 'nibify.css', css: theme },
  ].map((s) => ({ ...s, css: s.css.replace(/\/\*[^]*?\*\//g, '') }));

  /** the Lite rule: its selector and its declarations */
  const lite = [...theme.replace(/\/\*[^]*?\*\//g, '').matchAll(/([^{}]*body\.nibify\.nib-lite[^{}]*)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1]!.trim(), body: m[2]! }));
  const killer = lite.find((r) => /backdrop-filter:\s*none\s*!important/.test(r.body));

  it('has one rule taking backdrop-filter off everything but full screen and 3D', () => {
    expect(killer).toBeTruthy();
    expect(killer!.body).toMatch(/-webkit-backdrop-filter:\s*none\s*!important/);
    expect(killer!.sel).toContain('#nibify-full');
    expect(killer!.sel).toContain('cds-');
  });

  it.each(sheets.filter((s) => s.file !== FULL))('$file has no filter blur outside full screen', ({ css }) => {
    expect(css.match(/(?<![-\w])filter:[^;]*blur\(/g) ?? []).toEqual([]);
  });

  it('full screen keeps its blur', () => {
    expect(sheets.find((s) => s.file === FULL)!.css).toMatch(/backdrop-filter:\s*blur/);
  });
});
