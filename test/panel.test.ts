// Keeping the sidebar in Spotify's right panel, which React may close, re-render or replace.
import { keepInRightPanel } from '../src/spotify/panel';

function rightPanel(withCanvas = true) {
  const panel = document.createElement('div');
  panel.className = 'Root__right-sidebar';
  panel.innerHTML = `<aside aria-label="Now playing view">${withCanvas ? '<div class="canvasVideoContainer-x"><video></video></div>' : ''}</aside>`;
  document.body.appendChild(panel);
  return panel;
}

describe('keeping the sidebar in the right panel', () => {
  let stop = () => {};
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = '';
  });
  afterEach(() => {
    stop();
    vi.useRealTimers();
  });

  it('opens the Now Playing panel when it is closed, then moves in', () => {
    const host = document.createElement('div');
    const open = vi.fn(() => rightPanel());
    stop = keepInRightPanel(host, { open, everyMs: 100 });

    expect(open).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(100);
    expect(host.parentElement?.className).toBe('Root__right-sidebar');
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("sits over Spotify's panel without removing it, so the Canvas video stays", () => {
    rightPanel();
    const host = document.createElement('div');
    stop = keepInRightPanel(host, { open: vi.fn(), everyMs: 100 });
    expect(host.isConnected).toBe(true);
    expect(document.querySelector('[class*="canvasVideoContainer"] video')).toBeTruthy();
  });

  it('treats an empty panel cell as closed, and asks for it', () => {
    const empty = document.createElement('div');
    empty.className = 'Root__right-sidebar';
    document.body.appendChild(empty);
    const host = document.createElement('div');
    const open = vi.fn();
    stop = keepInRightPanel(host, { open, everyMs: 100 });
    expect(open).toHaveBeenCalledTimes(1);

    empty.appendChild(document.createElement('aside'));
    vi.advanceTimersByTime(100);
    expect(host.parentElement).toBe(empty);
    vi.advanceTimersByTime(5000);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('moves back in when Spotify rebuilds its panel', () => {
    rightPanel().remove();
    const host = document.createElement('div');
    stop = keepInRightPanel(host, { open: () => rightPanel(), everyMs: 100 });
    document.querySelector('.Root__right-sidebar')!.remove();
    const fresh = rightPanel();
    vi.advanceTimersByTime(100);
    expect(host.parentElement).toBe(fresh);
  });

  it('does not keep asking while the panel is opening', () => {
    const open = vi.fn();
    stop = keepInRightPanel(document.createElement('div'), { open, everyMs: 100, retryMs: 1000 });
    vi.advanceTimersByTime(900);
    expect(open).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(200);
    expect(open).toHaveBeenCalledTimes(2);
  });
});

describe("Spotify's Friend Activity", () => {
  it('shows over the sidebar while Spotify has it in the right panel, and the sidebar comes back after', async () => {
    const { letFriendsShow } = await import('../src/spotify/panel');
    document.body.innerHTML = '<div class="Root__right-sidebar"><div id="nibify-sidebar"><h2>Friend Activity</h2></div><div class="npv"><h2>Now playing</h2></div></div>';
    vi.useFakeTimers();
    const stop = letFriendsShow({ everyMs: 100 });
    // (the sidebar's own words don't count)
    expect(document.body.classList.contains('nib-friends')).toBe(false);
    document.querySelector('.npv')!.innerHTML = '<aside aria-label="Friend Activity"><h1>Friend Activity</h1></aside>';
    vi.advanceTimersByTime(150);
    expect(document.body.classList.contains('nib-friends')).toBe(true);
    document.querySelector('.npv')!.innerHTML = '<h2>Now playing</h2>';
    vi.advanceTimersByTime(150);
    expect(document.body.classList.contains('nib-friends')).toBe(false);
    stop();
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('pressed to close, the sidebar is back at once, not after Spotify has shown its Now Playing for a moment', async () => {
    const { letFriendsShow } = await import('../src/spotify/panel');
    document.body.innerHTML = '<header class="Root__top-bar"><button aria-label="Listening activity" id="f"></button></header><div class="Root__right-sidebar"><div id="nibify-sidebar"></div><div class="npv"><aside aria-label="Listening activity"><h1>Listening activity</h1></aside></div></div>';
    const stop = letFriendsShow({ everyMs: 100 });
    const on = () => document.body.classList.contains('nib-friends');
    expect(on()).toBe(true);
    document.getElementById('f')!.click();
    expect(on()).toBe(false);
    // (Spotify still shows it a moment longer, then its Now Playing)
    await new Promise((r) => setTimeout(r, 150));
    expect(on()).toBe(false);
    document.querySelector('.npv')!.innerHTML = '<h2>Now playing</h2>';
    await new Promise((r) => setTimeout(r, 150));
    expect(on()).toBe(false);
    // and pressed again, it shows once Spotify has it in
    document.getElementById('f')!.click();
    document.querySelector('.npv')!.innerHTML = '<aside aria-label="Listening activity"><h1>Listening activity</h1></aside>';
    await new Promise((r) => setTimeout(r, 0));
    expect(on()).toBe(true);
    stop();
    document.body.innerHTML = '';
  });

  it('knows it by its new name, Listening activity: the panel and its button', async () => {
    const { letFriendsShow, isFriendsButton } = await import('../src/spotify/panel');
    document.body.innerHTML = '<header class="Root__top-bar"><button aria-label="Listening activity" id="f"></button></header><div class="Root__right-sidebar"><div id="nibify-sidebar"></div><div class="npv"><aside aria-label="Listening activity"><h1>Listening activity</h1></aside></div></div>';
    expect(isFriendsButton(document.getElementById('f'))).toBe(true);
    const stop = letFriendsShow({ everyMs: 100 });
    expect(document.body.classList.contains('nib-friends')).toBe(true);
    stop();
    document.body.innerHTML = '';
  });

  it("steps aside once Spotify has swapped its panel after the press (not before), whatever it calls itself, and back on the next press", async () => {
    const { letFriendsShow } = await import('../src/spotify/panel');
    document.body.innerHTML = '<header class="Root__top-bar"><button aria-label="Friend Activity" id="f"></button></header><div class="Root__right-sidebar"><div id="nibify-sidebar"></div><div class="npv">Now playing</div></div>';
    vi.useFakeTimers();
    const stop = letFriendsShow({ everyMs: 100 });
    const on = () => document.body.classList.contains('nib-friends');
    document.getElementById('f')!.click();
    // (not yet: Spotify's own panel, still as it was, would show for a moment before its Friend Activity)
    expect(on()).toBe(false);
    // Spotify swaps in its own panel (named nothing nibify knows)
    document.querySelector('.npv')!.replaceWith(Object.assign(document.createElement('div'), { className: 'buddy' }));
    vi.advanceTimersByTime(150);
    expect(on()).toBe(true);
    document.getElementById('f')!.click();
    expect(on()).toBe(false);
    stop();
    vi.useRealTimers();
  });

  it('steps back when Spotify closes the panel or goes back to its Now Playing', async () => {
    const { letFriendsShow } = await import('../src/spotify/panel');
    document.body.innerHTML = '<header class="Root__top-bar"><button data-testid="friend-activity-button" id="f"></button></header><div class="Root__right-sidebar"><div id="nibify-sidebar"></div><div class="npv"></div></div>';
    vi.useFakeTimers();
    const stop = letFriendsShow({ everyMs: 100 });
    const on = () => document.body.classList.contains('nib-friends');
    const panel = document.querySelector('.Root__right-sidebar')!;
    const npv = document.querySelector('.npv')!;
    document.getElementById('f')!.click();
    npv.replaceWith(Object.assign(document.createElement('div'), { className: 'buddy' }));
    vi.advanceTimersByTime(150);
    panel.querySelector('.buddy')!.replaceWith(npv);
    vi.advanceTimersByTime(150);
    expect(on()).toBe(false);
    document.getElementById('f')!.click();
    expect(on()).toBe(false);
    npv.remove();
    vi.advanceTimersByTime(150);
    expect(on()).toBe(false);
    stop();
    vi.useRealTimers();
  });

  it('Option-click on its button copies the report instead, and leaves Spotify alone', async () => {
    const { letFriendsShow, panelReport } = await import('../src/spotify/panel');
    document.body.innerHTML = '<header class="Root__top-bar"><button aria-label="Friend Activity" id="f"></button></header><div class="Root__right-sidebar"><div id="nibify-sidebar"></div><aside data-testid="npv" aria-label="Now playing view"><h2>Now playing</h2></aside></div>';
    const report = vi.fn();
    const spotifyHeard = vi.fn();
    document.getElementById('f')!.addEventListener('click', spotifyHeard);
    const stop = letFriendsShow({ report });
    document.getElementById('f')!.dispatchEvent(new MouseEvent('click', { bubbles: true, altKey: true }));
    expect(report).toHaveBeenCalledOnce();
    expect(spotifyHeard).not.toHaveBeenCalled();
    expect(document.body.classList.contains('nib-friends')).toBe(false);
    const r = panelReport() as any;
    expect(r.panel.parts[0]).toMatchObject({ tag: 'aside', testid: 'npv', label: 'Now playing view', headings: ['Now playing'] });
    expect(r.friendsButtons).toHaveLength(1);
    stop();
    document.body.innerHTML = '';
  });
});
