<!--
  In Spotify's bottom bar (Tune the room → Player → Spotify's bottom bar): nibify's record, turning while it plays,
  in place of the bar's album art. The art stays underneath, still Spotify's button.
-->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import { createPlayer } from '../lib/player.svelte';
  import type { SpotifyAdapter } from '../spotify/adapter';
  import Vinyl from './Vinyl.svelte';

  let { spotify }: { spotify: SpotifyAdapter } = $props();

  // svelte-ignore state_referenced_locally (fixed for the record's life)
  const player = createPlayer(spotify, 700);
  onDestroy(() => player.stop());

  const track = $derived(player.now.track);
</script>

<span class="nib-bar-record" aria-hidden="true">
  <Vinyl image={track?.coverUrl ?? null} title={track?.album.name ?? ''} blank={!track} spinning={!!track && !player.now.paused} label="{track?.artists[0]?.name ?? ''} ★ {track?.album.name ?? ''} ★" />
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
