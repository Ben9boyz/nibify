// Nibify owns Spotify's Home. Both upstream views used to redirect Home to themselves and raced;
// their redirects are removed (see vendor/*/NIBIFY-CHANGES.md) and Home goes to the 2D view, always: the 3D shelf has its own button
// beside it (the owner's ask; it opened the view last used while nibify had a 2D/3D switch).
import type { SpotifyAdapter, Unsubscribe } from './spotify/adapter';

export type View = '2d' | '3d';

export const VIEW_PATHS: Record<View, string> = { '2d': '/accueil', '3d': '/cd-shelf' };

const isHome = (path: string) => path === '/' || path === '/home';

/** Sends Home, now and from now on, to the 2D view. */
export function ownHome(spotify: SpotifyAdapter): Unsubscribe {
  const route = (path: string) => {
    if (isHome(path)) spotify.replace(VIEW_PATHS['2d']);
  };
  const stop = spotify.onNavigate(route);
  route(spotify.location());
  return stop;
}
