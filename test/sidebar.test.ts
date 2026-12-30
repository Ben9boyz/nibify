// The Nibify sidebar against the fake Spotify: what the listener sees, and what their clicks do.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { startFullScreen } from '../src/lib/fullscreen';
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
    expect(spotify.location()).toBe('/accueil/discographie/fakes');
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
      expect(await screen.findByText('Morning added to the queue')).toBeTruthy();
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
      // and says so, as Spotify's own bar does; from there it comes back
      const away = await screen.findByRole('button', { name: /Playing on Kitchen/ });
      await fireEvent.click(away);
      await fireEvent.click(await screen.findByRole('menuitemradio', { name: 'This computer' }));
      await waitFor(() => expect(screen.queryByRole('button', { name: /Playing on/ })).toBeNull());
      expect(spotify.playingHere()).toBe(true);
    });

    it('says where the music plays when it was moved elsewhere (another device, the phone)', async () => {
      const spotify = setup();
      expect(screen.queryByRole('button', { name: /Playing on/ })).toBeNull();
      await spotify.transferTo('kitchen');
      expect(await screen.findByRole('button', { name: /Playing on Kitchen/ }, { timeout: 2000 })).toBeTruthy();
    });

    it.each(['Full screen', 'Open Fake Album full screen'])('%s opens the full-screen player', async (name) => {
      const spotify = setup();
      const stop = startFullScreen(spotify);
      await fireEvent.click(screen.getByRole('button', { name }));
      expect(screen.getByRole('dialog', { name: 'Now playing' })).toBeTruthy();
      stop();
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

    it('a song further on played now skips the queued ones before it: Undo puts them back first, the song plays on', async () => {
      const spotify = await queued('Rain', 'Snow', 'Rain');
      await fireEvent.click(document.querySelector('ol[aria-label="Next from"] .song')!);
      await waitFor(() => expect(screen.getByText('3 queued songs skipped')).toBeTruthy());
      expect(spotify.nowPlaying().track!.name).toBe('Noon');
      expect(rows()).toEqual([]);
      await spotify.addToQueue(['spotify:track:snow']);
      await fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
      await waitFor(() => expect(rows()).toEqual(['Rain', 'Snow', 'Rain', 'Snow']));
      expect(spotify.nowPlaying().track!.name).toBe('Noon');
    });

    it('the first queued song played now skips nothing: nothing to undo', async () => {
      const spotify = await queued('Rain', 'Snow');
      await fireEvent.click(document.querySelector('ol[aria-label="Next in queue"] .song')!);
      await waitFor(() => expect(spotify.nowPlaying().track!.name).toBe('Rain'));
      expect(rows()).toEqual(['Snow']);
      expect(screen.queryByText(/skipped/)).toBeNull();
    });

    it('says how long the queued songs last, when Spotify gives the length of each', async () => {
      const spotify = createFakeSpotify({ catalog: [fakeTrack('Rain', 'spotify:album:x', 200_000), fakeTrack('Long', 'spotify:album:x', 5_200_000), fakeTrack('Snow', 'spotify:album:x', 0)] });
      render(Sidebar, { spotify, tickMs: 10 });
      await fireEvent.click(screen.getByRole('button', { name: 'Open queue' }));
      const said = () => document.querySelector('.qn')?.textContent?.replace(/\s+/g, ' ');
      await spotify.addToQueue(['spotify:track:rain']);
      await waitFor(() => expect(said()).toBe('1 song · 3 min'));
      await spotify.addToQueue(['spotify:track:long']);
      await waitFor(() => expect(said()).toBe('2 songs · 1 h 30 min'));
      await spotify.addToQueue(['spotify:track:snow']);
      await waitFor(() => expect(said()).toBe('3 songs'));
    });

    it('updates live when the queue changes elsewhere', async () => {
      const spotify = await queued();
      expect(screen.getByText(/Nothing queued/)).toBeTruthy();
      await spotify.addToQueue(['spotify:track:snow']);
      await waitFor(() => expect(rows()).toEqual(['Snow']));
    });

    it('Undo puts one back where it was, and a cleared queue back in order, after what was queued since', async () => {
      const spotify = await queued('Rain', 'Snow', 'Sun');
      const names = () => spotify.queue().queued.map((e) => e.track.name.toLowerCase());
      await fireEvent.click(screen.getByRole('button', { name: 'Remove Snow from the queue' }));
      await fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));
      await waitFor(() => expect(names()).toEqual(['rain', 'snow', 'sun']));
      await screen.findByText('Back in the queue');
      await fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
      await waitFor(() => expect(names()).toEqual([]));
      expect(await screen.findByText('Queue cleared, 3 songs')).toBeTruthy();
      await spotify.addToQueue([spotify.nowPlaying().track!.uri]);
      const now = names();
      await fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
      await waitFor(() => expect(names()).toEqual([...now, 'rain', 'snow', 'sun']));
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
      expect(spotify.location()).toBe('/accueil/discographie/fakes');
    });

    it("opens the artist's About as Spotify's does: their photos, rank, followers, listeners and the whole story; closed with ✕ or Esc", async () => {
      const story = 'Four friends from Bergen who never met. '.repeat(8).trim();
      const spotify = createFakeSpotify({
        artists: [{ uri: 'spotify:artist:fakes', name: 'The Fakes', imageUrl: 'pic:fakes', monthlyListeners: 1234567, bio: story, followers: 89012, worldRank: 394, gallery: ['pic:g1', 'pic:g2'] }],
      });
      spotify.play(songs, 'spotify:album:sun', 0);
      render(Sidebar, { spotify, tickMs: 10 });
      const about = await screen.findByRole('region', { name: 'About the artist' });
      await fireEvent.click(within(about).getByRole('button', { name: 'More about The Fakes' }));
      const pop = screen.getByRole('dialog', { name: 'About The Fakes' });
      expect(pop.textContent).toContain('#394');
      expect(pop.textContent).toContain('89,012');
      expect(pop.textContent).toContain('1,234,567');
      expect(pop.textContent).toContain(story);
      expect(pop.querySelector('img')?.getAttribute('src')).toBe('pic:g1');
      await fireEvent.click(within(pop).getByRole('button', { name: 'Next photo' }));
      expect(pop.querySelector('img')?.getAttribute('src')).toBe('pic:g2');
      await fireEvent.keyDown(window, { key: 'Escape' });
      expect(screen.queryByRole('dialog')).toBeNull();
      await fireEvent.click(within(about).getByRole('button', { name: 'More about The Fakes' }));
      await fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }));
      expect(screen.queryByRole('dialog')).toBeNull();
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

});
