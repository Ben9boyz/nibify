import { readFileSync } from 'node:fs';
import { fewer, narrowReport, startNarrow, subject } from '../src/lib/narrow';

const sheet = (css: string) => {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
  return style.sheet!;
};
const said = (s: CSSStyleSheet) => (s.cssRules[0] as CSSStyleRule).selectorText;
const OURS = 'body.nibify .page, body.nibify .page :not(:where(:is(.encore-bright-accent-set):not(.encore-base-set)), :where(:is(.encore-bright-accent-set):not(.encore-base-set)) *) { --text-base: var(--nib-ink) }';
let stop = () => {};
beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  stop();
  vi.useRealTimers();
  document.head.replaceChildren();
});

describe("where the room's colours are said on Spotify's pages", () => {
  it('only where a stylesheet says them anew, and right inside what may win over them', () => {
    sheet('.encore-dark-theme .encore-base-set { --text-base: #fff } .a .b .c .loud:hover { --text-base: #000 } .plain { color: red } .room { --nib-ink: #222 } :root { --text-base: #111 }');
    const ours = sheet(OURS);
    stop = startNarrow();
    vi.advanceTimersByTime(3000);
    // (each place a selector of its own, and what's right inside one a last one for them all)
    for (const at of ['.page', '.encore-base-set', '.loud', '.room', '.encore-bright-accent-set', '[data-nib-own]']) expect(said(ours)).toContain(`body.nibify .page :where(${at}):not(:where(`);
    expect(said(ours)).toContain('body.nibify .page :where(:is(');
    expect(said(ours)).toContain('> *):not(:where(');
    expect(said(ours)).not.toContain('.plain');
    expect(narrowReport()).toBe('4 places, 3 strong');
  });

  // (measured: asked of the style, each step of a scroll or a glide had all that's in it styled again, 6 ms instead of 0.1)
  it('asks nothing of the style or the class as text; what has a colour in its own style is marked', () => {
    document.body.innerHTML = '<i style="--text-base: red"></i><b style="top: 0"></b>';
    sheet('.x[class*="y"] { --text-base: #fff } .z[style*="q"] .w { --nib-ink: #fff }');
    const ours = sheet(OURS);
    stop = startNarrow();
    vi.advanceTimersByTime(3000);
    expect(said(ours)).toContain('.x');
    expect(said(ours)).not.toMatch(/\[(style|class)/);
    expect(document.querySelectorAll('[data-nib-own]')).toHaveLength(1);
    expect(subject('.a [style*="b"]')).toBeUndefined();
  });

  it('a stylesheet that comes later is read too', async () => {
    const ours = sheet(OURS);
    stop = startNarrow();
    vi.advanceTimersByTime(3000);
    sheet('.late { --text-base: #000 }');
    await Promise.resolve();
    expect(said(ours)).toContain('.late');
  });

  it('what cannot be told leaves them as they were', () => {
    sheet('.a > * { --text-base: #000 }');
    const ours = sheet(OURS);
    const was = said(ours);
    stop = startNarrow();
    vi.advanceTimersByTime(3000);
    expect(said(ours)).toBe(was);
    expect(narrowReport()).toMatch(/^everywhere/);
  });

  it('says the places in as few words as cover them', () => {
    expect(fewer(['.a', '.a.b', '.c.d', 'button.c', '.encore-dark-theme.encore-base-set', '.encore-x-set', '[data-x="1"]', '[data-x="1"].q', '.a-b', ':is(.a, .z)'])).toEqual(['.a', '.c.d', 'button.c', '.encore-base-set', '.encore-x-set', '[data-x="1"]', '.a-b', ':is(.a, .z)']);
  });

  it('knows whom a selector is for', () => {
    expect(subject('.a .b:hover')).toBe('.b');
    expect(subject('.a > button.b[data-x="1 2"]:not(.c .d)')).toBe('button.b[data-x="1 2"]');
    expect(subject('.a :is(.b, .c)')).toBe(':is(.b, .c)');
    expect(subject('html[data-ground]')).toBeNull();
    expect(subject('.a::before')).toBeNull();
    expect(subject('.a *')).toBeUndefined();
    expect(subject('.a :not(.b)')).toBeUndefined();
  });

  it("the theme's wide rules are the kind it narrows", () => {
    const css = readFileSync('src/theme/nibify.css', 'utf8');
    expect(css.match(/ \*?:not\(:where\(:is\(\.encore-bright-accent-set/g)).toHaveLength(5);
    // (no rule of ours says such a colour to just anything)
    for (const [, sel = ''] of css.replace(/\/\*[^]*?\*\//g, '').matchAll(/([^{}]+)\{[^{}]*--(?:text|background|essential|decorative)-[\w-]+:/g))
      for (const part of sel.split(/,(?![^()]*\))/)) if (!part.includes(':not(:where(:is(.encore') && !part.trim().endsWith(' *')) expect([part.trim(), subject(part.trim())]).not.toEqual([part.trim(), undefined]);
  });
});
