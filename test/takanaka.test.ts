// TAKANAKA, beside the 2D/3D switch: a player over Spotify's main view that pauses Spotify, without ads through an
// Invidious server that serves the video, else YouTube's own player on its own.
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import Takanaka from '../src/parts/Takanaka.svelte';
import { findServer, INVIDIOUS, SERVER_KEY, serves, takanakaEmbed, YOUTUBE } from '../src/lib/takanaka';
import { createFakeSpotify } from '../src/spotify/fake';

/** a fake network where only `good` servers serve the video (the rest answer with a bot check) */
const net = (...good: string[]) =>
  (async (url: string | URL | Request) => {
    const ok = good.some((g) => String(url).startsWith(g));
    return ok ? new Response(JSON.stringify({ videoId: 'qqgmrDE4p40' })) : new Response('<html>Checking you are not a bot</html>', { status: 403 });
  }) as typeof fetch;

const src = () => screen.getByTitle('Takanaka').getAttribute('src')!;
const open = () => fireEvent.click(screen.getByRole('button', { name: 'TAKANAKA' }));

describe('TAKANAKA’s server', () => {
  it('embeds from Invidious, autoplaying on a loop; YouTube’s no-cookie embed loops the one video', () => {
    const inv = new URL(takanakaEmbed(INVIDIOUS[0]!, 'https://xpui.app.spotify.com'));
    expect(inv.pathname).toBe('/embed/qqgmrDE4p40');
    expect(inv.searchParams.get('loop')).toBe('1');
    const yt = new URL(takanakaEmbed(YOUTUBE, 'https://xpui.app.spotify.com'));
    expect(yt.host).toBe('www.youtube-nocookie.com');
    expect(yt.searchParams.get('playlist')).toBe('qqgmrDE4p40');
  });

  it('counts a server as serving only when its API gives the video; a bot check, an error or silence is no', async () => {
    expect(await serves(INVIDIOUS[0]!, net(INVIDIOUS[0]!))).toBe(true);
    expect(await serves(INVIDIOUS[0]!, net())).toBe(false);
    expect(await serves(INVIDIOUS[0]!, (async () => { throw new TypeError('blocked'); }) as typeof fetch)).toBe(false);
    const silent = ((_: unknown, init?: RequestInit) => new Promise((_, no) => init?.signal?.addEventListener('abort', () => no(new Error('aborted'))))) as typeof fetch;
    expect(await serves(INVIDIOUS[0]!, silent, 10)).toBe(false);
  });

  it('picks the first that serves, starting from the one remembered; YouTube when none does', async () => {
    expect(await findServer(null, net(INVIDIOUS[2]!, INVIDIOUS[4]!))).toBe(INVIDIOUS[2]);
    expect(await findServer(INVIDIOUS[3]!, net(INVIDIOUS[2]!, INVIDIOUS[4]!))).toBe(INVIDIOUS[4]);
    expect(await findServer(null, net())).toBe(YOUTUBE);
  });
});

describe('TAKANAKA', () => {
  it('pauses Spotify, finds a server, and remembers it; Next server tries another; Esc closes it', async () => {
    const spotify = createFakeSpotify();
    spotify.togglePlay();
    render(Takanaka, { spotify, fetcher: net(INVIDIOUS[1]!) });
    await open();
    expect(spotify.nowPlaying().paused).toBe(true);
    expect(screen.getByText(/Finding a server/)).toBeTruthy();
    await waitFor(() => expect(src()).toContain(INVIDIOUS[1]));
    expect(spotify.stored(SERVER_KEY)).toBe(INVIDIOUS[1]);
    await fireEvent.click(screen.getByRole('button', { name: /Next server/ }));
    expect(src()).toContain(INVIDIOUS[2]);
    await fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('falls back to YouTube on its own when no Invidious server serves the video', async () => {
    render(Takanaka, { spotify: createFakeSpotify(), fetcher: net() });
    await open();
    await waitFor(() => expect(src()).toContain('youtube-nocookie.com'));
  });

  it('fills Spotify’s main view, not the top bar, and leaves it when closed', async () => {
    const main = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'Root__main-view' }));
    render(Takanaka, { spotify: createFakeSpotify(), fetcher: net() });
    await open();
    expect(main.querySelector('[role="dialog"]')).toBeTruthy();
    await fireEvent.click(screen.getByRole('button', { name: 'Close Takanaka' }));
    expect(main.querySelector('[role="dialog"]')).toBeNull();
    main.remove();
  });

  it('takes the keyboard back from the video once the pointer is off it, or a little later: Esc closes it again', async () => {
    render(Takanaka, { spotify: createFakeSpotify(), fetcher: net() });
    await open();
    await waitFor(() => src());
    const video = screen.getByTitle('Takanaka');
    video.tabIndex = 0;
    video.focus();
    // (jsdom's iframe doesn't let go of it when told)
    const back = vi.spyOn(video, 'blur');
    await fireEvent.pointerOver(video);
    expect(back).not.toHaveBeenCalled();
    await fireEvent.pointerOver(document.body);
    expect(back).toHaveBeenCalledTimes(1);
    vi.useFakeTimers();
    window.dispatchEvent(new Event('blur'));
    vi.advanceTimersByTime(1000);
    expect(back).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(2100);
    vi.useRealTimers();
    expect(back).toHaveBeenCalledTimes(2);
  });

  it('is as loud as Spotify says, and follows its volume and mute: YouTube is told', async () => {
    const spotify = createFakeSpotify();
    spotify.setVolume(0.3);
    render(Takanaka, { spotify, fetcher: net() });
    await open();
    await waitFor(() => expect(src()).toContain('enablejsapi=1'));
    const frame = screen.getByTitle<HTMLIFrameElement>('Takanaka');
    const said: { func?: string; args?: number[] }[] = [];
    vi.spyOn(frame.contentWindow!, 'postMessage').mockImplementation(((m: string) => said.push(JSON.parse(m))) as never);
    await fireEvent.load(frame);
    expect(said.find((m) => m.func === 'setVolume')!.args).toEqual([30]);
    spotify.setVolume(0.8);
    await waitFor(() => expect(said.filter((m) => m.func === 'setVolume').at(-1)!.args).toEqual([80]));
    spotify.toggleMute();
    await waitFor(() => expect(said.at(-1)!.func).toBe('mute'));
  });

  it('an Invidious server is opened with it, and again once the slider rests', async () => {
    const spotify = createFakeSpotify();
    spotify.setVolume(0.3);
    render(Takanaka, { spotify, fetcher: net(INVIDIOUS[0]!) });
    await open();
    await waitFor(() => expect(src()).toContain('volume=30'));
    spotify.setVolume(0.6);
    await waitFor(() => expect(src()).toContain('volume=60'), { timeout: 2000 });
    expect(src()).toContain(INVIDIOUS[0]);
  });

  it('leaves a paused Spotify paused', async () => {
    const spotify = createFakeSpotify();
    render(Takanaka, { spotify, fetcher: net() });
    await open();
    expect(spotify.nowPlaying().paused).toBe(true);
  });
});
