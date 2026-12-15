// What a drag carries, read for nibify's library: songs (and episodes) and albums. Spotify's pages put the songs' addresses
// in text/x-spotify-tracks (several when several are chosen) and open.spotify.com links in text/uri-list, as compact's
// home page reads them; nibify's queue puts its song's address in text/plain.

/** the kinds of drag data that may carry songs, most telling first */
export const DRAG_TYPES = ['text/x-spotify-tracks', 'text/uri-list', 'text/plain'];

/** During the drag only the kinds are known, not what's in them. */
export const canTake = (types: readonly string[]) => DRAG_TYPES.some((t) => types.includes(t));

const toUri = (s: string) => {
  const link = s.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|episode|album)\/([A-Za-z0-9]+)/);
  return link ? `spotify:${link[1]}:${link[2]}` : s.trim();
};

/** The songs and albums a drop carries, each once, in order. */
export function dropped(dt: { getData(type: string): string }): { songs: string[]; albums: string[] } {
  const raw = DRAG_TYPES.map((t) => dt.getData(t)).find((d) => d && d.trim()) ?? '';
  const uris = [...new Set(raw.split(/[\s,]+/).map(toUri))];
  return { songs: uris.filter((u) => /^spotify:(track|episode):[A-Za-z0-9]+$/.test(u)), albums: uris.filter((u) => /^spotify:album:[A-Za-z0-9]+$/.test(u)) };
}
