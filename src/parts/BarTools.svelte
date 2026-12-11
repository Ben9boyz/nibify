<!--
  In Spotify's bottom bar, when it is the player: what the sidebar's header holds, the 2D/3D switch. (Settings is the
  one ⚙ in the top bar.)
-->
<script lang="ts">
  import type { SpotifyAdapter } from '../spotify/adapter';
  import ViewSwitch from './ViewSwitch.svelte';

  let { spotify }: { spotify: SpotifyAdapter } = $props();
</script>

<span class="nib-bar-tools">
  <ViewSwitch {spotify} />
</span>

<style>
  .nib-bar-tools {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-right: 8px;
    font: 14px 'Manrope', sans-serif;
  }
</style>
