// What nibify.css once asked with :has(…), marked on the elements instead (marks.ts): a :has on the main view had the
// browser look at it again on every change Spotify made, which froze a slow computer's window (the Lag comparison).
import { readFileSync } from 'node:fs';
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

  it('puts a mark back when React sets the classes afresh', async () => {
    document.body.innerHTML = '<div class="Root__main-view"><div class="main-view-container"><section data-testid="album-page"></section></div></div>';
    stop = startMarks();
    const page = document.querySelector('.main-view-container')!;
    expect(page.classList.contains('nib-entity')).toBe(true);
    page.className = 'main-view-container';
    await waitFor(() => expect(page.classList.contains('nib-entity')).toBe(true));
  });

  it("marks the main view whose page wears its own blurred cover, and the 2D view's copy under a page", () => {
    document.body.innerHTML = '<div class="Root__main-view"><div class="nib-home-under"></div><div class="main-view-container" style="--nib-page-cover: url(x)"></div></div>';
    refreshMarks();
    const main = document.querySelector('.Root__main-view')!;
    expect(main.classList.contains('nib-cover-page')).toBe(true);
    expect(main.classList.contains('nib-home-under-on')).toBe(true);
  });

  it('takes every mark off when stopped', () => {
    document.body.innerHTML = '<div class="Root__main-view"><div class="main-view-container"><div class="acc-page"></div></div></div>';
    startMarks()();
    expect(document.querySelector('.nib-acc, .nib-entity')).toBeNull();
  });

  it("leaves nibify.css no :has on the main view, its pages or the whole page", () => {
    const css = readFileSync(join(__dirname, '../src/theme/nibify.css'), 'utf8').replace(/\/\*[^]*?\*\//g, '');
    expect(css).not.toMatch(/(Root__main-view|main-view-container|html)(:not\([^)]*)?:has\(/);
    expect(css).not.toContain(':has(.acc-page)');
  });
});
