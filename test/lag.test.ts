// The Lag button (lag.ts): 30 seconds of how smoothly the window draws, and what nibify's own parts cost, copied as a
// report for a slow computer nothing automated can look at.
import { ROUNDS, compareLag, costly, deadWheels, wheelSpot, lastDead, pageOpens, recordLag, startLagReport, takeOut, themeSheet, timed } from '../src/lib/lag';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

describe('the lag report', () => {
  afterEach(() => vi.useRealTimers());

  it("counts a part's time only while it records, and still gives back what the part gives", () => {
    const spotify = createFakeSpotify();
    const part = timed('a part', (n: number) => n * 2);
    expect(part(2)).toBe(4);
    const rec = recordLag(spotify);
    part(1);
    part(1);
    const { text } = rec.stop();
    expect(text).toMatch(/a part: .* · 2× · /);
    // (after it stops, nothing more is counted)
    part(1);
    expect(recordLag(spotify).stop().text).not.toContain('a part');
  });

  it('says what went on while it recorded: song changes and scrolling', () => {
    const spotify = createFakeSpotify();
    document.body.innerHTML = '<div class="Root__main-view"><div class="s"></div></div>';
    const rec = recordLag(spotify);
    spotify.play([fakeTrack('Rumours'), fakeTrack('AM')], null);
    spotify.next();
    document.querySelector('.s')!.dispatchEvent(new Event('scroll'));
    const { text } = rec.stop();
    expect(text).toMatch(/1 scroll steps · [12] song changes/);
    expect(text).toContain('frames (16.7ms is smooth');
    expect(text).toContain("nibify's parts:");
  });

  it("times each page opened: until the last slow frame before 300 ms of quiet, cut short by the next page or the end", () => {
    // (opened at 0: slow frames at 100, 350 and 600, then quiet; the one at 1000 is too late to count)
    expect(pageOpens([0], [100, 350, 600, 1000], 5000)).toEqual([{ ms: 600, cut: false }]);
    // (nothing slow: open at once)
    expect(pageOpens([0], [], 5000)).toEqual([{ ms: 0, cut: false }]);
    // (the next page came before the first went quiet; slow frames before a page don't count to it)
    expect(pageOpens([0, 500, 2000], [-50, 200, 450, 700], 2100)).toEqual([
      { ms: 450, cut: true },
      { ms: 200, cut: false },
      { ms: 0, cut: true },
    ]);
  });

  it("finds the wheel's lost turns: those no scroll followed within 150 ms, and each page's last one after it opened", () => {
    expect(deadWheels([0, 100, 500, 900], [120, 1000])).toEqual([500]);
    // (the turn at 0 scrolled at 120; at 100 too; 500 nothing; 900 scrolled at 1000)
    expect(lastDead([0, 1000], [200, 800, 1500], 3000)).toEqual([800, 500]);
    expect(lastDead([0], [], 3000)).toEqual([null]);
  });

  it("says each page opened: how long the window was busy, when its songs showed, and the wheel's lost turns", () => {
    vi.useFakeTimers();
    const spotify = createFakeSpotify();
    document.body.innerHTML = '<div class="Root__main-view"><div class="s"><div data-testid="tracklist-row"></div></div></div>';
    const rec = recordLag(spotify);
    spotify.navigate('/playlist/a');
    // (the old page's row doesn't count; the new page's does, once a frame sees it)
    vi.advanceTimersByTime(100);
    document.querySelector('.s')!.innerHTML = '<div data-testid="tracklist-row"></div>';
    vi.advanceTimersByTime(100);
    document.querySelector('.s')!.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true }));
    vi.advanceTimersByTime(400);
    spotify.navigate('/album/b');
    const r = rec.stop();
    expect(r.opens).toHaveLength(2);
    expect(r.opens[0]!.songsMs).toBeGreaterThan(50);
    expect(r.opens[0]!.deadMs).toBeGreaterThanOrEqual(0);
    expect(r.opens[0]!.deadOn).toBe('body > div.Root__main-view > div.s (scrolls: none)');
    expect(r.opens[1]!.songsMs).toBeNull();
    expect(r.text).toMatch(/pages opened: 2 /);
    expect(r.text).toMatch(/  1\. busy \d\.\d s\+? · songs 0\.\d s · wheel lost 0\.\d s/);
    expect(r.text).toMatch(/  2\. busy \d\.\d s\+? · songs – · wheel lost –/);
    expect(recordLag(spotify).stop().text).toContain('pages opened: none');
  });

  it('says where a turn of the wheel landed: the element, its parents, and the part above it that scrolls', () => {
    document.body.innerHTML = '<main id="m"><div class="a b c" data-x><span data-testid="row">x</span></div></main>';
    expect(wheelSpot(document.querySelector('span'))).toBe('main#m > div.a.b > span[row] (scrolls: none)');
    expect(wheelSpot(null)).toBe('nothing (scrolls: none)');
  });

  it('the button counts down, then copies the report; pressed again, it stops early', async () => {
    vi.useFakeTimers();
    const spotify = createFakeSpotify();
    const stop = startLagReport(spotify, { seconds: 3 });
    const b = document.getElementById('nibify-lag-report')!;
    expect(b.hidden).toBe(true);
    b.click();
    expect(b.textContent).toBe('Lag 3');
    expect(b.hidden).toBe(false);
    vi.advanceTimersByTime(1000);
    expect(b.textContent).toBe('Lag 2');
    vi.advanceTimersByTime(2000);
    await Promise.resolve();
    expect(b.textContent).toBe('Lag');
    expect(spotify.copied.at(-1)).toContain('nibify lag report');
    b.click();
    b.click();
    await Promise.resolve();
    expect(spotify.copied).toHaveLength(2);
    stop();
    expect(document.getElementById('nibify-lag-report')).toBeNull();
  });

  it('knows the style rules the browser looks at again on every change: "contains" (:has) and every-element ones', () => {
    expect(costly('.a:has(.b) .c')).toEqual({ contains: true, every: false });
    expect(costly('body.nibify.nib-x *:not(#full, #full *)')).toEqual({ contains: false, every: true });
    expect(costly('.main-view :not(:where(.x))')).toEqual({ contains: false, every: true });
    expect(costly('.a > .b, .c *')).toEqual({ contains: false, every: true });
    // (a * inside :not(…) is not the rule's last part)
    expect(costly('.a:not(.b *) .c')).toEqual({ contains: false, every: false });
  });

  it('takes those rules out of the sheet, inside @media too, and puts them back where they were', () => {
    document.head.innerHTML = '<style class="userCSS">.a { color: red; } .b:has(.c) { color: blue; } @media (min-width: 1px) { .d:has(.e) { color: green; } .f { color: pink; } } .g { color: gold; }</style>';
    const sheet = document.styleSheets[0] as CSSStyleSheet;
    const before = [...sheet.cssRules].map((r) => r.cssText).join('\n');
    const taken = takeOut(sheet, (sel) => costly(sel).contains);
    expect(taken.count).toBe(2);
    expect([...sheet.cssRules].map((r) => r.cssText).join('\n')).not.toContain(':has');
    taken.putBack();
    expect([...sheet.cssRules].map((r) => r.cssText).join('\n')).toBe(before);
  });

  it('compares the rounds, each taking one costly thing away, sums them up at the top, and leaves the window as it was', async () => {
    vi.useFakeTimers();
    document.head.innerHTML = '<style class="userCSS">.a { color: red; } .b:has(.c) { color: blue; } .d * { color: green; }</style>';
    document.body.innerHTML = '<div class="Root__right-sidebar"></div>';
    const sheet = document.styleSheets[0] as CSSStyleSheet;
    const said: string[] = [];
    const done = compareLag(createFakeSpotify(), { seconds: 2, say: (s) => said.push(s), stopped: () => false });
    await vi.advanceTimersByTimeAsync(ROUNDS.length * 3000 + 100);
    const text = await done;
    expect(text).toMatch(/^nibify lag comparison · 7 rounds of 2 s .* 3 rules/);
    expect(text).toMatch(/2\. without the every-element rules \(1 rules\): frozen/);
    expect(text).toMatch(/3\. Now Playing video off: frozen/);
    expect(text).toMatch(/1\. as it is: .* · pages: none opened/);
    expect(text).toContain("=== round 7: without nibify's style sheet at all ===");
    expect(said).toContain('2/7 2');
    expect(sheet.cssRules).toHaveLength(3);
    expect(sheet.disabled).toBe(false);
    expect(document.getElementById('nibify-lag-round')).toBeNull();
  });

  it("takes each part away while its round lasts: the right panel hidden, the room's background plain", () => {
    document.head.innerHTML = '';
    const panel = ROUNDS.find((r) => r.name === 'right panel hidden')!.apply({} as CSSStyleSheet);
    expect(document.getElementById('nibify-lag-round')?.textContent).toContain('.Root__right-sidebar { display: none !important; }');
    panel.putBack();
    expect(document.getElementById('nibify-lag-round')).toBeNull();
    const plain = ROUNDS.find((r) => r.name.startsWith("the room's background plain"))!.apply({} as CSSStyleSheet);
    expect(document.getElementById('nibify-lag-round')?.textContent).toContain('background-attachment: scroll !important');
    plain.putBack();
  });

  it("finds nibify's own user.css, not Spicetify's colors.css marked the same way before it", () => {
    document.head.innerHTML = '<style class="userCSS">:root { --spice-text: #fff; }</style><style class="userCSS">.a { color: red; } .b { color: blue; }</style>';
    expect(themeSheet()?.cssRules.length).toBe(2);
  });
});
