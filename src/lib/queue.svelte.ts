// The queue, kept live for the sidebar: read again on Spotify's queue and song events, after each change made
// here, and on a light tick (in case an event never comes). Every change goes by the entry's uid, never its place,
// so a list that moved on since it was drawn can't make it act on the wrong song.
import type { Queue, SpotifyAdapter } from '../spotify/adapter';
import { timed } from './lag';

export interface LiveQueue {
  readonly now: Queue;
  refresh(): void;
  stop(): void;
}

export function createQueue(spotify: SpotifyAdapter, tickMs = 1000): LiveQueue {
  let now = $state.raw(spotify.queue());
  const refresh = () => {
    now = spotify.queue();
  };
  const off = spotify.onQueueChange((q) => (now = q));
  const timer = setInterval(timed('queue: reading', refresh), tickMs);
  return {
    get now() {
      return now;
    },
    refresh,
    stop() {
      off();
      clearInterval(timer);
    },
  };
}
