// The record on the deck (and in the bottom bar) as the song changes: the one before stays on till the next one's cover can
// be drawn and its colours are known, then sleeve and record change together, with the room. Changed at once, the new record
// dropped on blank, its sleeve came a moment later, and the room after that. The covers of the next songs are read
// ahead (ahead.ts), so it's mostly no wait at all. Call it while a part is being set up (it keeps an effect).
import { untrack } from 'svelte';
import { coverColours } from './coverColours';
import { coverHttps, pictureOf } from './imageUrl';
import type { Track } from '../spotify/adapter';

/** a cover that takes longer than this comes when it comes */
export const HELD_MS = 900;
/** Spotify says "nothing playing" for a moment between two songs */
const GAP_MS = 700;

async function drawable(url: string): Promise<void> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = url;
  await img.decode();
}

/** `now` as it is, but for another record: that one from when it's ready. */
export function heldRecord<T extends { track: Track | null }>(now: () => T, image: (t: T) => string | null | undefined = (t) => t.track?.coverUrl): { readonly on: T } {
  const pictures = (t: T) => {
    const url = image(t);
    return url ? pictureOf(url) : (t.track?.album.uri ?? null);
  };
  let on = $state.raw(untrack(now));
  const next = $derived(now());
  const same = $derived(pictures(next) === pictures(on));
  $effect(() => {
    const to = next;
    if (same || typeof Image.prototype.decode !== 'function' || document.hidden) {
      on = to;
      return;
    }
    let current = true;
    const change = () => {
      if (current) on = untrack(now);
    };
    const url = image(to);
    if (url) void Promise.all([drawable(coverHttps(url) ?? url), coverColours(url)]).then(change, () => coverColours(url).then(change, change));
    const latest = setTimeout(change, url ? HELD_MS : to.track ? 0 : GAP_MS);
    return () => {
      current = false;
      clearTimeout(latest);
    };
  });
  return {
    get on() {
      // (the same record: its next song at once)
      return same ? next : on;
    },
  };
}
