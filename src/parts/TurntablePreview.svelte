<!--
  The turntable as it's set, at the top of Settings → Turntable, so each choice is seen as it's made (the owner's ask). The very
  deck of full screen and the Now Playing panel (Deck.svelte), with the record playing now (a blank one when there's none);
  it stays in sight as the choices scroll under it. It always turns: glow and pressing are to be judged moving.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { onRecord } from '../lib/onRecord.svelte';
  import { tiltFor, type Tilt } from '../lib/palette';
  import { settings } from '../lib/settings.svelte';
  import type { SpotifyAdapter, Track } from '../spotify/adapter';
  import Cover from './Cover.svelte';
  import Deck from './Deck.svelte';
  import { PRESSINGS } from './RecordLook.svelte';
  import ThisRecord from './ThisRecord.svelte';

  let { spotify, big = false }: { spotify: SpotifyAdapter; /** by itself, as large as there's room for, and under it where a song's video plays (Settings) */ big?: boolean } = $props();

  /** what lies on it when nothing plays */
  const BLANK: Track = { uri: '', name: '', artists: [{ uri: '', name: 'nibify' }], album: { uri: 'nibify:blank', name: 'Nothing playing' }, durationMs: 0, coverUrl: null };
  /** how long a single is shown, just after "Singles: As a 45" is picked, on an LP */
  const SINGLE_MS = 4000;
  /** where the arm stands when it isn't known where the song is */
  const ARM = 0.3;

  let now = $state.raw(untrack(() => spotify.nowPlaying()));
  $effect(() => spotify.onSongChange((n) => (now = n)));
  // svelte-ignore state_referenced_locally (one Spotify)
  const record = onRecord(spotify, () => now);
  const track = $derived(now.track ?? BLANK);

  let single = $state(false);
  let was = untrack(() => settings.singles45);
  $effect(() => {
    const on = settings.singles45;
    if (on === was) return;
    was = on;
    single = on;
    if (!on) return;
    const t = setTimeout(() => (single = false), SINGLE_MS);
    return () => clearTimeout(t);
  });
  const small = $derived(settings.singles45 && (single || record.single));

  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let deck = $state<HTMLElement>();
  let pointer = $state<{ x: number; y: number } | null>(null);
  let box = $state.raw({ left: 0, top: 0, width: 0, height: 0 });
  const tilt: Tilt = $derived(calm || settings.tiltMode === 'static' ? { x: 0, y: 0, sheen: -30, live: false } : tiltFor(pointer, box, 6));
  function follow(e: PointerEvent): void {
    if (deck) box = deck.getBoundingClientRect();
    pointer = { x: e.clientX, y: e.clientY };
  }
</script>

<div class="preview" class:big role="group" aria-label="Preview" onpointermove={follow} onpointerleave={() => (pointer = null)}>
  <div class="deckbox" class:plinth={settings.deck !== 'none'}>
    <Deck bind:el={deck} {track} paused={false} needle={record.needle ?? ARM} record="{record.onDeck || 'blank'}{small ? ' 45' : ''}" size={small ? '45' : 'lp'} gaps={record.gaps} {tilt} />
  </div>
  <div class="about">
    <span class="album">{track.album.name}</span>
    {#if track.coverUrl && settings.press === 'random'}
      <ThisRecord cover={track.coverUrl} options={PRESSINGS} />
    {:else}
      <span class="said">{small && !record.single ? 'A single looks like this' : now.track ? track.artists[0]?.name : 'Play something to see it in its colours'}</span>
    {/if}
  </div>
  {#if big}
    <div class="full" data-canvas={settings.fullCanvas} class:low={settings.canvasLow && settings.fullCanvas === 'room'} aria-hidden="true">
      <i class="disc"></i><span class="video"><Cover src={track.coverUrl} title="" class="pic" /></span><span class="said1"><i></i><i></i><b></b></span>
    </div>
  {/if}
</div>

<style>
  .preview {
    position: sticky;
    top: 0;
    z-index: 3;
    display: grid;
    grid-template-columns: minmax(0, 330px) minmax(0, 1fr);
    align-items: center;
    gap: 34px;
    padding: 14px 24px;
    /* (a card of what the theme's panels are made of, and not see-through: the choices go away under it) */
    border: 1px solid transparent;
    border-radius: var(--sk-row-r, 14px);
    background: var(--nib-panel);
  }
  /* (on its own: a theme's panel may be a plain colour, which can't lie over another in one background) */
  .preview::before {
    content: '';
    position: absolute;
    z-index: -1;
    inset: -1px;
    border-radius: inherit;
    background: var(--sk-panel, var(--nib-texture, none));
    box-shadow: inset 0 0 0 1px var(--nib-line);
    pointer-events: none;
  }
  .deckbox {
    padding: 6px 0;
  }
  .about {
    display: grid;
    gap: 8px;
    min-width: 0;
  }
  .album {
    overflow: hidden;
    font: var(--sk-weight, 500) 22px/1.25 var(--nib-display, 'Fraunces'), serif;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
    white-space: nowrap;
  }
  .said {
    color: var(--set-said, var(--nib-muted));
    font-size: 0.89em;
  }
  /* by itself */
  .big {
    position: static;
    grid-template: minmax(0, 1fr) auto / minmax(0, 1fr) auto;
    gap: 28px;
    height: 100%;
    box-sizing: border-box;
    padding: 0;
    border: 0;
    background: none;
    container-type: size;
  }
  .big::before {
    content: none;
  }
  .big .deckbox {
    grid-column: 1 / -1;
    align-self: center;
    justify-self: center;
    width: min(94cqw, calc((100cqh - 190px) * 1.25));
  }
  .big .album {
    font-size: 30px;
  }
  /* full screen, small: the record, the song's name and its buttons, and the video where it's asked to be */
  .full {
    position: relative;
    width: 232px;
    aspect-ratio: 16 / 9;
    border-radius: 10px;
    overflow: hidden;
    background: color-mix(in srgb, var(--nib-ink) 7%, var(--nib-room));
    box-shadow: 0 0 0 1px var(--nib-line);
  }
  .full > * {
    position: absolute;
    transition: all 0.45s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .full .disc {
    /* fixed colour: a black record */
    background: radial-gradient(circle closest-side, var(--nib-brass) 0 32%, #171513 34%);
    left: 16%;
    top: 24%;
    width: 27%;
    aspect-ratio: 1;
    border-radius: 50%;
  }
  .video {
    left: 39%;
    top: 6%;
    width: 22%;
    height: 88%;
    border-radius: 5px;
    overflow: hidden;
  }
  .video :global(.pic) {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    animation: sway 5s ease-in-out infinite alternate;
  }
  @keyframes sway {
    from {
      transform: scale(1.2) translateX(-6%);
    }
    to {
      transform: scale(1.35) translateX(7%);
    }
  }
  .said1 {
    left: 58%;
    top: 36%;
    display: grid;
    gap: 7px;
    width: 26%;
  }
  .said1 i {
    height: 5px;
    border-radius: 3px;
    background: var(--nib-ink);
  }
  .said1 i + i {
    width: 60%;
    opacity: 0.5;
  }
  .said1 b {
    justify-self: center;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: var(--nib-brass);
  }
  [data-canvas='room'] .disc {
    left: 6%;
  }
  [data-canvas='room'] .said1 {
    left: 41.5%;
    width: 17%;
  }
  .low .said1 {
    top: 62%;
  }
  [data-canvas='behind'] .video {
    left: 40%;
    top: 0;
    width: 60%;
    height: 100%;
    opacity: 0.6;
  }
  [data-canvas='behind'] .disc {
    left: 8%;
  }
  [data-canvas='behind'] .said1 {
    left: 52%;
  }
  [data-canvas='under'] .video {
    left: 72%;
    top: 0;
    width: 28%;
    height: 100%;
  }
  [data-canvas='under'] .disc {
    left: 8%;
  }
  [data-canvas='under'] .said1 {
    left: 42%;
  }
  [data-canvas='beside'] .video {
    left: 5%;
  }
  [data-canvas='beside'] .disc {
    left: 33%;
  }
  [data-canvas='beside'] .said1 {
    left: 67%;
  }
  [data-canvas='cover'] .video {
    left: 10%;
    top: 12%;
    width: 24%;
    height: 76%;
  }
  [data-canvas='over'] .disc {
    z-index: 1;
    left: 21%;
    top: 52%;
    width: 22%;
  }
  [data-canvas='over'] .video,
  [data-canvas='stand'] .video,
  [data-canvas='deck'] .video {
    left: 10%;
  }
  [data-canvas='stand'] .disc {
    left: 40%;
    top: 46%;
    width: 24%;
  }
  [data-canvas='stand'] .said1 {
    left: 39%;
    top: 14%;
  }
  [data-canvas='words'] .video {
    left: 71%;
  }
  [data-canvas='words'] .disc {
    left: 9%;
  }
  [data-canvas='words'] .said1 {
    left: 41%;
  }
  [data-canvas='deck'] .disc {
    opacity: 0;
  }
  [data-canvas='off'] .video {
    left: 12%;
    top: 26%;
    width: 24%;
    height: 44%;
    opacity: 0;
  }
  /* over the choices, in a smaller window: the turntable beside its name, as high as there's room for */
  @media (max-width: 1100px) {
    .big {
      grid-template: minmax(0, 1fr) / auto minmax(0, 1fr);
    }
    .big .deckbox {
      grid-column: 1;
      width: min(60cqw, calc(100cqh * 1.25));
    }
    .big .album {
      font-size: 24px;
    }
    .full {
      display: none;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .video :global(.pic) {
      animation: none;
    }
  }
  @container setting (max-width: 560px) {
    .preview {
      grid-template-columns: minmax(0, 220px) minmax(0, 1fr);
      gap: 20px;
      padding: 8px 14px;
    }
    .album {
      font-size: 18px;
    }
  }
  /* a low window: smaller, or it was all there was to see */
  @media (max-height: 800px) {
    .preview:not(.big) {
      grid-template-columns: minmax(0, 210px) minmax(0, 1fr);
    }
  }
</style>
