// Spotify URIs and the in-app pages they open.

const PAGES = new Set(['artist', 'album', 'playlist', 'show', 'episode', 'track', 'user']);

/** `spotify:artist:ID` → `/artist/ID`; null for anything else. */
export function pageOf(uri: string): string | null {
  const [scheme, kind, id, ...rest] = uri.split(':');
  if (scheme !== 'spotify' || !kind || !id || rest.length || !PAGES.has(kind)) return null;
  return `/${kind}/${id}`;
}
