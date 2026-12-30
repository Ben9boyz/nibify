// Nibify owns Spotify's Home. Both upstream views used to redirect Home to themselves and raced;
// their redirects are removed (see vendor/*/NIBIFY-CHANGES.md) and Home goes to the 2D view, whichever was open last: the 3D shelf has its own
// button (the owner's ask). Unless Settings → Home says Spotify's: then Home is Spotify's own page. Either way it's one button,
// Spotify's own beside its search (topBar.ts).
import { settings } from './lib/settings.svelte';
import type { SpotifyAdapter, Unsubscribe } from './spotify/adapter';

export type View = '2d' | '3d';

export const VIEW_PATHS: Record<View, string> = { '2d': '/accueil', '3d': '/cd-shelf' };

export const isHome = (path: string) => path === '/' || path === '/home';

/** Sends Home, now and from now on, to the 2D view. */
export function ownHome(spotify: SpotifyAdapter): Unsubscribe {
  const route = (path: string) => {
    if (settings.home === 'nibify' && isHome(path)) spotify.replace(VIEW_PATHS['2d']);
  };
  const stop = spotify.onNavigate(route);
  route(spotify.location());
  return stop;
}

/** What a press on Home opens. */
export const homePath = (): string => (settings.home === 'spotify' ? '/' : VIEW_PATHS['2d']);

/** Which Home you have was changed: from one's page to the other's at once. */
export function homeChanged(spotify: SpotifyAdapter): void {
  document.body.classList.toggle('nib-spotify-home', settings.home === 'spotify');
  const at = spotify.location();
  if (settings.home === 'spotify' ? at === VIEW_PATHS['2d'] : isHome(at)) spotify.replace(homePath());
}
