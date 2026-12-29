// The top of the 2D view's page for a discography is nibify's (src/twod/artistTop.ts).
import { fireEvent, screen } from '@testing-library/svelte';
import { startArtistTops } from '../src/twod/artistTop';
import { createFakeSpotify } from '../src/spotify/fake';

const uri = 'spotify:artist:sea';
const release = (id: string) => ({ uri: `spotify:album:${id}`, name: id, coverUrl: null, kind: 'album' as const, date: '2021', songs: 1 });

it('is put where the page asks, opens a top album by the page’s own cover, else its page, and goes when told', async () => {
  const spotify = createFakeSpotify({ start: '/accueil/discographie/sea', discographies: [{ uri, name: 'Sea Band', imageUrl: null, releases: [release('Pier'), release('Harbour')], topAlbums: ['spotify:album:Pier', 'spotify:album:Harbour'] }] });
  document.body.innerHTML = '<section><div id="host"></div><div class="acc-grid"><div class="acc-card" data-uri="spotify:album:Pier"></div></div></section>';
  const pressed = vi.fn();
  document.querySelector('.acc-card')!.addEventListener('click', pressed);
  const stop = startArtistTops(spotify);
  const detail: { host: HTMLElement; uri: string; stop?: () => void } = { host: document.getElementById('host')!, uri };
  const ask = () => window.dispatchEvent(new CustomEvent('nibify:artist-top', { cancelable: true, detail }));
  expect(ask()).toBe(false);
  await fireEvent.click(await screen.findByTitle('Pier'));
  expect(pressed).toHaveBeenCalledOnce();
  await fireEvent.click(screen.getByTitle('Harbour'));
  expect(spotify.location()).toBe('/album/Harbour');
  detail.stop!();
  expect(detail.host.childElementCount).toBe(0);
  stop();
  expect(ask()).toBe(true);
});
