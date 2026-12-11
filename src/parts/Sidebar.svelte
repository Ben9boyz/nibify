<!--
  The Nibify sidebar, in Spotify's right panel. Its player is nibify-old's column player (parts/Player.svelte, after
  niben.no's "Spilles nå"): the sleeve with the record peeking out of it (turning while it plays), the song (its name
  opens the album, the artist opens the artist), how far it has got, and the buttons. Ported with its look; what
  needed nibify-old's stores now goes through the Spotify adapter. The progress bar can be dragged to seek (#3).
  Still to come: ＋ (#4), the lock (#7), the record opening the full-screen player (#10), the queue below (#4).
-->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import { clock } from '../lib/format';
  import { createPlayer } from '../lib/player.svelte';
  import { pageOf } from '../lib/uri';
  import type { SpotifyAdapter } from '../spotify/adapter';
  import Icon from './Icon.svelte';
  import Sleeve from './Sleeve.svelte';

  let { spotify, tickMs = 500 }: { spotify: SpotifyAdapter; tickMs?: number } = $props();

  // svelte-ignore state_referenced_locally (the adapter is fixed for the sidebar's life)
  const player = createPlayer(spotify, tickMs);
  onDestroy(() => player.stop());

  const now = $derived(player.now);
  const track = $derived(now.track);
  const artist = $derived(track?.artists[0] ?? null);

  // While the bar is dragged it shows where it will land; Spotify seeks only when it's let go.
  let dragging = $state<number | null>(null);
  const at = $derived(dragging ?? Math.min(now.positionMs, track?.durationMs ?? 0));
  const progress = $derived(track?.durationMs ? at / track.durationMs : 0);

  const act = (fn: () => void) => () => {
    fn();
    player.refresh();
  };
  const open = (uri: string | undefined) => {
    const page = uri && pageOf(uri);
    if (page) spotify.navigate(page);
  };
  const valueOf = (e: Event) => Number((e.currentTarget as HTMLInputElement).value);
</script>

<div class="room">
  <aside class="player" class:idle={!track} aria-label="Player">
    {#if track}
      <span class="pk-rec">
        <span class="pk-slv" aria-hidden="true">
          <Sleeve image={track.coverUrl} title={track.album.name} record spinning={!now.paused} label="{artist?.name ?? ''} ★ {track.album.name} ★" />
        </span>
      </span>
      <span class="pk-i">
        <h2 class="pk-t">
          <button class="name link" type="button" onclick={() => open(track.album.uri)} title="Open {track.album.name}">{track.name}</button>
        </h2>
        {#if artist}
          <button class="by link" type="button" onclick={() => open(artist.uri)}>{artist.name}</button>
        {/if}
      </span>
      <span class="pk-bar" style:--done="{progress * 100}%">
        <input
          type="range"
          aria-label="Seek"
          min="0"
          max={track.durationMs}
          step="1000"
          value={at}
          oninput={(e) => (dragging = valueOf(e))}
          onchange={(e) => {
            spotify.seek(valueOf(e));
            dragging = null;
            player.refresh();
          }}
        />
      </span>
      <span class="pk-time" aria-hidden="true"><span>{clock(at)}</span><span>{clock(track.durationMs)}</span></span>
      <span class="pk-ctl">
        <button class="cb" type="button" onclick={act(() => spotify.previous())} aria-label="Previous"><Icon name="prev" size={18} /></button>
        <button class="cb big" type="button" onclick={act(() => spotify.togglePlay())} aria-label={now.paused ? 'Play' : 'Pause'}>
          <Icon name={now.paused ? 'play' : 'pause'} size={18} />
        </button>
        <button class="cb" type="button" onclick={act(() => spotify.next())} aria-label="Next"><Icon name="next" size={18} /></button>
      </span>
    {:else}
      <span class="pk-none">
        <b>Nothing playing</b>
        <span class="status">Ready. Pick a record.</span>
      </span>
    {/if}
  </aside>
</div>

<style>
  /* The room behind the player: nibify-old's window ground, a dark room lit by a lamp (app.css body). */
  .room {
    box-sizing: border-box;
    height: 100%;
    overflow: auto;
    padding: 10px 10px 10px 0;
    color: var(--nib-ink);
    background:
      radial-gradient(60% 70% at 28% 45%, color-mix(in srgb, var(--nib-amb) 34%, transparent), transparent 70%),
      radial-gradient(120% 90% at 42.5% -10%, var(--nib-glow), transparent 60%),
      var(--nib-bg);
    font: 16px/1.5 'Manrope', system-ui, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .room :global(*) {
    box-sizing: border-box;
  }
  .room button {
    font: inherit;
    color: inherit;
    cursor: pointer;
  }

  /* nibify-old's parts/Player.svelte, in the column: the record on top, then the song, the time and the buttons,
     all centred */
  .player {
    position: relative;
    display: grid;
    justify-items: center;
    gap: 6px;
    padding: 18px 16px 14px;
    border-radius: 14px;
    background: color-mix(in srgb, var(--nib-shade) 15%, transparent);
    text-align: center;
    min-width: 0;
  }
  .player.idle {
    padding: 22px 16px;
  }
  .pk-rec {
    position: relative;
    width: 216px;
    height: 144px;
    margin-bottom: 6px;
  }
  /* the sleeve with the record peeking out */
  .pk-slv {
    position: absolute;
    left: 0;
    top: 0;
    width: 144px;
    --out: 0.42;
  }
  .pk-rec:hover .pk-slv {
    --out: 0.5;
  }
  .pk-i {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    min-width: 0;
    max-width: 100%;
  }
  .pk-t {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    max-width: 100%;
    margin: 0;
    font: inherit;
  }
  .pk-i .name {
    padding: 0;
    border: 0;
    background: none;
    color: var(--nib-ink);
    font: 600 16px/1.25 'Manrope', sans-serif;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
  }
  .pk-i .by {
    padding: 0;
    border: 0;
    background: none;
    font: italic 400 15px 'Fraunces', serif;
    color: var(--nib-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
  }
  .link:hover {
    text-decoration: underline;
  }

  /* the progress: nibify-old's thin bar, brass as far as the song has got; here it can be dragged, and a knob
     shows under the hand */
  .pk-bar {
    position: relative;
    width: 100%;
    margin-top: 6px;
  }
  .pk-bar input {
    display: block;
    width: 100%;
    height: 12px;
    margin: 0;
    background: transparent;
    appearance: none;
    cursor: pointer;
  }
  .pk-bar input::-webkit-slider-runnable-track {
    height: 4px;
    border-radius: 2px;
    background: linear-gradient(90deg, var(--nib-brass) var(--done), color-mix(in srgb, var(--nib-ink) 12%, transparent) var(--done));
  }
  .pk-bar input::-webkit-slider-thumb {
    appearance: none;
    width: 12px;
    height: 12px;
    margin-top: -4px;
    border-radius: 50%;
    background: var(--nib-brass);
    opacity: 0;
    transition: opacity 120ms;
  }
  .pk-bar input:hover::-webkit-slider-thumb,
  .pk-bar input:focus-visible::-webkit-slider-thumb {
    opacity: 1;
  }
  .pk-time {
    display: flex;
    justify-content: space-between;
    width: 100%;
    font: 12px 'Manrope', sans-serif;
    color: var(--nib-muted);
    font-variant-numeric: tabular-nums;
  }
  .pk-ctl {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  /* nibify-old's round control buttons (app.css .cb); .big is play/pause, a dark knob in any room */
  .cb {
    width: 38px;
    height: 38px;
    border-radius: 50%;
    border: 0;
    padding: 0;
    background: none;
    color: var(--nib-ink);
    display: grid;
    place-items: center;
    position: relative;
  }
  .cb:hover {
    background: var(--nib-glass);
  }
  .cb.big {
    width: 46px;
    height: 46px;
    background: radial-gradient(circle at 50% 35%, #3a332e, #1d1916);
    color: #f3ece1;
    box-shadow:
      0 0 0 1px rgba(255, 240, 220, 0.1),
      0 8px 22px -6px rgba(0, 0, 0, 0.8),
      0 0 26px -6px color-mix(in srgb, var(--nib-amb) 60%, transparent);
  }

  /* nothing playing (niben.no's empty "Spilles nå") */
  .pk-none {
    display: grid;
    gap: 4px;
  }
  .pk-none b {
    font: 500 22px 'Fraunces', serif;
  }
  .status {
    color: var(--nib-muted);
    font-size: 14px;
  }
</style>
