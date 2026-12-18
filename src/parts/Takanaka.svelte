<!--
  TAKANAKA, in Spotify's top bar beside the 2D/3D switch: opens a player over Spotify's main view (the top bar
  stays, this button with it), the Takanaka video on
  a loop, and pauses Spotify while it plays. Through Invidious, a YouTube front end with no ads (uBlock can't run
  inside Spotify); its servers are run by volunteers, so "Not loading? YouTube" falls back to YouTube's own no-cookie
  player. ✕ or Esc closes it (and stops the video).
-->
<script lang="ts" module>
  export const TAKANAKA_VIDEO = 'qqgmrDE4p40';
  export const INVIDIOUS = 'https://inv.nadeko.net';
  /** Invidious's embed: no ads, autoplay, on a loop */
  export function takanakaEmbed(): string {
    const q = new URLSearchParams({ autoplay: '1', loop: '1' });
    return `${INVIDIOUS}/embed/${TAKANAKA_VIDEO}?${q}`;
  }
  /** YouTube's no-cookie embed, the fallback (YouTube loops one video only when it is also its own playlist) */
  export function youtubeEmbed(origin: string): string {
    const q = new URLSearchParams({ loop: '1', playlist: TAKANAKA_VIDEO, autoplay: '1', rel: '0', modestbranding: '1', playsinline: '1', origin });
    return `https://www.youtube-nocookie.com/embed/${TAKANAKA_VIDEO}?${q}`;
  }
</script>

<script lang="ts">
  import type { SpotifyAdapter } from '../spotify/adapter';

  let { spotify }: { spotify: SpotifyAdapter } = $props();

  let open = $state(false);
  let youtube = $state(false);
  const start = () => {
    open = true;
    youtube = false;
    if (!spotify.nowPlaying().paused) spotify.togglePlay();
  };
  /** the player goes into Spotify's main view, filling it; without one, over the whole window */
  function inMainView(node: HTMLElement) {
    const main = document.querySelector('.Root__main-view');
    if (main) {
      main.appendChild(node);
      node.classList.add('in-main');
    }
    return { destroy: () => node.remove() };
  }
  const onkeydown = (e: KeyboardEvent) => {
    if (open && e.key === 'Escape') open = false;
  };
</script>

<svelte:window {onkeydown} />

<button type="button" class="taka" aria-pressed={open} onclick={() => (open ? (open = false) : start())} title="Play Takanaka, on a loop, without ads">TAKANAKA</button>
{#if open}
  <!-- (the wrapper stays here while the player moves into the main view, so Svelte has its own node to remove) -->
  <span class="anchor"><div class="player" role="dialog" aria-label="Takanaka" use:inMainView>
    <button type="button" class="close" aria-label="Close Takanaka" onclick={() => (open = false)}>✕</button>
    <button type="button" class="fallback" onclick={() => (youtube = !youtube)}>{youtube ? 'Back to Invidious (no ads)' : 'Not loading? YouTube'}</button>
    <iframe
      title="Takanaka"
      src={youtube ? youtubeEmbed(location.origin) : takanakaEmbed()}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      referrerpolicy="strict-origin-when-cross-origin"
      allowfullscreen
    ></iframe>
  </div></span>
{/if}

<style>
  .taka {
    height: 32px;
    padding: 0 12px;
    border: 0;
    border-radius: 999px;
    background: var(--nib-glass);
    box-shadow: inset 0 0 0 1px var(--nib-line);
    color: var(--nib-ink);
    font: 800 12px/1 'Manrope', sans-serif;
    letter-spacing: 0.08em;
    cursor: pointer;
  }
  .taka:hover {
    background: var(--nib-glass2);
  }
  .taka[aria-pressed='true'] {
    background: var(--nib-brass);
    color: var(--nib-on-brass);
  }
  .anchor {
    display: contents;
  }
  /* the whole main view, over the page and its header, until ✕ or Esc (the whole window if there's no main view) */
  .player {
    position: fixed;
    inset: 0;
    z-index: 10000;
    background: var(--nib-shade);
  }
  .player:global(.in-main) {
    position: absolute;
    z-index: 100;
    border-radius: inherit;
    overflow: hidden;
  }
  iframe {
    width: 100%;
    height: 100%;
    border: 0;
  }
  .fallback {
    position: absolute;
    top: 16px;
    right: 68px;
    z-index: 1;
    height: 40px;
    padding: 0 14px;
    border: 0;
    border-radius: 999px;
    background: var(--nib-glass2);
    color: var(--nib-ink);
    font: 600 13px/1 'Manrope', sans-serif;
    cursor: pointer;
  }
  .close {
    position: absolute;
    top: 16px;
    right: 16px;
    z-index: 1;
    width: 40px;
    height: 40px;
    font-size: 18px;
    border: 0;
    border-radius: 50%;
    background: var(--nib-glass2);
    color: var(--nib-ink);
    cursor: pointer;
  }
</style>
