import { coverHttps, inSizeOf } from './imageUrl';

const hadSmall = new Set<string>();

/** Spotify's own cover in the bottom bar: a small picture nothing else asks for, so it came seconds after the song on a
 *  slow line. In the browser's keeping before that, asked for as Spotify asks; `now`: it's about to play. */
export function barCoverAhead(cover: string | null | undefined, now = false): void {
  const bar = document.querySelector<HTMLImageElement>('[data-testid="cover-art-button"] img, .main-nowPlayingWidget-coverArt img');
  const url = inSizeOf(coverHttps(cover), bar?.src);
  if (!url || url === bar!.src || hadSmall.has(url)) return;
  if (hadSmall.size > 200) hadSmall.clear();
  hadSmall.add(url);
  const img = new Image();
  img.crossOrigin = bar!.crossOrigin;
  if (now) img.fetchPriority = 'high';
  img.src = url;
}
