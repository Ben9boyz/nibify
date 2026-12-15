// #15: Spotify's library on the left again, behind a switch, iTunes-style. Off, it looks exactly like today.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { flushSync } from 'svelte';
import { loadSettings, setLibrary } from '../src/lib/settings.svelte';
import { startLibrary } from '../src/library.svelte';
import { createFakeSpotify } from '../src/spotify/fake';

const saved = () => JSON.parse(localStorage.getItem('nibify:settings')!);
const css = readFileSync(join(__dirname, '../src/theme/nibify.css'), 'utf8').replace(/\/\*[^]*?\*\//g, '');
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ sel: m[1]!.trim(), body: m[2]! }));

describe('the library switch', () => {
  let stop = () => {};
  afterEach(() => {
    stop();
    setLibrary(false);
  });

  it('is off at first, and kept between restarts', () => {
    localStorage.clear();
    expect(loadSettings().library).toBe(false);
    setLibrary(true);
    expect(saved().library).toBe(true);
    expect(loadSettings().library).toBe(true);
  });

  it('marks the body while it is on, in 2D and 3D alike, and leaves no mark when stopped', () => {
    const spotify = createFakeSpotify({ start: '/cd-shelf' });
    stop = startLibrary(spotify);
    flushSync();
    expect(document.body.classList.contains('nib-library')).toBe(false);
    setLibrary(true);
    flushSync();
    expect(document.body.classList.contains('nib-library')).toBe(true);
    spotify.navigate('/accueil');
    flushSync();
    expect(document.body.classList.contains('nib-library')).toBe(true);
    stop();
    stop = () => {};
    expect(document.body.classList.contains('nib-library')).toBe(false);
  });

  it('off, the theme hides the library as today; on, it shows over the 3D view’s hiding too', () => {
    const hide = rules.find((r) => r.sel.includes('#Desktop_LeftSidebar_Id') && /display:\s*none/.test(r.body));
    expect(hide?.sel).toMatch(/body\.nibify:not\(\.nib-library\) #Desktop_LeftSidebar_Id/);
    expect(hide?.sel).toMatch(/body\.nibify:not\(\.nib-library\) \.Root__nav-bar/);
    const show = rules.find((r) => /body\.nibify\.nib-library[^,{]*\.Root__nav-bar/.test(r.sel) && /display:/.test(r.body));
    expect(show?.body).toMatch(/display:\s*(flex|block|grid)\s*!important/);
    // (spotify-reimagined's own hiding, body.cds-hide-sidebar .Root__nav-bar, is outdone by being more particular)
    expect(show?.sel).not.toMatch(/cds-/);
    const columns = rules.find((r) => /body\.nibify\.nib-library[^,{]*\.Root__top-container/.test(r.sel) && /grid-template-columns/.test(r.body));
    expect(columns?.body).not.toMatch(/0px/);
  });
});
