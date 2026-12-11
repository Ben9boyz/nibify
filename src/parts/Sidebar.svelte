<!--
  The Nibify sidebar, in Spotify's right panel: a turntable with the playing song's record, the song and its
  artist, the progress bar, and the transport. Everything goes through the Spotify adapter.
  The record is always a vinyl LP, whatever plays (#1). The tone arm rests off the record while paused.
-->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import { clock } from '../lib/format';
  import { createPlayer } from '../lib/player.svelte';
  import { pageOf } from '../lib/uri';
  import type { SpotifyAdapter } from '../spotify/adapter';
  import Vinyl from './Vinyl.svelte';

  let { spotify, tickMs = 500 }: { spotify: SpotifyAdapter; tickMs?: number } = $props();

  // svelte-ignore state_referenced_locally (the adapter is fixed for the sidebar's life)
  const player = createPlayer(spotify, tickMs);
  onDestroy(() => player.stop());

  const now = $derived(player.now);
  const track = $derived(now.track);
  const artist = $derived(track?.artists[0] ?? null);
  const spinning = $derived(!!track && !now.paused);
  const label = $derived(track ? `${track.artists.map((a) => a.name).join(', ')} ★ ${track.album.name} ★` : '');

  // While the bar is dragged it shows where it will land; Spotify seeks only when it's let go.
  let dragging = $state<number | null>(null);
  const shown = $derived(dragging ?? Math.min(now.positionMs, track?.durationMs ?? 0));
  const fill = $derived(track?.durationMs ? (shown / track.durationMs) * 100 : 0);

  const act = (fn: () => void) => () => {
    fn();
    player.refresh();
  };
  const toArtist = () => {
    const page = artist && pageOf(artist.uri);
    if (page) spotify.navigate(page);
  };
  const valueOf = (e: Event) => Number((e.currentTarget as HTMLInputElement).value);
</script>

<section class="sidebar" aria-label="Nibify">
  <header class="mark" aria-hidden="true">nibify</header>

  <div class="deck" class:playing={spinning}>
    <div class="platter">
      <Vinyl image={track?.coverUrl ?? null} title={track?.album.name ?? ''} {label} {spinning} blank={!track} />
    </div>
    <span class="arm" aria-hidden="true"><span class="head"></span></span>
  </div>

  <div class="song">
    {#if track}
      <h2 class="title">{track.name}</h2>
      {#if artist}
        <button class="artist" type="button" onclick={toArtist}>{artist.name}</button>
      {/if}
    {:else}
      <h2 class="title quiet">Nothing on the platter</h2>
      <p class="artist quiet">Pick a record in 2D or 3D</p>
    {/if}
  </div>

  <div class="progress" style:--fill="{fill}%">
    <input
      type="range"
      aria-label="Seek"
      min="0"
      max={track?.durationMs ?? 0}
      step="1000"
      value={shown}
      disabled={!track}
      oninput={(e) => (dragging = valueOf(e))}
      onchange={(e) => {
        spotify.seek(valueOf(e));
        dragging = null;
        player.refresh();
      }}
    />
    <div class="times">
      <span>{clock(shown)}</span>
      <span>{clock(track?.durationMs ?? 0)}</span>
    </div>
  </div>

  <div class="transport">
    <button type="button" class="ctl" aria-label="Previous" disabled={!track} onclick={act(() => spotify.previous())}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h2v14H6zM20 5v14L9 12z" /></svg>
    </button>
    <button type="button" class="ctl play" aria-label={now.paused ? 'Play' : 'Pause'} disabled={!track} onclick={act(() => spotify.togglePlay())}>
      {#if now.paused}
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
      {:else}
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg>
      {/if}
    </button>
    <button type="button" class="ctl" aria-label="Next" disabled={!track} onclick={act(() => spotify.next())}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 5h2v14h-2zM4 5v14l11-7z" /></svg>
    </button>
  </div>
</section>

<style>
  .sidebar {
    box-sizing: border-box;
    height: 100%;
    overflow: auto;
    display: flex;
    flex-direction: column;
    gap: 18px;
    padding: 14px 22px 24px;
    background: var(--nib-surface);
    color: var(--nib-ink);
    font-family: inherit;
  }
  .mark {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.32em;
    text-transform: lowercase;
    color: var(--nib-ink-soft);
  }

  /* The turntable: the record on its platter, and a tone arm that swings onto it while music plays. */
  .deck {
    position: relative;
    width: min(100%, 340px);
    margin: 4px auto 0;
    padding: 6%;
    box-sizing: border-box;
  }
  .platter {
    border-radius: 50%;
    box-shadow: 0 0 0 1px var(--nib-line);
  }
  .arm {
    position: absolute;
    top: 0;
    right: 2%;
    width: 4%;
    height: 58%;
    transform-origin: 50% 4%;
    transform: rotate(-4deg);
    transition: transform 900ms cubic-bezier(0.3, 0.7, 0.2, 1);
    pointer-events: none;
  }
  /* the pivot, the arm and the head: brushed metal, fixed colours like the record's */
  .arm::before {
    content: '';
    position: absolute;
    left: -60%;
    top: -6%;
    width: 220%;
    aspect-ratio: 1;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 30%, #f1ece4, #8d877e 70%);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.45);
  }
  .arm::after {
    content: '';
    position: absolute;
    left: 35%;
    top: 4%;
    width: 30%;
    height: 92%;
    border-radius: 2px;
    background: linear-gradient(90deg, #a49e95, #ece7df 45%, #8d877e);
    box-shadow: 1px 2px 4px rgba(0, 0, 0, 0.35);
  }
  .head {
    position: absolute;
    left: -10%;
    bottom: -6%;
    width: 120%;
    height: 14%;
    border-radius: 2px;
    background: linear-gradient(#3a3632, #1c1a18);
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.5);
  }
  .playing .arm {
    transform: rotate(24deg);
  }
  @media (prefers-reduced-motion: reduce) {
    .arm {
      transition: none;
    }
  }

  .song {
    text-align: center;
    min-height: 48px;
  }
  .title {
    margin: 0;
    font-size: 20px;
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: -0.01em;
    overflow-wrap: anywhere;
  }
  .artist {
    margin: 4px 0 0;
    padding: 0;
    border: 0;
    background: none;
    color: var(--nib-ink-soft);
    font: inherit;
    font-size: 14px;
    cursor: pointer;
  }
  button.artist:hover,
  button.artist:focus-visible {
    color: var(--nib-ink);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .quiet {
    color: var(--nib-ink-soft);
    cursor: default;
  }

  /* The progress bar: a thin groove that fills as the song plays, thicker under the hand. */
  .progress input {
    display: block;
    width: 100%;
    height: 14px;
    margin: 0;
    background: transparent;
    appearance: none;
    cursor: pointer;
  }
  .progress input::-webkit-slider-runnable-track {
    height: 4px;
    border-radius: 2px;
    background: linear-gradient(90deg, var(--nib-ink) var(--fill), var(--nib-line) var(--fill));
    transition: height 120ms;
  }
  .progress input:hover::-webkit-slider-runnable-track {
    height: 6px;
  }
  .progress input::-webkit-slider-thumb {
    appearance: none;
    width: 12px;
    height: 12px;
    margin-top: -4px;
    border-radius: 50%;
    background: var(--nib-ink);
    opacity: 0;
    transition: opacity 120ms;
  }
  .progress input:hover::-webkit-slider-thumb,
  .progress input:focus-visible::-webkit-slider-thumb {
    opacity: 1;
  }
  .progress input:disabled {
    cursor: default;
  }
  .times {
    display: flex;
    justify-content: space-between;
    margin-top: 4px;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    color: var(--nib-ink-soft);
  }

  .transport {
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 22px;
  }
  .ctl {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--nib-ink-soft);
    cursor: pointer;
    transition: color 120ms, transform 120ms;
  }
  .ctl svg {
    width: 20px;
    height: 20px;
    fill: currentColor;
  }
  .ctl:hover:not(:disabled) {
    color: var(--nib-ink);
    transform: scale(1.06);
  }
  .ctl:disabled {
    opacity: 0.4;
    cursor: default;
  }
  .play {
    width: 52px;
    height: 52px;
    background: var(--nib-ink);
    color: var(--nib-surface);
  }
  .play svg {
    width: 24px;
    height: 24px;
  }
  .play:hover:not(:disabled) {
    color: var(--nib-surface);
  }
</style>
