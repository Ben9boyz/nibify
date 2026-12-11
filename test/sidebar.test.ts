// The Nibify sidebar against the fake Spotify: what the listener sees, and what their clicks do.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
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
    expect(within(screen.getByRole('complementary', { name: 'Player' })).getByRole('button', { name: 'The Fakes' })).toBeTruthy();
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
    await fireEvent.click(within(screen.getByRole('complementary', { name: 'Player' })).getByRole('button', { name: 'The Fakes' }));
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

  describe('the rest of the bottom bar', () => {
    it('switches shuffle, and goes round the repeat modes', async () => {
      const spotify = setup();
      await fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }));
      expect(spotify.nowPlaying().shuffle).toBe(true);
      expect(screen.getByRole('button', { name: 'Shuffle' }).getAttribute('aria-pressed')).toBe('true');
      await fireEvent.click(screen.getByRole('button', { name: 'Repeat' }));
      expect(spotify.nowPlaying().repeat).toBe('context');
      await fireEvent.click(screen.getByRole('button', { name: 'Repeat all' }));
      expect(spotify.nowPlaying().repeat).toBe('track');
      await fireEvent.click(screen.getByRole('button', { name: 'Repeat one' }));
      expect(spotify.nowPlaying().repeat).toBe('off');
    });

    it('sets the volume, and mutes and unmutes', async () => {
      const spotify = setup();
      await fireEvent.input(screen.getByRole('slider', { name: 'Volume' }), { target: { value: '80' } });
      expect(spotify.nowPlaying().volume).toBe(0.8);
      await fireEvent.click(screen.getByRole('button', { name: 'Mute' }));
      expect(spotify.nowPlaying().muted).toBe(true);
      expect((screen.getByRole('slider', { name: 'Volume' }) as HTMLInputElement).value).toBe('0');
      await fireEvent.click(screen.getByRole('button', { name: 'Unmute' }));
      expect(spotify.nowPlaying().muted).toBe(false);
    });

    it('likes the song with ♥, and unlikes it', async () => {
      const spotify = setup();
      await fireEvent.click(screen.getByRole('button', { name: 'Add to Liked Songs' }));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Remove from Liked Songs' })).toBeTruthy());
      expect(spotify.nowPlaying().liked).toBe(true);
      await fireEvent.click(screen.getByRole('button', { name: 'Remove from Liked Songs' }));
      await waitFor(() => expect(spotify.nowPlaying().liked).toBe(false));
    });

    it('adds the song to the queue or a playlist with ＋', async () => {
      const spotify = setup();
      await fireEvent.click(screen.getByRole('button', { name: 'Add Morning to…' }));
      await fireEvent.click(await screen.findByRole('menuitem', { name: 'Add to queue' }));
      await waitFor(() => expect(spotify.queue().queued.map((e) => e.track.name)).toEqual(['Morning']));
      await fireEvent.click(screen.getByRole('button', { name: 'Add Morning to…' }));
      await fireEvent.click(await screen.findByRole('menuitem', { name: 'Road trip' }));
      await waitFor(() => expect(spotify.playlistUris('spotify:playlist:road')).toEqual([songs[0]!.uri]));
      expect(screen.queryByRole('menu')).toBeNull();
    });

    it('moves playback to another device', async () => {
      const spotify = setup();
      await fireEvent.click(screen.getByRole('button', { name: 'Devices' }));
      expect((await screen.findByRole('menuitemradio', { name: 'This computer' })).getAttribute('aria-checked')).toBe('true');
      await fireEvent.click(screen.getByRole('menuitemradio', { name: 'Kitchen' }));
      await waitFor(async () => expect((await spotify.devices()).find((d) => d.active)!.id).toBe('kitchen'));
    });

    it("opens Spotify's lyrics and full screen", async () => {
      const spotify = setup();
      await fireEvent.click(screen.getByRole('button', { name: 'Lyrics' }));
      await fireEvent.click(screen.getByRole('button', { name: 'Full screen' }));
      expect(spotify.opened()).toEqual(['lyrics', 'fullscreen']);
    });
  });

  describe('the queue', () => {
    const extra = [fakeTrack('Rain'), fakeTrack('Snow')];
    async function queued(...names: string[]) {
      const spotify = createFakeSpotify({ catalog: extra });
      spotify.play(songs, 'spotify:album:sun', 0);
      await spotify.addToQueue(names.map((n) => `spotify:track:${n.toLowerCase()}`));
      render(Sidebar, { spotify, tickMs: 10 });
      await fireEvent.click(screen.getByRole('button', { name: 'Open queue' }));
      return spotify;
    }
    const rows = () => [...document.querySelectorAll('ol[aria-label="Next in queue"] li')].map((li) => li.querySelector('.name')!.textContent);

    it('shows what is queued, then what comes next from the album', async () => {
      await queued('Rain');
      expect(rows()).toEqual(['Rain']);
      const from = [...document.querySelectorAll('ol[aria-label="Next from"] .name')].map((n) => n.textContent);
      expect(from).toEqual(['Noon', 'Dusk']);
      expect(screen.getByText('Fake Album')).toBeTruthy();
    });

    it('updates live when the queue changes elsewhere', async () => {
      const spotify = await queued();
      expect(screen.getByText(/Nothing queued/)).toBeTruthy();
      await spotify.addToQueue(['spotify:track:snow']);
      await waitFor(() => expect(rows()).toEqual(['Snow']));
    });

    it('takes a song out with ×, the right copy when it is queued twice', async () => {
      const spotify = await queued('Rain', 'Snow', 'Rain');
      const [, , second] = spotify.queue().queued;
      const xs = screen.getAllByRole('button', { name: 'Remove Rain from the queue' });
      await fireEvent.click(xs[1]!);
      await waitFor(() => expect(rows()).toEqual(['Rain', 'Snow']));
      expect(spotify.queue().queued.map((e) => e.uid)).not.toContain(second!.uid);
    });

    it('reorders by dragging a song by its grip', async () => {
      const spotify = await queued('Rain', 'Snow', 'Rain');
      const lis = document.querySelectorAll('ol[aria-label="Next in queue"] li');
      await fireEvent.pointerDown(lis[2]!.querySelector('.grip')!);
      expect(lis[2]!.getAttribute('draggable')).toBe('true');
      await fireEvent.dragStart(lis[2]!);
      await fireEvent.dragOver(lis[0]!);
      await fireEvent.drop(lis[0]!);
      await waitFor(() => expect(spotify.queue().queued.map((e) => e.track.name)).toEqual(['Rain', 'Rain', 'Snow']));
      expect(rows()).toEqual(['Rain', 'Rain', 'Snow']);
    });

    it('only lets a row be dragged by its grip', async () => {
      await queued('Rain', 'Snow');
      const li = document.querySelector('ol[aria-label="Next in queue"] li')!;
      expect(li.getAttribute('draggable')).toBe('false');
    });

    it('moves with Alt and the arrows, and takes out with Delete', async () => {
      const spotify = await queued('Rain', 'Snow');
      await fireEvent.keyDown(screen.getByRole('button', { name: 'Snow, The Fakes' }), { key: 'ArrowUp', altKey: true });
      await waitFor(() => expect(rows()).toEqual(['Snow', 'Rain']));
      await fireEvent.keyDown(screen.getByRole('button', { name: 'Rain, The Fakes' }), { key: 'Delete' });
      await waitFor(() => expect(rows()).toEqual(['Snow']));
      expect(spotify.queue().queued).toHaveLength(1);
    });

    it('jumps to a queued song, skipping the ones before it', async () => {
      const spotify = await queued('Rain', 'Snow', 'Rain');
      const copies = screen.getAllByRole('button', { name: 'Rain, The Fakes' });
      await fireEvent.click(copies[1]!);
      await waitFor(() => expect(screen.getByRole('heading', { name: 'Rain' })).toBeTruthy());
      expect(spotify.queue().queued).toHaveLength(0);
      expect(rows()).toEqual([]);
    });

    it('jumps ahead on the album from Next from', async () => {
      await queued();
      await fireEvent.click(screen.getByRole('button', { name: 'Dusk, The Fakes' }));
      await waitFor(() => expect(screen.getByRole('heading', { name: 'Dusk' })).toBeTruthy());
    });
  });

  it('⚙ opens Tune the room; its choices are remembered, and Esc closes it back to ⚙', async () => {
    localStorage.clear();
    setup();
    const gear = screen.getByRole('button', { name: 'Tune the room' });
    await fireEvent.click(gear);
    expect(screen.getByRole('complementary', { name: 'Tune the room' })).toBeTruthy();
    await fireEvent.click(screen.getByRole('button', { name: 'Follows the clock' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Always light' }));
    expect(screen.getByRole('button', { name: 'Always light' }).getAttribute('aria-pressed')).toBe('true');
    expect(JSON.parse(localStorage.getItem('nibify:settings')!)).toMatchObject({ room: 'clock', scheme: 'light' });
    await fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('complementary', { name: 'Tune the room' })).toBeNull();
    expect(document.activeElement).toBe(gear);
    await fireEvent.click(gear);
    await fireEvent.click(screen.getByRole('button', { name: 'Follows the record' }));
    await fireEvent.click(screen.getByRole('button', { name: 'As the cover is' }));
  });

  it('the 2D/3D switch opens the other view and remembers it', async () => {
    localStorage.clear();
    const spotify = setup();
    const three = screen.getByRole('button', { name: '3D' });
    await fireEvent.click(three);
    await waitFor(() => expect(spotify.location()).toBe('/cd-shelf'));
    expect(three.getAttribute('aria-pressed')).toBe('true');
    expect(JSON.parse(localStorage.getItem('nibify:settings')!).view).toBe('3d');
    await fireEvent.click(screen.getByRole('button', { name: '2D' }));
    await waitFor(() => expect(spotify.location()).toBe('/accueil'));
  });

  it("Tune the room offers Spotify's bottom bar instead of the sidebar", async () => {
    localStorage.clear();
    setup();
    await fireEvent.click(screen.getByRole('button', { name: 'Tune the room' }));
    await fireEvent.click(screen.getByRole('button', { name: "Spotify's bottom bar" }));
    expect(JSON.parse(localStorage.getItem('nibify:settings')!).player).toBe('bar');
    await fireEvent.click(screen.getByRole('button', { name: 'Nibify sidebar' }));
    expect(JSON.parse(localStorage.getItem('nibify:settings')!).player).toBe('sidebar');
  });

  describe("like Spotify's Now playing", () => {
    it('shows just the next song, and opens the whole queue on asking', async () => {
      setup();
      const next = screen.getByRole('region', { name: 'Next in queue' });
      expect(next.textContent).toContain('Noon');
      expect(next.textContent).not.toContain('Dusk');
      expect(document.querySelector('ol[aria-label="Next from"]')).toBeNull();
      await fireEvent.click(screen.getByRole('button', { name: 'Open queue' }));
      expect(document.querySelector('ol[aria-label="Next from"]')!.textContent).toContain('Dusk');
      await fireEvent.click(screen.getByRole('button', { name: 'Close queue' }));
      expect(document.querySelector('ol[aria-label="Next from"]')).toBeNull();
    });

    it('the next song plays on a click', async () => {
      const spotify = setup();
      await fireEvent.click(within(screen.getByRole('region', { name: 'Next in queue' })).getByRole('button', { name: /Noon/ }));
      await waitFor(() => expect(spotify.nowPlaying().track?.name).toBe('Noon'));
    });

    it('tells about the artist: picture, monthly listeners and their story', async () => {
      const spotify = createFakeSpotify({
        artists: [{ uri: 'spotify:artist:fakes', name: 'The Fakes', imageUrl: 'pic:fakes', monthlyListeners: 1234567, bio: 'Four friends <a href="x">from Bergen</a> who never met.' }],
      });
      spotify.play(songs, 'spotify:album:sun', 0);
      render(Sidebar, { spotify, tickMs: 10 });
      const about = await screen.findByRole('region', { name: 'About the artist' });
      expect(about.textContent).toContain('1,234,567 monthly listeners');
      expect(about.textContent).toContain('Four friends from Bergen who never met.');
      await fireEvent.click(within(about).getByRole('button', { name: 'The Fakes' }));
      expect(spotify.location()).toBe('/artist/fakes');
    });

    it('leaves the artist out when Spotify says nothing about them', async () => {
      setup();
      await new Promise((r) => setTimeout(r, 20));
      expect(screen.queryByRole('region', { name: 'About the artist' })).toBeNull();
    });

    it("credits the song's artists", () => {
      const spotify = createFakeSpotify();
      const duet = { ...fakeTrack('Duet', 'spotify:album:sun'), artists: [{ name: 'Ana', uri: 'spotify:artist:ana' }, { name: 'Bo', uri: 'spotify:artist:bo' }] };
      spotify.play([duet], 'spotify:album:sun', 0);
      render(Sidebar, { spotify, tickMs: 10 });
      const credits = screen.getByRole('region', { name: 'Credits' });
      expect(credits.textContent).toContain('Ana');
      expect(credits.textContent).toContain('Main artist');
      expect(credits.textContent).toContain('Bo');
      expect(credits.textContent).toContain('Featured');
    });
  });

  it('Tune the room chooses how an album opens', async () => {
    localStorage.clear();
    setup();
    await fireEvent.click(screen.getByRole('button', { name: 'Tune the room' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Pulled out' }));
    expect(JSON.parse(localStorage.getItem('nibify:settings')!).albumOpens).toBe('pull');
    await fireEvent.click(screen.getByRole('button', { name: 'Drop-down' }));
    expect(JSON.parse(localStorage.getItem('nibify:settings')!).albumOpens).toBe('drop');
  });

  it('Tune the room sets how many covers to a row, and where their names go', async () => {
    localStorage.clear();
    setup();
    await fireEvent.click(screen.getByRole('button', { name: 'Tune the room' }));
    await fireEvent.input(screen.getByRole('slider', { name: 'Covers per row' }), { target: { value: '6' } });
    expect(JSON.parse(localStorage.getItem('nibify:settings')!).perRow).toBe(6);
    expect(screen.getByText('6 to a row')).toBeTruthy();
    await fireEvent.click(screen.getByRole('button', { name: 'Auto' }));
    expect(JSON.parse(localStorage.getItem('nibify:settings')!).perRow).toBe(0);
    await fireEvent.click(screen.getByRole('button', { name: 'On hover' }));
    expect(JSON.parse(localStorage.getItem('nibify:settings')!).labels).toBe('hover');
  });
});
