// Spotify's own words beside the new song's cover (src/lib/namesAtOnce.ts).
import { startNamesAtOnce } from '../src/lib/namesAtOnce';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const song = (name: string, ...artists: string[]) => ({ ...fakeTrack(name), artists: artists.map((a) => ({ name: a, uri: `spotify:artist:${a}` })) });
const words = (name: string, ...artists: string[]) =>
  `<div class="Root__now-playing-bar"><div class="Lbox8s5"><div><span><a data-testid="context-item-link"><span>${name}</span></a></span></div><div class="artists">${artists.map((a) => `<a data-testid="context-item-info-artist">${a}</a>`).join(', ')}</div></div></div>`;
const said = () => document.body.textContent;

let stop = () => {};
afterEach(() => stop());

it("has the new name there at once, in the same text, and the old artists out of sight till Spotify writes the new one's", async () => {
  document.body.innerHTML = words('One', 'Ann');
  const text = document.querySelector('span span')!.firstChild!;
  const artists = document.querySelector('.artists')!;
  const waits = () => artists.hasAttribute('data-nib-waits');
  const spotify = createFakeSpotify();
  spotify.play([song('One', 'Ann'), song('Two', 'Bo'), song('Three', 'Bo')], null, 0);
  stop = startNamesAtOnce(spotify);
  spotify.next();
  expect(said()).toBe('TwoAnn');
  expect(document.querySelector('span span')!.firstChild).toBe(text);
  expect(waits()).toBe(true);
  artists.querySelector('a')!.textContent = 'Bo';
  await Promise.resolve();
  expect(waits()).toBe(false);
  // (the same one again: nothing to wait for)
  spotify.next();
  expect(said()).toBe('ThreeBo');
  expect(waits()).toBe(false);
});

it('shows them at once when gone back to before Spotify wrote any', () => {
  document.body.innerHTML = words('One', 'Ann');
  const spotify = createFakeSpotify();
  spotify.play([song('One', 'Ann'), song('Two', 'Bo'), song('Three', 'Cy')], null, 0);
  stop = startNamesAtOnce(spotify);
  spotify.next();
  spotify.next();
  expect(document.querySelector('[data-nib-waits]')).not.toBeNull();
  spotify.previous();
  spotify.previous();
  expect(said()).toBe('OneAnn');
  expect(document.querySelector('[data-nib-waits]')).toBeNull();
});

it('shows them again after a while, should Spotify write nothing', () => {
  vi.useFakeTimers();
  document.body.innerHTML = words('One', 'Ann');
  const spotify = createFakeSpotify();
  spotify.play([song('One', 'Ann'), song('Two', 'Bo')], null, 0);
  stop = startNamesAtOnce(spotify);
  spotify.next();
  vi.advanceTimersByTime(2100);
  expect(document.querySelector('[data-nib-waits]')).toBeNull();
  vi.useRealTimers();
});

it('leaves it all to Spotify where the old song is not what stands there', () => {
  document.body.innerHTML = words('Advertisement', 'Someone');
  const spotify = createFakeSpotify();
  spotify.play([song('One', 'Ann'), song('Two', 'Cy')], null, 0);
  stop = startNamesAtOnce(spotify);
  spotify.next();
  expect(said()).toBe('AdvertisementSomeone');
  expect(document.querySelector('[data-nib-waits]')).toBeNull();
});

it('keeps up when skipped on twice before Spotify writes any', () => {
  document.body.innerHTML = words('One', 'Ann');
  const spotify = createFakeSpotify();
  spotify.play([song('One', 'Ann'), song('Two', 'Bo'), song('Three', 'Cy')], null, 0);
  stop = startNamesAtOnce(spotify);
  spotify.next();
  spotify.next();
  expect(document.querySelector('a')!.textContent).toBe('Three');
});

it("finds them in the Now Playing panel, built as the owner's Report has it, and leaves a song's album of the same name", () => {
  document.body.innerHTML = `<div class="Root__right-sidebar"><div id="nibify-sidebar"><a>One</a><div>Ann</div></div>
    <aside><div id="top"><a><span>One</span></a></div><div id="body"><div><div class="hvJ">
      <div class="main-trackInfo-overlay"><span><a><span id="name">One</span></a></span></div>
      <div id="who"><div class="main-trackInfo-overlay"><span><a>Ann</a></span></div></div>
    </div><button>Add</button></div><p>Ann plays with Bo, and here are the words of the song.</p></div></aside></div>`;
  const spotify = createFakeSpotify();
  spotify.play([song('One', 'Ann'), song('Two', 'Bo')], null, 0);
  stop = startNamesAtOnce(spotify);
  spotify.next();
  expect(document.querySelector('#name')!.textContent).toBe('Two');
  expect(document.querySelector('#top')!.textContent!.trim()).toBe('One');
  expect(document.querySelector('#nibify-sidebar')!.textContent).toBe('OneAnn');
  expect([...document.querySelectorAll('[data-nib-waits]')].map((e) => e.id)).toEqual(['who']);
});
