<!--
  Turn off video, in Spotify's Now Playing panel over the song's name: there while a music video is on and Spotify shows no
  way back of its own (lib/film.ts).
-->
<script lang="ts">
  import { every } from '../lib/beat';
  import { filmOn, songSwitch, turnFilmOff } from '../lib/film';
  import type { Player } from '../lib/player.svelte';
  import type { SpotifyAdapter } from '../spotify/adapter';
  import Icon from './Icon.svelte';

  let { spotify, player }: { spotify: SpotifyAdapter; player: Player } = $props();
  let there = $state(false);
  let busy = $state(false);
  $effect(() =>
    every(() => {
      there = !document.hidden && !!filmOn(player.now.track?.isVideo) && !songSwitch()?.getClientRects().length;
    }, 700),
  );
  const off = () => {
    busy = true;
    void turnFilmOff(spotify).then(() => ((busy = false), player.refresh()));
  };
</script>

{#if there}<button type="button" onclick={off} disabled={busy} title="Only the song, no video"><Icon name="vol" size={16} />Turn off video</button>{/if}

<style>
  button {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    height: 32px;
    padding: 0 16px;
    border: 0;
    border-radius: 16px;
    font: 700 13px 'Manrope', system-ui, sans-serif;
    cursor: pointer;
  }
</style>
