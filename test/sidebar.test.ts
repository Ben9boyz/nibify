// The Nibify sidebar against the fake Spotify: what the listener sees, and what their clicks do.
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import Sidebar from '../src/parts/Sidebar.svelte';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const songs = [fakeTrack('Morning', 'spotify:album:sun'), fakeTrack('Noon', 'spotify:album:sun', 200_000), fakeTrack('Dusk', 'spotify:album:sun')];

function setup(from = 0) {
  const spotify = createFakeSpotify();
  spotify.play(songs, 'spotify:album:sun', from);
  render(Sidebar, { spotify, tickMs: 10 });
  return spotify;
}

const record = () => document.querySelector('.vinyl')!;

describe('the Nibify sidebar', () => {
  it('shows the playing song and its artist on a spinning record', () => {
    setup();
    expect(screen.getByRole('heading', { name: 'Morning' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'The Fakes' })).toBeTruthy();
    expect(record().classList.contains('on')).toBe(true);
  });

  it('stops the record when playback pauses, and starts it again', async () => {
    setup();
    await fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(record().classList.contains('on')).toBe(false);
    await fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(record().classList.contains('on')).toBe(true);
  });

  it('changes the record with each song, next and previous', async () => {
    setup(1);
    await fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('heading', { name: 'Dusk' })).toBeTruthy();
    await fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(screen.getByRole('heading', { name: 'Noon' })).toBeTruthy();
  });

  it('follows a song change made elsewhere (another device, the 2D view)', async () => {
    const spotify = setup();
    spotify.next();
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Noon' })).toBeTruthy());
  });

  it("goes to the artist's page", async () => {
    const spotify = setup();
    await fireEvent.click(screen.getByRole('button', { name: 'The Fakes' }));
    expect(spotify.location()).toBe('/artist/fakes');
  });

  it('shows the elapsed and total time, and keeps the elapsed time moving', async () => {
    const spotify = setup(1);
    expect(screen.getByText('3:20')).toBeTruthy();
    spotify.seek(61_000);
    await waitFor(() => expect(screen.getByText('1:01')).toBeTruthy());
  });

  it('seeks where the progress bar is let go, not while it is dragged', async () => {
    const spotify = setup(1);
    const bar = screen.getByRole('slider', { name: 'Seek' }) as HTMLInputElement;
    expect(bar.max).toBe('200000');

    await fireEvent.input(bar, { target: { value: '90000' } });
    expect(spotify.nowPlaying().positionMs).toBe(0);
    expect(screen.getByText('1:30')).toBeTruthy();

    await fireEvent.change(bar, { target: { value: '90000' } });
    expect(spotify.nowPlaying().positionMs).toBe(90_000);
  });

  it("opens the album's page from the song's name", async () => {
    const spotify = setup();
    await fireEvent.click(screen.getByRole('button', { name: 'Morning' }));
    expect(spotify.location()).toBe('/album/sun');
  });

  it('shows the record in its sleeve, pulled out beside it', () => {
    setup();
    expect(document.querySelector('.sleeve .vinyl')).toBeTruthy();
  });

  it('says so when nothing plays', () => {
    render(Sidebar, { spotify: createFakeSpotify(), tickMs: 10 });
    expect(screen.getByText('Nothing playing')).toBeTruthy();
    expect(screen.getByText('Ready. Pick a record.')).toBeTruthy();
    expect(document.querySelector('.vinyl')).toBeNull();
  });
});
