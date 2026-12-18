// TAKANAKA, beside the 2D/3D switch: a player over the whole window (Invidious, no ads; YouTube as fallback) that
// pauses Spotify.
import { fireEvent, render, screen } from '@testing-library/svelte';
import Takanaka, { takanakaEmbed, youtubeEmbed } from '../src/parts/Takanaka.svelte';
import { createFakeSpotify } from '../src/spotify/fake';

describe('TAKANAKA', () => {
  it('embeds the video from Invidious, autoplaying on a loop', () => {
    const url = new URL(takanakaEmbed());
    expect(url.pathname).toBe('/embed/qqgmrDE4p40');
    expect(url.searchParams.get('autoplay')).toBe('1');
    expect(url.searchParams.get('loop')).toBe('1');
  });

  it('falls back to YouTube’s no-cookie embed, looping the one video', () => {
    const url = new URL(youtubeEmbed('https://xpui.app.spotify.com'));
    expect(url.host).toBe('www.youtube-nocookie.com');
    expect(url.searchParams.get('loop')).toBe('1');
    expect(url.searchParams.get('playlist')).toBe('qqgmrDE4p40');
  });

  it('opens the player and pauses Spotify; the fallback swaps to YouTube; Esc closes it', async () => {
    const spotify = createFakeSpotify();
    spotify.togglePlay();
    render(Takanaka, { spotify });
    await fireEvent.click(screen.getByRole('button', { name: 'TAKANAKA' }));
    expect(spotify.nowPlaying().paused).toBe(true);
    expect(screen.getByTitle('Takanaka').getAttribute('src')).toBe(takanakaEmbed());
    await fireEvent.click(screen.getByRole('button', { name: 'Not loading? YouTube' }));
    expect(screen.getByTitle('Takanaka').getAttribute('src')).toContain('youtube-nocookie.com');
    await fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('fills Spotify’s main view, not the top bar, and leaves it when closed', async () => {
    const main = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'Root__main-view' }));
    render(Takanaka, { spotify: createFakeSpotify() });
    await fireEvent.click(screen.getByRole('button', { name: 'TAKANAKA' }));
    expect(main.querySelector('[role="dialog"]')).toBeTruthy();
    await fireEvent.click(screen.getByRole('button', { name: 'Close Takanaka' }));
    expect(main.querySelector('[role="dialog"]')).toBeNull();
    main.remove();
  });

  it('leaves a paused Spotify paused', async () => {
    const spotify = createFakeSpotify();
    render(Takanaka, { spotify });
    await fireEvent.click(screen.getByRole('button', { name: 'TAKANAKA' }));
    expect(spotify.nowPlaying().paused).toBe(true);
  });
});
