<!--
  TAKANAKA, in Spotify's top bar beside the 2D/3D switch: opens a player over Spotify's main view (the top bar stays,
  this button with it), the Takanaka video on a loop, and pauses Spotify while it plays. Without ads through Invidious
  (uBlock can't run inside Spotify): it finds a server that serves the video, else falls back to YouTube's own player
  on its own (lib/takanaka.ts). "Next server" tries another by hand; the one that played is remembered. ✕ or Esc
  closes it (and stops the video).
-->
<script lang="ts">
  import { findServer, SERVER_KEY, SERVERS, serverName, takanakaEmbed } from '../lib/takanaka';
  import type { SpotifyAdapter } from '../spotify/adapter';

  let { spotify, fetcher = fetch }: { spotify: SpotifyAdapter; fetcher?: typeof fetch } = $props();

  let open = $state(false);
  /** the server playing; null while one is being found */
  let server = $state<string | null>(null);
  const use = (s: string) => {
    server = s;
    spotify.store(SERVER_KEY, s);
  };
  const nextServer = () => {
    const at = SERVERS.indexOf(server ?? '');
    use(SERVERS[(at + 1) % SERVERS.length]!);
  };
  const start = () => {
    open = true;
    server = null;
    if (!spotify.nowPlaying().paused) spotify.togglePlay();
    void findServer(spotify.stored(SERVER_KEY), fetcher).then((s) => {
      if (open && server === null) use(s);
    });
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
    // (before the album it may lie over; after Settings or full screen over it)
    if (!open || e.key !== 'Escape' || e.defaultPrevented || document.querySelector('#nibify-settings-panel, #nibify-full')) return;
    e.preventDefault();
    open = false;
  };
</script>

<svelte:window onkeydowncapture={onkeydown} />

<button type="button" class="taka" aria-pressed={open} onclick={() => (open ? (open = false) : start())} title="Play Takanaka, on a loop, without ads">TAKANAKA</button>
{#if open}
  <!-- (the wrapper stays here while the player moves into the main view, so Svelte has its own node to remove) -->
  <span class="anchor"><div class="player" role="dialog" aria-label="Takanaka" use:inMainView>
    <button type="button" class="close" aria-label="Close Takanaka" onclick={() => (open = false)}>✕</button>
    {#if server === null}
      <p class="finding">Finding a server without ads…</p>
    {:else}
    <button type="button" class="fallback" onclick={nextServer} title="Not loading? Try the next server">{serverName(server)} · Next server</button>
    <iframe
      title="Takanaka"
      src={takanakaEmbed(server, location.origin)}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      referrerpolicy="strict-origin-when-cross-origin"
      allowfullscreen
    ></iframe>
    {/if}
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
  .finding {
    display: grid;
    place-items: center;
    height: 100%;
    margin: 0;
    color: var(--nib-muted);
    font: 600 15px/1.4 'Manrope', sans-serif;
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
