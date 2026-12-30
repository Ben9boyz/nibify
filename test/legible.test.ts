// Spotify's pages made readable in the room, found by what their parts are: white and pale grey text inked on a light
// page, Spotify's coloured header wash cleared (src/lib/legible.ts).
import { inkFor, isWash, makeLegible, parseColour, startLegible, unmarkLegible } from '../src/lib/legible';

describe('reading colours', () => {
  it('reads the ways Chromium reports a colour', () => {
    expect(parseColour('rgb(255, 255, 255)')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColour('rgba(0, 0, 0, 0.5)')).toEqual({ r: 0, g: 0, b: 0, a: 0.5 });
    expect(parseColour('rgb(10 20 30 / 40%)')).toEqual({ r: 10, g: 20, b: 30, a: 0.4 });
    expect(parseColour('color(srgb 1 1 1 / 0.5)')).toEqual({ r: 255, g: 255, b: 255, a: 0.5 });
    expect(parseColour('transparent')).toBeNull();
  });

  it('inks white, mutes pale grey, and leaves dark and coloured text alone', () => {
    expect(inkFor('rgb(255, 255, 255)')).toBe('ink');
    expect(inkFor('rgb(179, 179, 179)')).toBe('muted');
    expect(inkFor('rgb(30, 25, 20)')).toBeNull();
    // the playing song, in Spotify's green
    expect(inkFor('rgb(30, 215, 96)')).toBeNull();
    expect(inkFor('rgba(255, 255, 255, 0)')).toBeNull();
  });

  it('knows a painted wash from nothing or a picture', () => {
    expect(isWash('rgb(40, 56, 160)', 'none')).toBe(true);
    expect(isWash('rgba(0, 0, 0, 0)', 'linear-gradient(transparent, black)')).toBe(true);
    expect(isWash('rgba(0, 0, 0, 0)', 'none')).toBe(false);
    expect(isWash('rgb(40, 56, 160)', 'url("photo.jpg")')).toBe(false);
  });
});

/** a playlist page as the owner's Spotify draws it: hashed class names, its colours on them */
const PAGE = `<div class="main-view-container">
  <div class="hX1" style="background-color: rgb(40, 56, 160)"><h1 class="t9" style="color: rgb(255, 255, 255)">Drive</h1></div>
  <div role="grid"><div role="row" style="background-color: rgb(50, 50, 50)">
    <div class="q1" style="color: rgb(255, 255, 255)">Song one</div>
    <a class="q2" style="color: rgb(179, 179, 179)">An artist</a>
    <div class="q3" style="color: rgb(30, 215, 96)">The playing one</div>
  </div></div>
</div>`;

describe('making a page legible', () => {
  afterEach(() => void vi.restoreAllMocks());
  beforeEach(() => {
    document.body.innerHTML = `<div class="Root__main-view">${PAGE}</div>`;
    delete document.documentElement.dataset.ground;
  });
  const page = () => document.querySelector<HTMLElement>('.main-view-container')!;
  const has = (sel: string, mark: string) => document.querySelector(sel)!.classList.contains(mark);

  it('on a light page, inks the white text and mutes the grey; the coloured song keeps its colour', () => {
    makeLegible(page(), { light: true });
    expect(has('.t9', 'nib-ink')).toBe(true);
    expect(has('.q1', 'nib-ink')).toBe(true);
    expect(has('.q2', 'nib-muted')).toBe(true);
    expect(has('.q3', 'nib-ink')).toBe(false);
  });

  it('on a dark page, leaves the text white', () => {
    makeLegible(page(), { light: false });
    expect(document.querySelector('.nib-ink, .nib-muted')).toBeNull();
  });

  it("clears Spotify's header wash, but not the songs' rows", () => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 1000, 40));
    makeLegible(page(), { light: false });
    expect(has('.hX1', 'nib-wash')).toBe(true);
    expect(document.querySelector('[role="row"]')!.classList.contains('nib-wash')).toBe(false);
  });

  it("leaves a pop-up's own background (an artist's About), and everything in it, as Spotify's", () => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 1000, 40));
    page().insertAdjacentHTML('beforeend', '<dialog open class="ab1" style="background-color: rgb(18, 18, 18)"><ul class="ab2" style="background-color: rgb(40, 40, 40)"></ul></dialog><div role="dialog" class="ab3" style="background-color: rgb(18, 18, 18)"></div>');
    makeLegible(page(), { light: false });
    expect(has('.hX1', 'nib-wash')).toBe(true);
    expect(document.querySelector('.ab1.nib-wash, .ab2.nib-wash, .ab3.nib-wash')).toBeNull();
  });

  it('on a dark page, looks no further into what is too narrow to be a wash, and again once it is wide', () => {
    let wide = false;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return new DOMRect(0, 0, this === page() || wide ? 1000 : 300, 40);
    });
    const styled = vi.spyOn(globalThis, 'getComputedStyle');
    makeLegible(page(), { light: false });
    expect(styled).not.toHaveBeenCalled();
    wide = true;
    makeLegible(page(), { light: false });
    expect(has('.hX1', 'nib-wash')).toBe(true);
  });

  it('looks again when the page turns from light to dark, and when a part changes', () => {
    makeLegible(page(), { light: true });
    makeLegible(page(), { light: false });
    expect(has('.q1', 'nib-ink')).toBe(false);
    makeLegible(page(), { light: true });
    const title = document.querySelector<HTMLElement>('.q1')!;
    // a row reused for the playing song
    title.className = 'q1 playing';
    title.style.color = 'rgb(30, 215, 96)';
    makeLegible(page(), { light: true });
    expect(title.classList.contains('nib-ink')).toBe(false);
  });

  it('text over a photo keeps its colour, also when the photo grows into place after both were looked at', () => {
    const box = (el: Element, w: number, h: number) => (el.getBoundingClientRect = () => new DOMRect(0, 0, w, h));
    page().insertAdjacentHTML('afterbegin', '<img class="ph"><p class="over" style="color: rgb(255, 255, 255)">Artist</p>');
    const photo = document.querySelector('.ph')!;
    const over = document.querySelector('.over')!;
    box(photo, 10, 10);
    box(over, 200, 40);
    makeLegible(page(), { light: true });
    expect(has('.over', 'nib-ink')).toBe(true);
    box(photo, 900, 400);
    over.setAttribute('style', 'color: rgb(255, 255, 255); opacity: 1');
    makeLegible(page(), { light: true });
    expect(has('.over', 'nib-ink')).toBe(false);
  });

  it('takes every mark off again', () => {
    makeLegible(page(), { light: true });
    unmarkLegible();
    expect(document.querySelector('.nib-ink, .nib-muted, .nib-wash')).toBeNull();
  });
});

