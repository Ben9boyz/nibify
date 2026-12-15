<!--
  The top of Spotify's library on the left, iTunes-style (#15): Liked Songs (with its own switch), Albums (the 2D view's
  My albums) and Artists (Spotify's own artists). Spotify's own header follows, read as Playlists, with its Create,
  then its search and its sort and view picker (nibify.css), then nibify's own list (LibraryView.svelte).
-->
<script lang="ts">
  import { settings } from '../lib/settings.svelte';
  import { openTwoDOn } from '../lib/views';
  import type { SpotifyAdapter } from '../spotify/adapter';
  import Icon from './Icon.svelte';

  let { spotify }: { spotify: SpotifyAdapter } = $props();

  /** Albums opens the 2D view, which shows them, so the library steps aside: Spotify's own (hidden) Collapse button is
   *  pressed (the owner's ask); its Open Your Library brings it back */
  const albums = () => {
    openTwoDOn(spotify, 'albums');
    document.querySelector<HTMLButtonElement>(".main-yourLibraryX-header button[aria-label='Collapse Your Library']")?.click();
  };
</script>

<nav class="nib-library-head" aria-label="Library">
  {#if settings.likedSongs}
    <button type="button" class="row" title="Liked Songs" onclick={() => spotify.navigate('/collection/tracks')}><span class="ic liked" aria-hidden="true"><Icon name="hearted" size={16} /></span><span class="label">Liked Songs</span></button>
  {/if}
  <button type="button" class="row" title="Albums" onclick={albums}><span class="ic" aria-hidden="true"><Icon name="cdic" size={16} /></span><span class="label">Albums</span></button>
  <button type="button" class="row" title="Artists" onclick={() => spotify.navigate('/collection/artists')}><span class="ic" aria-hidden="true"><Icon name="person" size={16} /></span><span class="label">Artists</span></button>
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
  /* Spotify's library collapsed: icons only */
  :global(.Root__nav-bar:has(.main-yourLibraryX-headerIsCollapsed)) .nib-library-head {
    margin: 8px 4px 0;
  }
  :global(.Root__nav-bar:has(.main-yourLibraryX-headerIsCollapsed)) .row {
    justify-content: center;
    padding: 6px 0;
  }
  :global(.Root__nav-bar:has(.main-yourLibraryX-headerIsCollapsed)) .label {
    display: none;
  }
</style>
