// TAKANAKA, beside the 2D/3D switch: a floating YouTube player (no-cookie embed) that pauses Spotify.
import { fireEvent, render, screen } from '@testing-library/svelte';
import Takanaka, { takanakaEmbed } from '../src/parts/Takanaka.svelte';
import { createFakeSpotify } from '../src/spotify/fake';

describe('TAKANAKA', () => {
  it('embeds the video from youtube-nocookie, autoplaying on a loop', () => {
    const url = new URL(takanakaEmbed('https://xpui.app.spotify.com'));
    expect(url.host).toBe('www.youtube-nocookie.com');
    expect(url.pathname).toBe('/embed/qqgmrDE4p40');
    expect(url.searchParams.get('loop')).toBe('1');
    expect(url.searchParams.get('playlist')).toBe('qqgmrDE4p40');
    expect(url.searchParams.get('autoplay')).toBe('1');
  });

  it('opens the player and pauses Spotify; Esc closes it', async () => {
    const spotify = createFakeSpotify();
    spotify.togglePlay();
    expect(spotify.nowPlaying().paused).toBe(false);
    render(Takanaka, { spotify });
    await fireEvent.click(screen.getByRole('button', { name: 'TAKANAKA' }));
    expect(screen.getByTitle('Takanaka on YouTube')).toBeTruthy();
    expect(spotify.nowPlaying().paused).toBe(true);
    await fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('leaves a paused Spotify paused', async () => {
    const spotify = createFakeSpotify();
    render(Takanaka, { spotify });
    await fireEvent.click(screen.getByRole('button', { name: 'TAKANAKA' }));
    expect(spotify.nowPlaying().paused).toBe(true);
  });
});