describe('keeping pages legible', () => {
  let stop = () => {};
  afterEach(() => stop());

  it("follows the room's lightness, and a page's own, and leaves nibify's own views alone", async () => {
    document.body.innerHTML = `<div class="Root__main-view">${PAGE}</div>`;
    document.documentElement.dataset.ground = 'light';
    let own = false;
    stop = startLegible({ ownView: () => own, everyMs: 1000, quietMs: 5 });
    // (not in the middle of nibify's start: just after)
    expect(document.querySelector('.nib-ink')).toBeNull();
    await new Promise((r) => setTimeout(r, 20));
    expect(document.querySelector('.q1')!.classList.contains('nib-ink')).toBe(true);
    stop();
    stop = startLegible({ ownView: () => own, everyMs: 5, quietMs: 5 });
    await new Promise((r) => setTimeout(r, 20));
    // the page in its own cover's room, dark
    document.querySelector<HTMLElement>('.main-view-container')!.dataset.nibPage = 'dark';
    await new Promise((r) => setTimeout(r, 20));
    expect(document.querySelector('.nib-ink')).toBeNull();
    own = true;
    await new Promise((r) => setTimeout(r, 20));
    expect(document.querySelector('.nib-wash')).toBeNull();
    delete document.documentElement.dataset.ground;
  });

  it('has the text right at once as the room turns from dark to light, not at the next look', async () => {
    document.body.innerHTML = `<div class="Root__main-view">${PAGE}</div>`;
    document.documentElement.dataset.ground = 'dark';
    stop = startLegible({ ownView: () => false, everyMs: 60_000, quietMs: 60_000 });
    document.documentElement.dataset.ground = 'light';
    await Promise.resolve();
    expect(document.querySelector('.q1')!.classList.contains('nib-ink')).toBe(true);
    delete document.documentElement.dataset.ground;
  });

  it("leaves a sleeping row of Spotify's Home alone, and looks at it as it wakes, though the page is moving", async () => {
    document.body.innerHTML = `<div class="Root__main-view">${PAGE}</div>`;
    document.documentElement.dataset.ground = 'light';
    const text = document.querySelector('.q1')!;
    const row = text.parentElement!;
    const say = (skipped: boolean) => row.dispatchEvent(Object.assign(new Event('contentvisibilityautostatechange', { bubbles: true }), { skipped }));
    stop = startLegible({ ownView: () => false, everyMs: 5, quietMs: 5, scrollQuietMs: 60_000 });
    say(true);
    await new Promise((r) => setTimeout(r, 20));
    expect(text.classList.contains('nib-ink')).toBe(false);
    row.dispatchEvent(new Event('scroll'));
    say(false);
    await new Promise((r) => setTimeout(r, 20));
    expect(text.classList.contains('nib-ink')).toBe(true);
    delete document.documentElement.dataset.ground;
  });
});
