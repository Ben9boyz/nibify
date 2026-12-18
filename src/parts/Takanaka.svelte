<!--
  TAKANAKA, in Spotify's top bar beside the 2D/3D switch: opens a floating YouTube player (the Takanaka video, looping) and
  pauses Spotify while it plays. youtube-nocookie's embed, which shows fewer ads than youtube.com; uBlock can't run
  inside Spotify. ✕ or Esc closes it (and stops the video).
-->
<script lang="ts" module>
  export const TAKANAKA_VIDEO = 'qqgmrDE4p40';
  /** the embed: the video on a loop (YouTube loops one video only when it is also its own playlist); autoplay */
  export function takanakaEmbed(origin: string): string {
    const q = new URLSearchParams({ loop: '1', playlist: TAKANAKA_VIDEO, autoplay: '1', rel: '0', modestbranding: '1', playsinline: '1', origin });
    return `https://www.youtube-nocookie.com/embed/${TAKANAKA_VIDEO}?${q}`;
  }
</script>

<script lang="ts">
  import type { SpotifyAdapter } from '../spotify/adapter';

  let { spotify }: { spotify: SpotifyAdapter } = $props();

  let open = $state(false);
  const start = () => {
    open = true;
    if (!spotify.nowPlaying().paused) spotify.togglePlay();
  };
  const onkeydown = (e: KeyboardEvent) => {
    if (open && e.key === 'Escape') open = false;
  };
</script>

<svelte:window {onkeydown} />

<button type="button" class="taka" aria-pressed={open} onclick={() => (open ? (open = false) : start())} title="Play Takanaka from YouTube, on a loop">TAKANAKA</button>
{#if open}
  <div class="player" role="dialog" aria-label="Takanaka">
    <button type="button" class="close" aria-label="Close Takanaka" onclick={() => (open = false)}>✕</button>
    <iframe
      title="Takanaka on YouTube"
      src={takanakaEmbed(location.origin)}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      referrerpolicy="strict-origin-when-cross-origin"
      allowfullscreen
    ></iframe>
  </div>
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
  .player {
    position: fixed;
    top: 60px;
    right: 12px;
    z-index: 1000;
    width: min(560px, calc(100vw - 24px));
    aspect-ratio: 16 / 9;
    border-radius: 16px;
    overflow: hidden;
    background: var(--nib-shade);
    box-shadow:
      inset 0 0 0 1px var(--nib-line),
      0 30px 60px -24px color-mix(in srgb, var(--nib-shade) 80%, transparent);
  }
  iframe {
    width: 100%;
    height: 100%;
    border: 0;
  }
  .close {
    position: absolute;
    top: 8px;
    right: 8px;
    width: 28px;
    height: 28px;
    border: 0;
    border-radius: 50%;
    background: var(--nib-glass2);
    color: var(--nib-ink);
    cursor: pointer;
  }
</style>
