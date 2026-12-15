<!--
  The top of Spotify's library on the left, iTunes-style (#15): Liked Songs (with its own switch), Albums (the 2D view's
  My albums) and Artists (Spotify's own artists). Spotify's own header follows, read as Playlists, with its Create,
  then its search, its sort and view picker and its list (nibify.css), as the owner asked.
-->
<script lang="ts">
  import { settings } from '../lib/settings.svelte';
  import { openTwoDOn } from '../lib/views';
  import type { SpotifyAdapter } from '../spotify/adapter';
  import Icon from './Icon.svelte';

  let { spotify }: { spotify: SpotifyAdapter } = $props();
</script>

<nav class="nib-library-head" aria-label="Library">
  {#if settings.likedSongs}
    <button type="button" class="row" onclick={() => spotify.navigate('/collection/tracks')}><span class="ic liked" aria-hidden="true"><Icon name="hearted" size={16} /></span>Liked Songs</button>
  {/if}
  <button type="button" class="row" onclick={() => openTwoDOn(spotify, 'albums')}><span class="ic" aria-hidden="true"><Icon name="cdic" size={16} /></span>Albums</button>
  <button type="button" class="row" onclick={() => spotify.navigate('/collection/artists')}><span class="ic" aria-hidden="true"><Icon name="person" size={16} /></span>Artists</button>
</nav>

<style>
  .nib-library-head {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin: 8px 8px 0;
    padding-bottom: 8px;
    border-bottom: 1px solid var(--nib-line);
    color: var(--nib-ink);
  }
  .row {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 6px 8px;
    border: 0;
    border-radius: 8px;
    background: none;
    color: inherit;
    font: 600 14px 'Manrope', sans-serif;
    text-align: left;
    cursor: pointer;
  }
  .row:hover {
    background: var(--nib-glass);
  }
  .ic {
    display: grid;
    place-items: center;
    flex: none;
    width: 28px;
    height: 28px;
    border-radius: 6px;
    background: var(--nib-glass2);
    color: var(--nib-muted);
  }
  .ic.liked {
    color: var(--nib-brass);
  }
</style>
