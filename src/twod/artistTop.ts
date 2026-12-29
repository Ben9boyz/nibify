// The 2D view's page for an artist's discography says where the top of it goes (`nibify:artist-top`, vendored compact's
// accueil/index.js `useNibArtistTop`): nibify puts the artist's banner, popular songs and top albums there, as in the
// drop-down and the sleeve. Where nobody answers, the page has its own plain heading.
import { mount, unmount } from 'svelte';
import ArtistPageTop from '../parts/ArtistPageTop.svelte';
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';

interface Asked {
  host: HTMLElement;
  uri: string;
  /** set here: takes it away again */
  stop?: () => void;
}

export function startArtistTops(spotify: SpotifyAdapter): Unsubscribe {
  const on = (e: Event) => {
    const asked = (e as CustomEvent<Asked>).detail;
    e.preventDefault();
    const cardOf = (uri: string) => asked.host.parentElement?.querySelector<HTMLElement>(`.acc-grid .acc-card[data-uri="${CSS.escape(uri)}"]`) ?? null;
    const app = mount(ArtistPageTop, { target: asked.host, props: { spotify, uri: asked.uri, cardOf } });
    asked.stop = () => void unmount(app);
  };
  window.addEventListener('nibify:artist-top', on);
  return () => window.removeEventListener('nibify:artist-top', on);
}
