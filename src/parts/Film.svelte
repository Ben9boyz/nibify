<!--
  A song's music video over nibify's full screen (lib/film.ts lifts Spotify's own): it alone, black round it. The mouse moving,
  or the music paused, brings up the song's name, its bar, play, and the one way out: the video
  off, back to the song and its record (Esc too). Between two videos (`video` null) it stays, black, till the next is there.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { every } from '../lib/beat';
  import { liftFilm } from '../lib/film';
  import { heldRoom } from '../lib/room.svelte';
  import Icon from './Icon.svelte';

  let { video, name, by, paused, bar, onplay, onoff }: { video: HTMLVideoElement | null; name: string; by: string; paused: boolean; /** the song's own bar and times */ bar: Snippet; onplay: () => void; /** the video off, back to the song and its record */ onoff: () => void } = $props();

  let over = $state<HTMLElement>();
  $effect(() => {
    const v = video;
    if (!v) return void onTop();
    let down = liftFilm(v);
    onTop();
    // (moved to another place in its window by Spotify, it's no longer on top, and is lifted again)
    const again = every(() => {
      if (!v.isConnected || !v.showPopover || v.matches(':popover-open')) return;
      down();
      down = liftFilm(v);
      onTop();
    }, 250);
    return () => (again(), down());
  });
  /** over the video, which came to the top just now */
  function onTop(): void {
    if (over?.matches(':popover-open')) over.hidePopover();
    over?.showPopover?.();
    over?.focus({ preventScroll: true });
  }

  const REST_MS = 1800;
  let up = $state(true);
  let resting: ReturnType<typeof setTimeout> | undefined;
  const wake = () => {
    up = true;
    clearTimeout(resting);
    resting = setTimeout(() => (up = false), REST_MS);
  };
  $effect(() => {
    wake();
    return () => clearTimeout(resting);
  });
  const held = Object.entries(heldRoom('dark'))
    .map(([k, v]) => `${k}:${v}`)
    .join(';');
</script>

<svelte:window onkeydowncapture={wake} />

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div class="film" class:up={up || paused || !video} class:gap={!video} popover="manual" role="group" aria-label="Music video" tabindex="-1" style={held} bind:this={over} onpointermove={wake} onpointerdown={wake}>
  <div class="ways">
    <button type="button" onclick={onoff} title="Turn the video off (Esc)"><Icon name="turntable" size={18} />Back to the record</button>
  </div>
  <div class="foot">
    <button class="play" type="button" onclick={onplay} aria-label={paused ? 'Play' : 'Pause'}><Icon name={paused ? 'play' : 'pause'} size={24} /></button>
    <div class="song"><b>{name}</b><span>{by}</span></div>
    <div class="line">{@render bar()}</div>
  </div>
</div>

<style>
  .film {
    --px: clamp(1px, min(100vw / 1500, 100vh / 820), 1.7px);
    position: fixed;
    inset: 0;
    width: auto;
    height: auto;
    margin: 0;
    padding: 0;
    border: 0;
    outline: none;
    overflow: clip;
    background: none;
    color: var(--nib-ink);
    font: calc(16 * var(--px))/1.5 'Manrope', system-ui, sans-serif;
    cursor: none;
  }
  .film.gap {
    /* fixed colour: the ground round a video, black as in a cinema */
    background: #000;
  }
  .film.up {
    cursor: default;
  }
  .film button {
    font: inherit;
    color: inherit;
    cursor: pointer;
  }
  .film button:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 3px;
  }
  .ways,
  .foot {
    position: absolute;
    left: 0;
    right: 0;
    display: flex;
    align-items: center;
    opacity: 0;
    transition: opacity 0.35s ease;
  }
  .up :is(.ways, .foot) {
    opacity: 1;
    transition-duration: 0.18s;
  }
  .ways {
    top: 0;
    gap: calc(10 * var(--px));
    /* (clear of Spotify's own window buttons, which lie over everything) */
    padding: max(72px, calc(40 * var(--px))) calc(40 * var(--px)) calc(60 * var(--px));
    justify-content: flex-end;
    /* fixed colour: the shade under what lies on a video, black as the ground round it */
    background: linear-gradient(rgba(0, 0, 0, 0.6), transparent);
  }
  .ways button {
    display: inline-flex;
    align-items: center;
    gap: calc(9 * var(--px));
    height: calc(44 * var(--px));
    padding: 0 calc(18 * var(--px));
    border: 1px solid color-mix(in srgb, var(--nib-ink) 16%, transparent);
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    background: color-mix(in srgb, var(--nib-panel) 72%, transparent);
    font-weight: 600;
    font-size: calc(15 * var(--px));
    transition: background-color 140ms;
  }
  .ways button:hover {
    background: var(--nib-raised);
  }
  .foot {
    bottom: 0;
    gap: calc(22 * var(--px));
    padding: calc(110 * var(--px)) calc(40 * var(--px)) calc(36 * var(--px));
    /* fixed colour: the shade under what lies on a video, black as the ground round it */
    background: linear-gradient(transparent, rgba(0, 0, 0, 0.72));
  }
  .play {
    flex: none;
    display: grid;
    place-items: center;
    width: calc(60 * var(--px));
    height: calc(60 * var(--px));
    border: 0;
    border-radius: 50%;
    background: var(--nib-cream);
    transition: scale 140ms ease-out;
  }
  .film .play {
    color: var(--nib-on-cream);
  }
  .play:hover {
    scale: 1.05;
  }
  .song {
    display: grid;
    flex: 0 1 auto;
    min-width: 0;
    max-width: 34%;
  }
  .song b {
    font: var(--sk-weight, 500) calc(28 * var(--px))/1.2 var(--nib-display, 'Fraunces'), serif;
  }
  .song :is(b, span) {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
  }
  .song span {
    color: color-mix(in srgb, var(--nib-ink) 80%, transparent);
  }
  .line {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: calc(12 * var(--px));
  }
</style>
