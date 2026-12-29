<!--
  The Nibify player (the owner's ask): the words in Spotify's Lyrics preview, drawn as the full-screen player draws
  them (parts/Words.svelte), lit line by line as they're sung, in place of Spotify's own lines (hidden, nibify.css).
-->
<script lang="ts">
  import type { Player } from '../lib/player.svelte';
  import type { SpotifyAdapter } from '../spotify/adapter';
  import Words from './Words.svelte';

  let { spotify, player, onanswer }: { spotify: SpotifyAdapter; player: Player; onanswer?: (uri: string, has: boolean) => void } = $props();

  const seek = (ms: number) => {
    spotify.seek(ms);
    player.refresh();
  };
</script>

<section class="nib-np-words" aria-label="Lyrics">
  <Words {spotify} track={player.now.track} positionMs={player.now.positionMs} onseek={seek} {onanswer} small />
</section>

<style>
  .nib-np-words {
    position: relative;
    display: flex;
    flex-direction: column;
    color: var(--nib-ink);
    font-family: 'Manrope', system-ui, sans-serif;
  }
</style>
