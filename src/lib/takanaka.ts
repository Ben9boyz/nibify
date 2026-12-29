// TAKANAKA's video, without ads: through Invidious, a YouTube front end, server by server (they're run by volunteers,
// and some stop at a bot check), and YouTube's own no-cookie player when none of them serves it.

export const TAKANAKA_VIDEO = 'qqgmrDE4p40';
/** YouTube's own player, the last resort (it may show ads) */
export const YOUTUBE = 'youtube';
export const YOUTUBE_ORIGIN = 'https://www.youtube-nocookie.com';
/** Invidious servers to try, in order */
export const INVIDIOUS = [
  'https://yewtu.be',
  'https://invidious.nerdvpn.de',
  'https://invidious.f5.si',
  'https://inv.perditum.com',
  'https://invidious.privacyredirect.com',
  'https://inv.nadeko.net',
];
export const SERVERS = [...INVIDIOUS, YOUTUBE];
export const SERVER_KEY = 'nibify:takanaka-server';

/** the embed on a server, autoplaying, on a loop (YouTube loops one video only when it is also its own playlist), `volume`
 *  0 to 100. YouTube's is told its volume as it plays (`tellYouTube`); an Invidious server's only takes one as it opens,
 *  so another volume opens it again, `from` that many seconds in */
export function takanakaEmbed(server: string, origin: string, volume = 100, from = 0): string {
  if (server === YOUTUBE) {
    const q = new URLSearchParams({ loop: '1', playlist: TAKANAKA_VIDEO, autoplay: '1', rel: '0', modestbranding: '1', playsinline: '1', enablejsapi: '1', origin });
    return `${YOUTUBE_ORIGIN}/embed/${TAKANAKA_VIDEO}?${q}`;
  }
  return `${server}/embed/${TAKANAKA_VIDEO}?${new URLSearchParams({ autoplay: '1', loop: '1', volume: String(volume), ...(from > 0 ? { start: String(Math.floor(from)) } : {}) })}`;
}

/** YouTube's player in `frame`, told how loud to be (its iframe API, spoken plainly: https://developers.google.com/youtube/iframe_api_reference) */
export function tellYouTube(frame: HTMLIFrameElement, volume: number): void {
  const say = (m: object) => frame.contentWindow?.postMessage(JSON.stringify({ id: 1, channel: 'widget', ...m }), YOUTUBE_ORIGIN);
  // (it listens once it has heard this)
  say({ event: 'listening' });
  say({ event: 'command', func: 'setVolume', args: [volume] });
  say({ event: 'command', func: volume ? 'unMute' : 'mute', args: [] });
}

export const serverName = (server: string) => (server === YOUTUBE ? 'YouTube (may show ads)' : new URL(server).host);

/** Does this Invidious server serve the video? Its API answers with the video's details; a bot check, an error or
 *  no answer in time means no. */
export async function serves(server: string, fetcher: typeof fetch = fetch, timeoutMs = 4000): Promise<boolean> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), timeoutMs);
  try {
    const res = await fetcher(`${server}/api/v1/videos/${TAKANAKA_VIDEO}?fields=videoId`, { signal: stop.signal });
    if (!res.ok) return false;
    const body = (await res.json()) as { videoId?: string };
    return body.videoId === TAKANAKA_VIDEO;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** The first server that serves the video, from `from` on (the one remembered) and round to the start; YouTube when
 *  no Invidious server does. All are asked at once; the first in order that answers yes wins. */
export async function findServer(from: string | null, fetcher: typeof fetch = fetch, timeoutMs = 4000): Promise<string> {
  const start = Math.max(0, INVIDIOUS.indexOf(from ?? ''));
  const order = [...INVIDIOUS.slice(start), ...INVIDIOUS.slice(0, start)];
  const answers = order.map((s) => serves(s, fetcher, timeoutMs));
  for (const [i, answer] of answers.entries()) if (await answer) return order[i]!;
  return YOUTUBE;
}
