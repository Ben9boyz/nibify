// The Lag button (lag.ts): 30 seconds of how smoothly the window draws, and what nibify's own parts cost, copied as a
// report for a slow computer nothing automated can look at.
import { recordLag, startLagReport, timed } from '../src/lib/lag';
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
    const text = rec.stop();
    expect(text).toMatch(/a part: .* · 2× · /);
    // (after it stops, nothing more is counted)
    part(1);
    expect(recordLag(spotify).stop()).not.toContain('a part');
  });

  it('says what went on while it recorded: song changes and scrolling', () => {
    const spotify = createFakeSpotify();
    document.body.innerHTML = '<div class="Root__main-view"><div class="s"></div></div>';
    const rec = recordLag(spotify);
    spotify.play([fakeTrack('Rumours'), fakeTrack('AM')], null);
    spotify.next();
    document.querySelector('.s')!.dispatchEvent(new Event('scroll'));
    const text = rec.stop();
    expect(text).toMatch(/1 scroll steps · [12] song changes/);
    expect(text).toContain('frames (16.7ms is smooth');
    expect(text).toContain("nibify's parts:");
    expect(text).toMatch(/Lite mode (on|off)/);
  });

  it('the button counts down, then copies the report; pressed again, it stops early', async () => {
    vi.useFakeTimers();
    const spotify = createFakeSpotify();
    const stop = startLagReport(spotify, { seconds: 3 });
    const b = document.getElementById('nibify-lag-report')!;
    b.click();
    expect(b.textContent).toBe('Lag 3');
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
});
