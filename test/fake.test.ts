import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const album = [fakeTrack('One', 'spotify:album:a'), fakeTrack('Two', 'spotify:album:a'), fakeTrack('Three', 'spotify:album:a')];

describe('the fake Spotify', () => {
  it('plays a context from a song and tells listeners when the song changes', () => {
    const spotify = createFakeSpotify();
    const heard: string[] = [];
    spotify.onSongChange((now) => heard.push(now.track!.name));

    spotify.play(album, 'spotify:album:a', 1);
    spotify.next();
    spotify.previous();

    expect(heard).toEqual(['Two', 'Three', 'Two']);
    expect(spotify.nowPlaying()).toMatchObject({ contextUri: 'spotify:album:a', paused: false, positionMs: 0 });
  });

  it('goes back to the start of the song when previous comes late in it', () => {
    const spotify = createFakeSpotify();
    spotify.play(album, 'spotify:album:a', 1);
    spotify.seek(10_000);
    spotify.previous();
    expect(spotify.nowPlaying()).toMatchObject({ track: { name: 'Two' }, positionMs: 0 });
  });

  it('stops after the last song unless repeat is on', () => {
    const spotify = createFakeSpotify();
    spotify.play(album, 'spotify:album:a', 2);
    spotify.next();
    expect(spotify.nowPlaying()).toMatchObject({ track: { name: 'Three' }, paused: true });

    spotify.setRepeat('context');
    spotify.next();
    expect(spotify.nowPlaying().track!.name).toBe('One');
  });

  it('skips on next even when repeating one song, and then repeats the context', () => {
    const spotify = createFakeSpotify();
    spotify.play(album, 'spotify:album:a', 0);
    spotify.setRepeat('track');
    spotify.next();
    expect(spotify.nowPlaying()).toMatchObject({ track: { name: 'Two' }, repeat: 'context' });
  });

  it('pauses, resumes and mutes, and tells listeners about play/pause', () => {
    const spotify = createFakeSpotify();
    spotify.play(album, 'spotify:album:a');
    const paused: boolean[] = [];
    spotify.onPlayPause((now) => paused.push(now.paused));

    spotify.togglePlay();
    spotify.togglePlay();
    spotify.setVolume(1.4);
    spotify.toggleMute();

    expect(paused).toEqual([true, false]);
    expect(spotify.nowPlaying()).toMatchObject({ volume: 1, muted: true });
  });

  it('keeps a history of pages and reports where the listener goes', () => {
    const spotify = createFakeSpotify();
    const seen: string[] = [];
    const stop = spotify.onNavigate((path) => seen.push(path));

    spotify.navigate('/search');
    spotify.replace('/accueil');
    stop();
    spotify.navigate('/cd-shelf');

    expect(seen).toEqual(['/search', '/accueil']);
    expect(spotify.location()).toBe('/cd-shelf');
    expect(spotify.pages()).toEqual(['/', '/accueil', '/cd-shelf']);
  });
});

describe('the fake Spotify panel', () => {
  it('counts the times Nibify asked for the Now Playing panel', () => {
    const spotify = createFakeSpotify();
    spotify.showNowPlayingPanel();
    expect(spotify.panelRequests()).toBe(1);
  });
});
