<!--
  On Spotify's own album and playlist pages (lib/sleeve.ts): the cover as nibify draws one everywhere else, a
  sleeve with its record peeking out, turning while this album or playlist plays. It lies over Spotify's own
  picture, the same size, so a cover flying in (lib/fly.ts) lands right on it.
-->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import { createPlayer } from '../lib/player.svelte';
  import type { SpotifyAdapter } from '../spotify/adapter';
  import Sleeve from './Sleeve.svelte';

  let { spotify, uri, image, title }: { spotify: SpotifyAdapter; uri: string; image: string | null; title: string } = $props();

  // svelte-ignore state_referenced_locally (fixed for the page's life)
  const player = createPlayer(spotify, 700);
  onDestroy(() => player.stop());
  const playing = $derived(player.now.contextUri === uri || player.now.track?.album.uri === uri);
  const artist = $derived(player.now.track?.artists[0]?.name ?? '');
</script>

<span class="page-sleeve" class:playing>
  <Sleeve {image} {title} record spinning={playing && !player.now.paused} label={playing ? `${artist} ★ ${title} ★` : `${title} ★`} />
</span>

<style>
  .page-sleeve {
    display: block;
    width: 100%;
    --out: 0.2;
    transition: --out 0.5s;
  }
  .page-sleeve.playing {
    --out: 0.32;
  }
  .page-sleeve:hover {
    --out: 0.42;
  }
</style>
