<!--
  In Spotify's bottom bar (Tune the room → Player → Spotify's bottom bar): the album art as the sidebar has it, in
  its sleeve with the record peeking out to the right, turning while it plays. Spotify's own art stays underneath,
  see-through, still its button: a press opens nibify's full screen, with Shift what Spotify has it do (the Now Playing
  panel).
-->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import { openFullScreen } from '../lib/fullscreen';
  import { createPlayer } from '../lib/player.svelte';
  import { coverHttps, midCover } from '../lib/imageUrl';
  import { heldRecord } from '../lib/heldRecord.svelte';
  import { settings } from '../lib/settings.svelte';
  import type { SpotifyAdapter, Track } from '../spotify/adapter';
  import Sleeve from './Sleeve.svelte';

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
</script>

<svelte:window onclickcapture={press} />

<span class="nib-bar-record" aria-hidden="true">
  <Sleeve {image} title={track?.album.name ?? ''} record out={0.45} spinning={!!track && !player.now.paused} press={settings.press} labelStyle={settings.labelStyle} label="{track?.artists[0]?.name ?? ''} ★ {track?.album.name ?? ''} ★" />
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
