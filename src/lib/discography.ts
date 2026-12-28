// An artist's full discography, the page compact's right-click ("Full discography") opens in the 2D view: where the
// artists named in nibify's own drop-down and sleeve lead. (On Spotify's own pages they lead to Spotify's artist page.)
import type { SpotifyAdapter } from '../spotify/adapter';

/** said (on window, with the artist's id) when an artist's name is pointed at: compact reads the discography ahead */
export const DISCO_WARM = 'nibify:disco-warm';

const idOf = (uri: string): string | null => uri.match(/^spotify:artist:([A-Za-z0-9]+)$/)?.[1] ?? null;

/** `spotify:artist:ID` → its discography in the 2D view; null for anything else. */
export function discographyOf(uri: string): string | null {
  const id = idOf(uri);
  return id && `/accueil/discographie/${id}`;
}

/** Has the discography read ahead, so it's there when the name is pressed. Nothing for anything but an artist. */
export function warmDiscography(uri: string): void {
  const id = idOf(uri);
  if (id) dispatchEvent(new CustomEvent(DISCO_WARM, { detail: { id } }));
}

/** Opens it. False when `uri` isn't an artist. */
export function openDiscography(spotify: SpotifyAdapter, uri: string): boolean {
  const page = discographyOf(uri);
  if (page) spotify.navigate(page);
  return !!page;
}
