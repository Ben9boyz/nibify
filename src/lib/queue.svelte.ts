// The queue, kept live for the sidebar: read again on Spotify's queue and song events, after each change made
// here, and on a light tick (in case an event never comes). Every change goes by the entry's uid, never its place,
// so a list that moved on since it was drawn can't make it act on the wrong song.
import { every } from './beat';
import type { Queue, SpotifyAdapter } from '../spotify/adapter';
import { timed } from './lag';

export interface LiveQueue {
  readonly now: Queue;
  refresh(): void;
  stop(): void;
}

export function createQueue(spotify: SpotifyAdapter, tickMs = 1000): LiveQueue {
  const first = spotify.queue();
  let now = $state.raw(first);
  // (the one in hand while it's the same songs in the same order: read every second, drawn only when it changed)
  const songs = (q: Queue) => [q.queued, q.nextFrom].map((l) => l.map((e) => `${e.uid} ${e.track.uri} ${e.track.name}`).join('\n')).join('\n\n');
  let was = songs(first);
  const keep = (q: Queue) => {
    const is = songs(q);
    if (is === was) return;
    was = is;
    now = q;
  };
  const refresh = () => {
    keep(spotify.queue());
  };
  const off = spotify.onQueueChange(keep);
  const timer = every(timed('queue: reading', () => document.hidden || refresh()), tickMs);
  return {
    get now() {
      return now;
    },
    refresh,
    stop() {
      off();
      timer();
    },
  };
}
