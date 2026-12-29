<!--
  In Spotify's bottom bar, first of nibify's own (BarTools): Spotify's DJ, always there. Spotify shows its own DJ button only
  while the DJ is on, green, at the front of the row: that one, which has the DJ change what it plays, then stands in this
  one's place, made as the rest are (nibify.css). Pressed, this one starts the DJ.
-->
<script lang="ts">
  import { every } from '../lib/beat';
  import type { SpotifyAdapter } from '../spotify/adapter';

  let { spotify }: { spotify: SpotifyAdapter } = $props();

  /** the DJ's own list, until Spotify is seen playing from another */
  const DJ = 'spotify:playlist:37i9dQZF1EYkqdzj48dyYq';
  const KEY = 'nibify:dj';
  /** Spotify's: the only button here whose picture lies in a box straight inside it */
  const THEIRS = '.main-nowPlayingBar-extraControls > span > button > div > svg';
  let theirs = $state(false);
  let starting = $state(false);
  const look = () => {
    theirs = !!document.querySelector(THEIRS);
    if (!theirs) return;
    starting = false;
    const { contextUri } = spotify.nowPlaying();
    if (contextUri?.startsWith('spotify:playlist:37i9dQZF1') && spotify.stored(KEY) !== contextUri) spotify.store(KEY, contextUri);
  };
  $effect(() => {
    look();
    return every(look, 1000);
  });
  function start(): void {
    starting = true;
    setTimeout(() => (starting = false), 5000);
    spotify.playAlbum(spotify.stored(KEY) || DJ).catch(() => (starting = false));
  }
</script>

{#if !theirs}
  <button type="button" class="nib-bar-dj" class:starting aria-label="Start the DJ" title="DJ" onclick={start}>
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5.6 5.600a9 9 0 1 0 12.800 0" /><path d="M9 10v4M12 3v14M15 9v6" /></svg>
  </button>
{/if}

<style>
  button {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--nib-muted);
    cursor: pointer;
  }
  .starting svg {
    animation: beat 0.9s ease-in-out infinite alternate;
  }
  @keyframes beat {
    to {
      opacity: 0.35;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .starting svg {
      animation: none;
    }
  }
</style>
