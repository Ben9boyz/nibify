<!--
  The top of Spotify's library on the left, iTunes-style (#15): Liked Songs, Albums (the 2D view's
  My albums) and Artists (Spotify's own artists), then a Playlists header (the owner's ask). Spotify's own header follows, with its Create,
  then its search and its sort and view picker (nibify.css), then nibify's own list (LibraryView.svelte).
-->
<script lang="ts">
  import { openTwoDOn } from '../lib/views';
  import type { SpotifyAdapter } from '../spotify/adapter';
  import Icon from './Icon.svelte';

  let { spotify }: { spotify: SpotifyAdapter } = $props();

  const albums = () => openTwoDOn(spotify, 'albums');
  const artists = () => spotify.navigate('/collection/artists');
  /** the page that's open: its row says so */
  let at = $state('');
  $effect(() => {
    at = spotify.location();
    return spotify.onNavigate((path) => (at = path));
  });
</script>

<nav class="nib-library-head" aria-label="Library">
  <button type="button" class="row" title="Liked Songs" aria-current={at.startsWith('/collection/tracks') ? 'page' : undefined} onclick={() => spotify.navigate('/collection/tracks')}><span class="ic liked" aria-hidden="true"><Icon name="hearted" size={16} /></span><span class="label">Liked Songs</span></button>
  <button type="button" class="row" title="Albums" onclick={albums}><span class="ic" aria-hidden="true"><Icon name="cdic" size={16} /></span><span class="label">Albums</span></button>
  <button type="button" class="row" title="Artists" aria-current={at.startsWith('/collection/artists') ? 'page' : undefined} onclick={artists}><span class="ic" aria-hidden="true"><Icon name="person" size={16} /></span><span class="label">Artists</span></button>
</nav>
<h2 class="nib-playlists-head">Playlists</h2>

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
    gap: 12px;
    width: 100%;
    padding: 5px 8px;
    border: 0;
    border-radius: var(--sk-row-r, 10px);
    background: none;
    color: inherit;
    font: 600 14px 'Manrope', sans-serif;
    text-align: left;
    cursor: pointer;
  }
  .row:hover,
  .row[aria-current] {
    background: var(--sk-row, var(--nib-glass));
  }
  .row[aria-current] {
    box-shadow: var(--sk-btn-edge, none);
  }
  .row:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: -2px;
  }
  .row:is(:hover, [aria-current]) .ic {
    background: var(--sk-btn-on, var(--nib-glass2));
    color: var(--sk-btn-ink, var(--nib-ink));
  }
  .ic {
    display: grid;
    place-items: center;
    flex: none;
    width: 32px;
    height: 32px;
    border-radius: var(--sk-btn-r, 9px);
    corner-shape: var(--sk-btn-c, round);
    background: var(--sk-btn, var(--nib-glass2));
    box-shadow: var(--sk-btn-edge, none);
    color: var(--nib-muted);
  }
  .ic.liked {
    color: var(--nib-brass);
  }
  /* the Playlists header: a quiet section title, a hairline running out after it, where the head's own line was */
  .nib-library-head {
    border-bottom-color: transparent;
  }
  .nib-playlists-head {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0;
    padding: 6px 16px 8px;
    color: var(--nib-ink);
    /* (the lettering of the theme, as its other headings) */
    font: var(--sk-weight, 500) 18px/1.2 var(--nib-display, 'Fraunces'), serif;
    letter-spacing: var(--sk-track, 0);
  }
  .nib-playlists-head::after {
    content: '';
    flex: 1;
    height: 1px;
    background: var(--nib-line);
  }
  /* Spotify's library collapsed: icons only (marked by src/library.svelte.ts: asked with :has, every change in the
     library had all of it styled again) */
  :global(.nib-library-shut) .nib-playlists-head {
    display: none;
  }
  :global(.nib-library-shut) .nib-library-head {
    border-bottom-color: var(--nib-line);
  }
  :global(.nib-library-shut) .nib-library-head {
    margin: 8px 4px 0;
  }
  :global(.nib-library-shut) .row {
    justify-content: center;
    padding: 6px 0;
  }
  :global(.nib-library-shut) .label {
    display: none;
  }
</style>
