<!--
  TAKANAKA, in Spotify's top bar beside ⚙: opens a player over Spotify's main view (the top bar stays,
  this button with it), the Takanaka video on a loop, and pauses Spotify while it plays. Without ads through Invidious
  (uBlock can't run inside Spotify): it finds a server that serves the video, else falls back to YouTube's own player
  on its own (lib/takanaka.ts). "Next server" tries another by hand; the one that played is remembered. ✕ or Esc
  closes it (and stops the video). It's as loud as Spotify's own volume says, and follows it.
-->
<script lang="ts">
  import { every } from '../lib/beat';
  import { findServer, SERVER_KEY, SERVERS, serverName, takanakaEmbed, tellYouTube, YOUTUBE, YOUTUBE_ORIGIN } from '../lib/takanaka';
  import type { SpotifyAdapter } from '../spotify/adapter';

  let { spotify, fetcher = fetch }: { spotify: SpotifyAdapter; fetcher?: typeof fetch } = $props();

  let open = $state(false);
  /** the server playing; null while one is being found */
  let server = $state<string | null>(null);
  /** Spotify's volume, 0 to 100: its slider and its mute button */
  const volumeNow = () => {
    const { volume, muted } = spotify.nowPlaying();
    return muted ? 0 : Math.round(volume * 100);
  };
  let volume = $state(100);
  let frame = $state<HTMLIFrameElement>();
  /** what an Invidious server was opened with, and when: another volume opens it again where the video is by now */
  let opened = $state({ volume: 100, from: 0 });
  let since = 0;
  const LOOKS_MS = 250;
  /** the slider let be this long before a server is opened again for it */
  const RESTS_MS = 700;
  $effect(() => {
    if (!open || server === null) return;
    const here = server;
    let later: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      const now = volumeNow();
      if (now === volume) return;
      volume = now;
      if (here === YOUTUBE) return void (frame && tellYouTube(frame, now));
      clearTimeout(later);
      later = setTimeout(() => {
        const from = opened.from + (performance.now() - since) / 1000;
        since = performance.now();
        opened = { volume, from };
      }, RESTS_MS);
    };
    const stop = every(look, LOOKS_MS);
    // (it speaks as it gets ready, and again at each change: told then, in case it wasn't listening before)
    let told = 0;
    const heard = (e: MessageEvent) => {
      if (here !== YOUTUBE || e.origin !== YOUTUBE_ORIGIN || !frame || e.source !== frame.contentWindow || told >= 5) return;
      told++;
      tellYouTube(frame, volume);
    };
    window.addEventListener('message', heard);
    return () => {
      stop();
      clearTimeout(later);
      window.removeEventListener('message', heard);
    };
  });
  const use = (s: string) => {
    volume = volumeNow();
    opened = { volume, from: 0 };
    since = performance.now();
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
  /** The video, once pressed, has the keyboard to itself: Esc closed nothing, and no key of nibify's or Spotify's was heard.
   *  It gives it back once the pointer is off it, or a little later (its own menus close as it does). */
  const KEEPS_MS = 3000;
  $effect(() => {
    const at = frame;
    if (!at) return;
    let later: ReturnType<typeof setTimeout> | undefined;
    const back = () => {
      clearTimeout(later);
      if (document.activeElement === at) at.blur();
    };
    // (the window is told it's left as the video takes the keyboard)
    const left = () => {
      clearTimeout(later);
      later = setTimeout(back, KEEPS_MS);
    };
    const over = (e: Event) => void (e.target !== at && back());
    window.addEventListener('blur', left);
    window.addEventListener('pointerover', over);
    return () => {
      clearTimeout(later);
      window.removeEventListener('blur', left);
      window.removeEventListener('pointerover', over);
    };
  });
  const onkeydown = (e: KeyboardEvent) => {
    // (before the album it may lie over; after Settings or full screen over it)
    if (!open || e.key !== 'Escape' || e.defaultPrevented || document.querySelector('#nibify-settings-panel, #nibify-full')) return;
    e.preventDefault();
    open = false;
  };
</script>

<svelte:window onkeydowncapture={onkeydown} />

<button type="button" class="taka nib-lens" aria-pressed={open} onclick={() => (open ? (open = false) : start())} title="Play Takanaka, on a loop, without ads">TAKANAKA</button>
{#if open}
  <!-- (the wrapper stays here while the player moves into the main view, so Svelte has its own node to remove) -->
  <span class="anchor"><div class="player" role="dialog" aria-label="Takanaka" use:inMainView>
    <button type="button" class="close" aria-label="Close Takanaka" onclick={() => (open = false)}>✕</button>
    {#if server === null}
      <p class="finding">Finding a server without ads…</p>
    {:else}
    <button type="button" class="fallback" onclick={nextServer} title="Not loading? Try the next server">{serverName(server)} · Next server</button>
    <iframe
      bind:this={frame}
      onload={() => server === YOUTUBE && frame && tellYouTube(frame, volume)}
      title="Takanaka"
      src={server === YOUTUBE ? takanakaEmbed(server, location.origin) : takanakaEmbed(server, location.origin, opened.volume, opened.from)}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      referrerpolicy="strict-origin-when-cross-origin"
      allowfullscreen
    ></iframe>
    {/if}
  </div></span>
{/if}

<style>
  .taka {
    height: 40px;
    padding: 0 16px;
    border: 0;
    border-radius: 999px;
    background: var(--nib-glass);
    color: var(--nib-ink);
    transition: background 0.2s;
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
