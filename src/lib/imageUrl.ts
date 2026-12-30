// Spotify gives pictures as spotify: addresses (its own cover, `spotify:image:<id>`; a playlist's four covers,
// `spotify:mosaic:<id>:<id>:<id>:<id>`); an image, a canvas or CSS needs the https form. Anything else stays as it is.

export function coverHttps(uri: string | null | undefined): string | null {
  if (!uri) return null;
  const image = /^spotify:image:([0-9a-f]+)$/i.exec(uri)?.[1];
  if (image) return `https://i.scdn.co/image/${image}`;
  const mosaic = /^spotify:mosaic:([0-9a-f:]+)$/i.exec(uri)?.[1];
  if (mosaic) return `https://mosaic.scdn.co/640/${mosaic.split(':').join('')}`;
  return uri;
}

/** Spotify's own smaller copies of a picture, for `srcset`, so a small cover never loads (and unpacks) the 640px one:
 *  an album's, an artist's and a mosaic's sizes are in their address. null for one whose sizes aren't known. The 2D
 *  view's covers have the same (vendor accueil's `nibSizes`: keep the two alike). */
export function coverSizes(url: string | null | undefined): string | null {
  const album = /^(https:\/\/i\.scdn\.co\/image\/ab67616d0000)(?:b273|1e02|4851)([0-9a-f]+)$/i.exec(url ?? '');
  if (album) return `${album[1]}4851${album[2]} 64w, ${album[1]}1e02${album[2]} 300w, ${album[1]}b273${album[2]} 640w`;
  const artist = /^(https:\/\/i\.scdn\.co\/image\/ab6761610000)(?:e5eb|5174|f178)([0-9a-f]+)$/i.exec(url ?? '');
  if (artist) return `${artist[1]}f178${artist[2]} 160w, ${artist[1]}5174${artist[2]} 320w, ${artist[1]}e5eb${artist[2]} 640w`;
  const mosaic = /^https:\/\/mosaic\.scdn\.co\/(?:60|300|640)\/([0-9a-f]+)$/i.exec(url ?? '');
  if (mosaic) return [60, 300, 640].map((w) => `https://mosaic.scdn.co/${w}/${mosaic[1]} ${w}w`).join(', ');
  return null;
}

/** The smallest of Spotify's copies of an album's cover, 64 pixels: for a small one that goes by quickly. Null: its sizes
 *  aren't known. */
export function tinyCover(url: string | null | undefined): string | null {
  const album = /^(https:\/\/i\.scdn\.co\/image\/ab67616d0000)(?:b273|1e02|4851)([0-9a-f]+)$/i.exec(url ?? '');
  return album ? `${album[1]}4851${album[2]}` : null;
}

/** An album's cover as it was handed in, some 2000 pixels wide: more than Spotify itself shows. Null: not known. */
export function hugeCover(url: string | null | undefined): string | null {
  const album = /^(https:\/\/i\.scdn\.co\/image\/ab67616d0000)(?:b273|1e02|4851)([0-9a-f]+)$/i.exec(url ?? '');
  return album ? `${album[1]}82c1${album[2]}` : null;
}

/** The copy some 300 pixels wide: what the covers in the view mostly have loaded already, and plenty to read colours
 *  from. Null: its sizes aren't known. */
export function midCover(url: string | null | undefined): string | null {
  return coverSizes(url)?.split(', ')[1]?.split(' ')[0] ?? null;
}

/** The copy some 640 pixels wide. Null: its sizes aren't known. */
export function biggerCover(url: string | null | undefined): string | null {
  return coverSizes(url)?.split(', ')[2]?.split(' ')[0] ?? null;
}

/** The same cover in the size another one is shown in. Null: either's sizes aren't known. */
export function inSizeOf(url: string | null | undefined, shown: string | null | undefined): string | null {
  const album = /^(https:\/\/i\.scdn\.co\/image\/ab67616d0000)([0-9a-f]{4})([0-9a-f]+)$/i;
  const [one, other] = [album.exec(url ?? ''), album.exec(shown ?? '')];
  return one && other ? one[1]! + other[2]! + one[3]! : null;
}

/** What a picture is, whichever of Spotify's sizes of it is asked for; any other address is its own. */
export function pictureOf(address: string): string {
  // (the 2D view's covers of your own playlists have Spotify's own form of it)
  const url = coverHttps(address) ?? address;
  const cover = /^https:\/\/i\.scdn\.co\/image\/(ab67616d0000|ab6761610000)[0-9a-f]{4}([0-9a-f]+)$/i.exec(url);
  if (cover) return cover[1]! + cover[2]!;
  // (a playlist's own picture, or one Spotify made for it: from whichever of its hosts)
  const list = /^https:\/\/[^/]+\/image\/(ab67706[cf]0000)[0-9a-f]{4}([0-9a-f]+)$/i.exec(url);
  if (list) return list[1]! + list[2]!;
  return /^https:\/\/mosaic\.scdn\.co\/(?:60|300|640)\/([0-9a-f]+)$/i.exec(url)?.[1] ?? url;
}
