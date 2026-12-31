<!--
  An artist's About, as Spotify's own pop-up has it (opened from the sidebar's About the artist): their photos, one at
  a time, their place in the world, followers and monthly listeners, and their whole story. Frosted glass over
  everything, in the room's colours; ✕, Esc or a click beside it closes it. Laid on <body>, so nothing in the sidebar
  clips it.
-->
<script lang="ts">
  import type { ArtistInfo } from '../spotify/adapter';

  let { info, bio, onclose, onopen }: { info: ArtistInfo; bio: string; onclose: () => void; onopen: (uri: string) => void } = $props();

  const photos = $derived(info.gallery?.length ? info.gallery : info.imageUrl ? [info.imageUrl] : []);
  let at = $state(0);
  const n = (v: number) => v.toLocaleString('en-US');
  const step = (by: number) => (at = (at + by + photos.length) % photos.length);
  // (the ones either side fetched as this one shows, so a step is there at once)
  $effect(() => {
    if (photos.length > 1) for (const by of [1, photos.length - 1]) new Image().src = photos[(at + by) % photos.length]!;
  });

  let pop = $state<HTMLElement>();

  /** (to <body>, out of the sidebar) */
  function onBody(node: HTMLElement) {
    const before = document.activeElement;
    document.body.appendChild(node);
    pop?.focus();
    return {
      destroy() {
        // (back to what opened it, unless something else has it by now)
        const now = document.activeElement;
        if ((!now || now === document.body || node.contains(now)) && before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
        node.remove();
      },
    };
  }

  $effect(() => {
    // (its keys are its own: not the page's in the sleeve behind it)
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') onclose();
      else if (photos.length > 1 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) step(e.key === 'ArrowRight' ? 1 : -1);
      else if (e.key === 'Tab' && pop) {
        // (kept inside it while it's open)
        const stops = [...pop.querySelectorAll('button')];
        const i = stops.indexOf(document.activeElement as HTMLButtonElement);
        stops[(i + (e.shiftKey ? (i < 0 ? 0 : -1) : 1) + stops.length) % stops.length]?.focus();
      } else return;
      e.preventDefault();
      e.stopPropagation();
    };
    addEventListener('keydown', onKey, true);
    return () => removeEventListener('keydown', onKey, true);
  });
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="veil" use:onBody onclick={(e) => e.target === e.currentTarget && onclose()}>
  <div class="pop" role="dialog" aria-modal="true" aria-label={`About ${info.name}`} tabindex="-1" bind:this={pop}>
    <button class="x" type="button" aria-label="Close" onclick={onclose}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
    </button>
    {#if photos.length}
      <div class="photo">
        <img src={photos[at]} alt="" />
        {#if photos.length > 1}
          <button class="step prev" type="button" aria-label="Previous photo" onclick={() => step(-1)}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <button class="step next" type="button" aria-label="Next photo" onclick={() => step(1)}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
          </button>
          <span class="count">{at + 1} / {photos.length}</span>
        {/if}
      </div>
    {/if}
    <div class="body">
      <div class="facts">
        {#if info.worldRank}<p class="rank"><b>#{n(info.worldRank)}</b> in the world</p>{/if}
        {#if info.followers != null}<p class="fact"><b>{n(info.followers)}</b> Followers</p>{/if}
        {#if info.monthlyListeners != null}<p class="fact"><b>{n(info.monthlyListeners)}</b> Monthly listeners</p>{/if}
      </div>
      <div class="story">
        <button class="name" type="button" onclick={() => onopen(info.uri)}>{info.name}</button>
        {#if bio}<p class="bio">{bio}</p>{/if}
      </div>
    </div>
  </div>
</div>

<style>
  .veil {
    position: fixed;
    inset: 0;
    z-index: 2147483000;
    display: grid;
    place-items: center;
    background: color-mix(in srgb, var(--nib-shade) 45%, transparent);
    animation: fade 0.18s ease-out;
  }
  .pop {
    position: relative;
    width: min(760px, calc(100vw - 64px));
    max-height: calc(100vh - 96px);
    overflow: auto;
    border-radius: var(--sk-panel-r, 16px);
    corner-shape: var(--sk-panel-c, round);
    color: var(--nib-ink);
    background: color-mix(in srgb, var(--nib-room, var(--nib-bg)) 62%, transparent);
    -webkit-backdrop-filter: blur(40px) saturate(1.2);
    backdrop-filter: blur(40px) saturate(1.2);
    border: 1px solid var(--nib-line);
    box-shadow: 0 40px 90px -30px color-mix(in srgb, var(--nib-shadow) 90%, transparent);
    outline: none;
    animation: rise 0.24s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .x {
    /* (there however far down the story you are) */
    position: sticky;
    top: 14px;
    margin: 14px 14px -48px auto;
    z-index: 2;
    width: 34px;
    height: 34px;
    display: grid;
    place-items: center;
    border: 0;
    border-radius: var(--sk-btn-r, 50%);
    corner-shape: var(--sk-btn-c, round);
    color: var(--nib-ink);
    background: color-mix(in srgb, var(--nib-room, var(--nib-bg)) 60%, transparent);
    cursor: pointer;
  }
  .photo {
    position: relative;
    aspect-ratio: 16 / 10;
    /* (in a low window, room for the words too) */
    width: 100%;
    max-height: 48vh;
    background: var(--nib-glass);
  }
  .photo img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .step {
    position: absolute;
    top: 50%;
    translate: 0 -50%;
    width: 36px;
    height: 36px;
    display: grid;
    place-items: center;
    border: 0;
    border-radius: var(--sk-btn-r, 50%);
    corner-shape: var(--sk-btn-c, round);
    color: var(--nib-ink);
    background: color-mix(in srgb, var(--nib-room, var(--nib-bg)) 60%, transparent);
    cursor: pointer;
  }
  .count {
    position: absolute;
    right: 14px;
    bottom: 12px;
    padding: 3px 9px;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    color: var(--nib-ink);
    background: color-mix(in srgb, var(--nib-room, var(--nib-bg)) 60%, transparent);
    font: 600 12px 'Manrope', sans-serif;
    font-variant-numeric: tabular-nums;
  }
  .prev {
    left: 14px;
  }
  .next {
    right: 14px;
  }
  .x:hover,
  .step:hover {
    background: color-mix(in srgb, var(--nib-room, var(--nib-bg)) 85%, transparent);
  }
  .body {
    display: grid;
    grid-template-columns: 200px 1fr;
    gap: 28px;
    padding: 26px 28px 30px;
  }
  .facts p {
    margin: 0 0 18px;
    color: var(--nib-muted);
    font: 500 14px 'Manrope', sans-serif;
  }
  .facts b {
    display: block;
    color: var(--nib-ink);
    font: 700 30px/1.1 'Manrope', sans-serif;
  }
  .rank b {
    color: var(--nib-brass);
  }
  .name {
    padding: 0;
    border: 0;
    background: none;
    color: var(--nib-ink);
    font: var(--sk-weight, 500) 24px var(--nib-display, 'Fraunces'), serif;
    cursor: pointer;
  }
  .name:hover {
    text-decoration: underline;
  }
  .bio {
    margin: 10px 0 0;
    color: var(--nib-ink);
    font: 400 15px/1.6 'Manrope', sans-serif;
    white-space: pre-line;
  }
  @keyframes fade {
    from {
      opacity: 0;
    }
  }
  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(12px) scale(0.98);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .veil,
    .pop {
      animation: none;
    }
  }
</style>
