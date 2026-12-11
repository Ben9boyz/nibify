import { ownHome } from '../src/home';
import { createFakeSpotify } from '../src/spotify/fake';

describe('Home', () => {
  it('lands on the 2D view when Spotify starts on Home', () => {
    const spotify = createFakeSpotify();
    ownHome(spotify, () => '2d');
    expect(spotify.location()).toBe('/accueil');
  });

  it('sends every later trip Home to the chosen view, without a back step to Home', () => {
    const spotify = createFakeSpotify({ start: '/search' });
    ownHome(spotify, () => '2d');

    spotify.navigate('/');
    expect(spotify.location()).toBe('/accueil');
    spotify.navigate('/home');
    expect(spotify.location()).toBe('/accueil');
    expect(spotify.pages()).toEqual(['/search', '/accueil', '/accueil']);
  });

  it('asks for the view each time, so a later switch is followed', () => {
    const spotify = createFakeSpotify({ start: '/search' });
    let view: '2d' | '3d' = '2d';
    ownHome(spotify, () => view);

    view = '3d';
    spotify.navigate('/');
    expect(spotify.location()).toBe('/cd-shelf');
  });

  it('leaves every other page alone', () => {
    const spotify = createFakeSpotify();
    ownHome(spotify, () => '2d');
    spotify.navigate('/cd-shelf');
    spotify.navigate('/album/xyz');
    expect(spotify.location()).toBe('/album/xyz');
  });
});

describe('the view last used', () => {
  it('is whichever view was last opened, however it was reached', () => {
    const spotify = createFakeSpotify({ start: '/search' });
    const used: string[] = [];
    ownHome(spotify, () => '2d', (v) => used.push(v));
    spotify.navigate('/cd-shelf');
    spotify.navigate('/album/xyz');
    spotify.navigate('/accueil');
    expect(used).toEqual(['3d', '2d']);
  });
});
