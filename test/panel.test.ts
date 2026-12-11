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
});
