<!--
  In Spotify's bottom bar: the album art. It's Spotify's own, unless "Record in the bottom bar" is on (Settings → Player). Then: while the record turns in the Now Playing panel, just the album, flat in the bar, as
  an open album's cover is; while it doesn't (a Canvas plays there, or the panel is shut), the album stands up out of the
  bar with its record turning beside it (the owner's ask). Spotify's own art stays underneath,
  see-through, still its button: a press opens nibify's full screen, with Shift what Spotify has it do (the Now Playing
  panel).
-->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import { openFullScreen } from '../lib/fullscreen';
  import { createPlayer } from '../lib/player.svelte';
  import { coverHttps, midCover } from '../lib/imageUrl';
  import { heldRecord } from '../lib/heldRecord.svelte';
  import { turntable } from '../lib/turntableSeen.svelte';
  import { settings } from '../lib/settings.svelte';
  import type { SpotifyAdapter, Track } from '../spotify/adapter';
  import Sleeve from './Sleeve.svelte';

  /** the room the record takes beside the art (nibify.css) */
  const ROOM = 44;

  let { spotify }: { spotify: SpotifyAdapter } = $props();

  // svelte-ignore state_referenced_locally (fixed for the record's life)
  const player = createPlayer(spotify, 700);
  onDestroy(() => player.stop());

  // (caught on its way down: Spotify's own button never hears of it. From the keyboard it's a click too)
  const press = (e: MouseEvent) => {
    if (e.shiftKey || !(e.target as Element).closest?.('.Root__now-playing-bar, footer[data-testid="now-playing-bar"]')) return;
    if (!(e.target as Element).closest('[data-testid="cover-art-button"], .main-nowPlayingWidget-coverArt')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    openFullScreen();
  };

  // (56 pixels wide: the 300-pixel copy, which its colours are read from too, is there much sooner than the whole cover)
  const small = (t: Track | null) => midCover(coverHttps(t?.coverUrl)) ?? t?.coverUrl;
  const held = heldRecord(() => player.now, (now) => small(now.track));
  const track = $derived(held.on.track);
  const image = $derived(small(track));

  /** no turntable this long: a song's change or the start is over by then, and it isn't out and in again */
  const SURE_MS = 400;
  /** the record's way back in (Sleeve's own) */
  const IN_MS = 500;
  const wanted = $derived(settings.barRecord && (!turntable.there || turntable.canvas));
  let up = $state(false);
  /** it's drawn: while it's out, and on its way in */
  let record = $state(false);
  $effect(() => {
    if (wanted === untrack(() => up)) return;
    const t = setTimeout(() => stand(wanted), wanted ? SURE_MS : 0);
    return () => clearTimeout(t);
  });
  $effect(() => {
    if (up) return void (record = true);
    const t = setTimeout(() => (record = false), IN_MS);
    return () => clearTimeout(t);
  });
  /** Up out of the bar or flat in it (nibify.css: body.nib-bar-up): the song's name makes room, gliding there. */
  let el = $state<HTMLElement>();
  function stand(to: boolean): void {
    up = to;
    const still = document.hidden || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    document.body.classList.toggle('nib-bar-up', to);
    if (still) return;
    // (what stands beside the art: the song's name, the ♥)
    let beside = el?.closest('[data-testid="cover-art-container"], .main-nowPlayingWidget-coverArt')?.nextElementSibling;
    for (; beside; beside = beside.nextElementSibling) beside.animate?.({ translate: [`${to ? -ROOM : ROOM}px 0`, '0 0'] }, { duration: IN_MS, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
  }
  $effect(() => void document.body.classList.toggle('nib-bar-disc', settings.barRecord));
  onDestroy(() => document.body.classList.remove('nib-bar-up', 'nib-bar-disc'));
</script>

<svelte:window onclickcapture={press} />

<span class="nib-bar-record" aria-hidden="true" bind:this={el}>
  {#if settings.barRecord}<Sleeve {image} title={track?.album.name ?? ''} {record} out={up ? 0.45 : 0} spinning={up && !!track && !player.now.paused} press={settings.press} labelStyle={settings.labelStyle} label="{track?.artists[0]?.name ?? ''} ★ {track?.album.name ?? ''} ★" />{/if}
</span>

<style>
  .nib-bar-record {
    position: absolute;
    inset: 0;
    z-index: 1;
    display: block;
    pointer-events: none;
  }
</style>
