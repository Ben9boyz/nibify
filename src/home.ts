// Nibify owns Spotify's Home. Both upstream views used to redirect Home to themselves and raced;
// their redirects are removed (see vendor/*/NIBIFY-CHANGES.md) and Home goes to the chosen view.
import type { SpotifyAdapter, Unsubscribe } from './spotify/adapter';

export type View = '2d' | '3d';

export const VIEW_PATHS: Record<View, string> = { '2d': '/accueil', '3d': '/cd-shelf' };

const isHome = (path: string) => path === '/' || path === '/home';

const viewAt = (path: string): View | undefined => (Object.keys(VIEW_PATHS) as View[]).find((v) => path === VIEW_PATHS[v]);

/** Sends Home, now and from now on, to the view `view()` names at that moment. `used` hears which view was opened
 *  each time one is, however it was reached (the switch, the shelf's own buttons, back and forward): the view last
 *  used (#5). */
export function ownHome(spotify: SpotifyAdapter, view: () => View, used?: (view: View) => void): Unsubscribe {
  const route = (path: string) => {
    if (isHome(path)) return spotify.replace(VIEW_PATHS[view()]);
    const v = viewAt(path);
    if (v) used?.(v);
  };
  const stop = spotify.onNavigate(route);
  route(spotify.location());
  return stop;
}
