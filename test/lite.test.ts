// #16 Lite mode: for low-end computers. No blur or backdrop-filter outside full screen (3D left alone, it has its own
// switch), and albums open straight to Spotify's page, whatever "An album opens" says, which is kept for when it's off.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fireEvent } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { loadSettings, setAlbumOpens, setLite, settings } from '../src/lib/settings.svelte';
import { startLite } from '../src/lib/lite.svelte';
import { startDrops } from '../src/twod/drop';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';
import { startSleeve } from '../src/lib/sleeve';
import { startRoom } from '../src/lib/room.svelte';
import { setCoverGlow } from '../src/lib/settings.svelte';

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

  it('marks a Spotify the processor draws, a while after the start, and one the graphics card draws never', async () => {
    vi.useFakeTimers();
    for (const slow of [true, false]) {
      vi.resetModules();
      vi.doMock('../src/lib/drawnBy', () => ({ drawnSlowly: () => slow }));
      const stop = (await import('../src/lib/lite.svelte')).startLite();
      vi.advanceTimersByTime(5000);
      expect(document.body.classList.contains('nib-drawn-slowly')).toBe(false);
      vi.advanceTimersByTime(10_000);
      expect(document.body.classList.contains('nib-drawn-slowly')).toBe(slow);
      stop();
      expect(document.body.classList.contains('nib-drawn-slowly')).toBe(false);
    }
    vi.doUnmock('../src/lib/drawnBy');
    vi.useRealTimers();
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

  it('stands the records still in the window, turns the one in full screen in fewer steps, and lights the words at once', () => {
    const css = (f: string) => sheets.find((x) => x.file === f)!.css;
    expect(css('Vinyl.svelte')).toMatch(/:global\(body\.nib-lite\) \.on \.turn \{\s*animation-play-state: paused/);
    expect(css('Vinyl.svelte')).toMatch(/:global\(body\.nib-lite #nibify-full\) \.on \.turn \{\s*animation-play-state: running;\s*animation-timing-function: steps\(54\)/);
    expect(css('Vinyl.svelte')).toMatch(/:global\(body\.nib-drawn-slowly\) \.on \.turn \{\s*animation-timing-function: steps\(54\)/);
    expect(css('Words.svelte')).toMatch(/:global\(body\.nib-lite\) \.synced li \{\s*transition: none/);
  });

  it('full screen keeps its blur', () => {
    expect(sheets.find((s) => s.file === FULL)!.css).toMatch(/backdrop-filter:\s*blur/);
  });
});

// What the owner saw: in Lite mode, an album or playlist still floated in nibify's sleeve over a still copy of the 2D
// view, and the album's blurred picture stayed behind the room. Lite mode is Spotify's plain page and no cover blur.
describe('pages and the room, in Lite mode', () => {
  let stop = () => {};
  afterEach(() => {
    stop();
    stop = () => {};
    setLite(false);
    setAlbumOpens('drop');
    setCoverGlow(true);
  });

  it('opens a page from the 2D view filling its space, as Spotify does: no sleeve, no 2D view under it', () => {
    document.body.innerHTML = '<div class="Root__main-view"></div>';
    setAlbumOpens('pull');
    setLite(true);
    const spotify = createFakeSpotify({ start: '/accueil' });
    stop = startSleeve(spotify);
    spotify.navigate('/album/a');
    expect(document.body.classList.contains('nib-sleeve')).toBe(false);
    expect(document.querySelector('.nib-sleeve-x, .nib-home-under')).toBeNull();
    // (and the sleeve again once Lite mode is off)
    setLite(false);
    spotify.navigate('/accueil');
    spotify.navigate('/album/a');
    expect(document.body.classList.contains('nib-sleeve')).toBe(true);
  });

  it("takes the album's blurred picture away from behind the room, and gives it back when off; the setting stays", async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    try {
      const root = document.documentElement;
      const settle = async () => {
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
        flushSync();
      };
      setCoverGlow(true);
      const spotify = createFakeSpotify();
      stop = startRoom(spotify, { colours: async () => ({ tone: { main: '#efe6d6', accent: '#c0392b', light: 0.85 }, palette: null, blur: 'data:image/webp;base64,AAAA' }), hour: () => 13 });
      spotify.play([{ ...fakeTrack('Rumours'), coverUrl: 'cover:x' }], null);
      await settle();
      expect(root.style.getPropertyValue('--nib-cover')).toContain('data:image/webp');
      setLite(true);
      await settle();
      expect(root.style.getPropertyValue('--nib-cover')).toBe('');
      expect(settings.coverGlow).toBe(true);
      setLite(false);
      await settle();
      expect(root.style.getPropertyValue('--nib-cover')).toContain('data:image/webp');
    } finally {
      vi.useRealTimers();
    }
  });
});
