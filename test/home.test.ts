import { ownHome } from '../src/home';
import { createFakeSpotify } from '../src/spotify/fake';

describe('Home', () => {
  it('lands on the 2D view when Spotify starts on Home', () => {
    const spotify = createFakeSpotify();
    ownHome(spotify);
    expect(spotify.location()).toBe('/accueil');
  });

  it('sends every later trip Home to the 2D view, without a back step to Home', () => {
    const spotify = createFakeSpotify({ start: '/search' });
    ownHome(spotify);

    spotify.navigate('/');
    expect(spotify.location()).toBe('/accueil');
    spotify.navigate('/home');
    expect(spotify.location()).toBe('/accueil');
    expect(spotify.pages()).toEqual(['/search', '/accueil', '/accueil']);
  });

  it('is the 2D view after the shelf too: the shelf has its own button', () => {
    const spotify = createFakeSpotify({ start: '/search' });
    ownHome(spotify);
    spotify.navigate('/cd-shelf');
    spotify.navigate('/');
    expect(spotify.location()).toBe('/accueil');
  });

  it('leaves every other page alone', () => {
    const spotify = createFakeSpotify();
    ownHome(spotify);
    spotify.navigate('/cd-shelf');
    spotify.navigate('/album/xyz');
    expect(spotify.location()).toBe('/album/xyz');
  });
});
