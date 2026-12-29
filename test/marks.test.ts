// What nibify.css once asked with :has(…), marked on the elements instead (marks.ts): a :has on the main view had the
// browser look at it again on every change Spotify made, which froze a slow computer's window (the Lag comparison).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { refreshMarks, startMarks } from '../src/lib/marks';
import { waitFor } from '@testing-library/svelte';

describe('the marks', () => {
  let stop = () => {};
  afterEach(() => stop());

  it("marks a page holding an album, a playlist or an artist, and the main view holding the 2D view, as they're drawn", async () => {
    document.body.innerHTML = '<div class="Root__main-view"><div class="main-view-container"></div></div>';
    stop = startMarks();
    const main = document.querySelector('.Root__main-view')!;
    const page = document.querySelector('.main-view-container')!;
    expect(page.classList.contains('nib-entity')).toBe(false);
    page.innerHTML = '<section data-testid="playlist-page"></section>';
    await waitFor(() => expect(page.classList.contains('nib-entity')).toBe(true));
    page.innerHTML = '<div class="acc-page"></div>';
    await waitFor(() => expect(main.classList.contains('nib-acc')).toBe(true));
    expect(page.classList.contains('nib-acc')).toBe(true);
    expect(page.classList.contains('nib-entity')).toBe(false);
  });

  it("marks the search page's row of filters, whatever Spotify calls it", async () => {
    document.body.innerHTML = '<div class="Root__main-view"><div class="main-view-container"><main><div><div class="WLAk85"><div class="x contentSpacing"><div class="search-searchCategory-contentArea"></div></div></div><div class="contentSpacing"></div></div></main></div></div>';
    stop = startMarks();
    expect(document.querySelector('.WLAk85')!.classList.contains('nib-filters')).toBe(true);
    expect(document.querySelectorAll('.nib-filters')).toHaveLength(1);
  });

  it("keeps the ground under the search's filters when it's taken for a wash of Spotify's", () => {
    // (legible.ts marks what's wide and coloured near the top nib-wash, and that takes its ground away: the songs ran
    // through the pills, the owner's screenshot)
    const css = readFileSync(join(__dirname, '../src/theme/nibify.css'), 'utf8').replace(/\/\*[^]*?\*\//g, '');
    const cleared = css.match(/([^{}]*\.nib-wash[^{}]*)\{\s*background: none/)![1]!.split(/,(?![^(]*\))/).map((s) => s.trim());
    for (const s of cleared.filter((x) => x.includes('::'))) expect(s).toContain('.nib-wash:not(.nib-filters)::');
  });

  it('puts a mark back when React sets the classes afresh', async () => {
    document.body.innerHTML = '<div class="Root__main-view"><div class="main-view-container"><section data-testid="album-page"></section></div></div>';
    stop = startMarks();
    const page = document.querySelector('.main-view-container')!;
    expect(page.classList.contains('nib-entity')).toBe(true);
    page.className = 'main-view-container';
    await waitFor(() => expect(page.classList.contains('nib-entity')).toBe(true));
  });

  it('takes every mark off when stopped', () => {
    document.body.innerHTML = '<div class="Root__main-view"><div class="main-view-container"><div class="acc-page"></div></div></div>';
    startMarks()();
    expect(document.querySelector('.nib-acc, .nib-entity')).toBeNull();
  });

  it('leaves no :has on the main view, its pages, the library or the whole page, in the theme or in any part', () => {
    const parts = readdirSync(join(__dirname, '../src/parts'), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.svelte')).map((f) => join(__dirname, '../src/parts', f));
    for (const file of [join(__dirname, '../src/theme/nibify.css'), ...parts]) {
      const css = readFileSync(file, 'utf8').replace(/\/\*[^]*?\*\//g, '');
      // (anywhere on the element itself, in a :not( ) too)
      expect(css, file).not.toMatch(/(Root__main-view|main-view-container|Root__nav-bar|html)[^\s,{>+~]*:has\(/);
      expect(css, file).not.toContain(':has(.acc-page)');
    }
  });
});

it("the main view says when it shows a page of Spotify's own, and only then", async () => {
  document.body.innerHTML = '<div class="Root__main-view"><div class="main-view-container"><div class="acc-page"></div></div></div>';
  const stop = startMarks();
  const main = document.querySelector('.Root__main-view')!;
  expect(main.classList.contains('nib-theirs')).toBe(false);
  document.querySelector('.acc-page')!.remove();
  await new Promise((r) => setTimeout(r, 60));
  expect(main.classList.contains('nib-theirs')).toBe(true);
  expect(main.classList.contains('nib-acc')).toBe(false);
  stop();
  expect(main.className).toBe('Root__main-view');
});
