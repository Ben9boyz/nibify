<script lang="ts">
  // Listening: the whole window becomes the turntable. The song, where it sits on its side of the record,
  // the controls, the volume, and what plays next.
  import type { Track } from '@shared/types'
  import Icon from '../parts/Icon.svelte'
  import Cover from '../parts/Cover.svelte'
  import Turntable from '../parts/Turntable.svelte'
  import { back, go, nav } from '../lib/nav.svelte'
  import { albumByUri, tracksFor } from '../lib/library.svelte'
  import { queue, toggleQueue } from '../lib/queue.svelte'
  import { skipNext } from '../lib/ending.svelte'
  import { upNext } from '../lib/ending'
  import {
    cycleRepeat,
    player,
    playRecord,
    positionNow,
    previousTrack,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    togglePlay,
    volume,
  } from '../lib/player.svelte'
  import { toSides, whereOnRecord } from '../lib/sides'
  import { openMenu, playingSong } from '../lib/menu.svelte'
  import { clock } from '../lib/format'

  // the clock runs on between Spotify's reports
  let now = $state(performance.now())
  $effect(() => {
    if (player.paused || !player.track) return
    const timer = setInterval(() => (now = performance.now()), 250)
    return () => clearInterval(timer)
  })
  const position = $derived(player.track ? positionNow(now) : 0)

  // the playing album's songs, to place the song on its side
  let tracks = $state<{ albumUri: string; list: Track[] } | null>(null)
  $effect(() => {
    const uri = player.track?.albumUri
    const id = uri?.split(':')[2]
    if (!uri || !id || tracks?.albumUri === uri) return
    void tracksFor('album', id).then((r) => {
      if (r.ok && player.track?.albumUri === uri) tracks = { albumUri: uri, list: r.value.tracks }
    })
  })
  const sides = $derived(tracks && tracks.albumUri === player.track?.albumUri ? toSides(tracks.list) : null)
  const place = $derived.by(() => {
    const t = player.track
    if (!t || !sides) return null
    return whereOnRecord(sides, t.uri, position) ?? (t.listedUri ? whereOnRecord(sides, t.listedUri, position) : null)
  })
  const sideProgress = $derived(place ? place.segments.reduce((sum, s) => sum + s.share * s.fill, 0) : null)
  const album = $derived(player.track ? albumByUri(player.track.albumUri) : undefined)

  // dragging the seek bar shows where you'll land; letting go seeks there
  let scrubbing = $state<number | null>(null)
  const shown = $derived(scrubbing ?? position)
  // a new song ends any drag that was under way (it was about the old one)
  $effect(() => {
    void player.track?.uri
    scrubbing = null
  })

  // the bottom line: a queued song, else the record's next song, else quiet
  const coming = $derived(upNext(queue.items[0] ?? null, player.nextUp))

  const repeatLabel = $derived({ off: 'Repeat: off', context: 'Repeat: the whole record', track: 'Repeat: this song' }[player.repeat])

  function leave(): void {
    if (nav.canBack) back()
    else go({ kind: 'records' })
  }
</script>

<section class="listening">
  {#if player.track}
    <div class="deck">
      <Turntable image={player.track.image} album={player.track.album} artist={player.track.artist} playing={!player.paused} {sideProgress} />
    </div>

    <div class="info">
      <p class="kicker">{player.paused ? 'Paused' : 'Now playing'}</p>
      <div class="title">
        <h1>{player.track.name}</h1>
        <button class="more" onclick={(e) => player.track && openMenu(playingSong(player.track), e)} aria-label="More options for {player.track.name}">⋯</button>
      </div>
      <p class="by">
        <em>{player.track.artist}</em>
        {#if album}
          · <button class="link" onclick={() => go({ kind: 'album', id: album.id })}>{album.name}</button>
        {:else}
          · {player.track.album}
        {/if}
      </p>

      {#if place}
        <div class="side-bar" role="group" aria-label="Side {place.side.label}">
          {#each place.segments as seg, i (seg.track.uri)}
            <button
              class="seg"
              aria-current={i === place.index ? 'true' : undefined}
              style:flex-grow={seg.share}
              style:--fill="{seg.fill * 100}%"
              onclick={() => playRecord(player.track!.albumUri, seg.track.uri)}
              aria-label="Play {seg.track.name}"
              title={seg.track.name}
            ></button>
          {/each}
        </div>
      {/if}

      <label class="seek">
        <span class="visually-hidden">Position in the song</span>
        <input
          type="range"
          min="0"
          max={Math.max(1, player.clock.durationMs)}
          step="1000"
          value={shown}
          aria-valuetext="{clock(shown)} of {clock(player.clock.durationMs)}"
          style:--at="{player.clock.durationMs ? (shown / player.clock.durationMs) * 100 : 0}%"
          oninput={(e) => (scrubbing = Number(e.currentTarget.value))}
          onchange={(e) => {
            seek(Number(e.currentTarget.value))
            scrubbing = null
          }}
        />
      </label>
      <div class="times" aria-hidden="true"><span>{clock(shown)}</span><span>{clock(player.clock.durationMs)}</span></div>

      <div class="controls">
        <button class="ctl" class:lit={player.shuffle} aria-pressed={player.shuffle} onclick={toggleShuffle} aria-label="Shuffle" title="Shuffle">
          <Icon name="shuffle" />
        </button>
        <button class="ctl" onclick={previousTrack} aria-label="Previous" title="Previous"><Icon name="prev" /></button>
        <button class="ctl big" onclick={togglePlay} aria-label={player.paused ? 'Play' : 'Pause'}>
          <Icon name={player.paused ? 'play' : 'pause'} size={22} />
        </button>
        <button class="ctl" onclick={skipNext} aria-label="Next" title="Next"><Icon name="next" /></button>
        <button class="ctl" class:lit={player.repeat !== 'off'} onclick={cycleRepeat} aria-label={repeatLabel} title={repeatLabel}>
          <Icon name="repeat" />
          {#if player.repeat === 'track'}<span class="one" aria-hidden="true">1</span>{/if}
        </button>
      </div>

      {#if place}
        <p class="where">
          Side {place.side.label} · song {place.index + 1} of {place.count} · {clock(place.leftMs)} left on the record
        </p>
      {/if}

      <div class="volume">
        <button class="ctl small" onclick={toggleMute} aria-label={volume.level > 0 ? 'Mute' : 'Unmute'}>
          <Icon name={volume.level > 0 ? 'volume' : 'mute'} size={18} />
        </button>
        <input
          aria-label="Volume"
          aria-valuetext="{Math.round(volume.level * 100)} percent"
          type="range"
          min="0"
          max="100"
          value={Math.round(volume.level * 100)}
          style:--at="{volume.level * 100}%"
          oninput={(e) => setVolume(Number(e.currentTarget.value) / 100)}
        />
      </div>

      <div class="upnext">
        {#if coming.song}
          <Cover src={coming.song.image} title={coming.song.name} class="cv" />
          <div>
            <div class="k">{coming.kind === 'queue' ? 'Next in queue' : 'Up next'}</div>
            <b>{coming.song.name}</b>
            <small>{coming.song.artist}</small>
          </div>
        {:else}
          <div>
            <div class="k">After this</div>
            <b>Quiet.</b>
            <small>Nothing is queued, so the room goes silent when this ends.</small>
          </div>
        {/if}
      </div>

      <div class="leave">
        <button class="pill" onclick={leave}><Icon name="back" size={16} /> Back to browsing</button>
        <button class="pill" onclick={() => toggleQueue()} aria-expanded={queue.open}><Icon name="queue" size={16} /> Queue{queue.items.length ? ` (${queue.items.length})` : ''}</button>
      </div>
      {#if player.error}<p class="err" role="alert">{player.error}</p>{/if}
    </div>
  {:else}
    <div class="empty">
      <div class="idle-deck vinyl" aria-hidden="true"></div>
      <h1>Nothing on the turntable</h1>
      <p>Pick a record to put it on.</p>
      <button class="pill" onclick={() => go({ kind: 'records' })}><Icon name="back" size={16} /> Back to browsing</button>
    </div>
  {/if}
</section>

<style>
  .listening {
    min-height: 100%;
    display: grid;
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
    align-items: center;
    gap: 4cqi;
    padding: 2cqi 2cqi 40px;
  }
  .deck {
    max-width: 720px;
    justify-self: end;
    width: 100%;
  }
  .info {
    max-width: 480px;
  }
  .kicker {
    margin: 0;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: var(--brass);
  }
  h1 {
    margin: 10px 0 4px;
    font: 600 clamp(32px, 5cqi, 58px)/1.04 var(--serif);
    letter-spacing: -0.015em;
    overflow-wrap: anywhere;
  }
  .title {
    display: flex;
    align-items: flex-start;
    gap: 10px;
  }
  .more {
    flex: none;
    margin-top: 18px;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    border: 0;
    background: #ffffff10;
    font-size: 18px;
    line-height: 1;
    cursor: pointer;
  }
  .more:hover {
    background: #ffffff1e;
  }
  .by {
    margin: 0 0 22px;
    color: var(--ink-2);
  }
  .by em {
    font: italic 22px var(--serif);
  }
  .link {
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink-2);
    cursor: pointer;
  }
  .link:hover {
    color: var(--ink);
    text-decoration: underline;
  }
  /* the side of the record, one segment per song, filled as it plays; click one to drop the needle there.
     Each segment is a 24px-tall target; the bar you see is the 6px line through its middle. */
  .side-bar {
    display: flex;
    gap: 4px;
    margin: -9px 0 5px;
  }
  .seg {
    position: relative;
    min-width: 8px;
    height: 24px;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
  }
  .seg::before {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    top: 9px;
    height: 6px;
    border-radius: 3px;
    background: linear-gradient(90deg, var(--brass) var(--fill), #ffffff1a var(--fill));
    transition: height 120ms, top 120ms;
  }
  .seg:hover::before,
  .seg:focus-visible::before {
    top: 7px;
    height: 10px;
  }
  .seg:focus-visible {
    outline-offset: 0;
    border-radius: 4px;
  }
  .seek input,
  .volume input {
    width: 100%;
    height: 18px;
    margin: 0;
    appearance: none;
    background: transparent;
    cursor: pointer;
  }
  .seek input::-webkit-slider-runnable-track,
  .volume input::-webkit-slider-runnable-track {
    height: 4px;
    border-radius: 2px;
    background: linear-gradient(90deg, var(--ink) var(--at), #ffffff22 var(--at));
  }
  .seek input::-webkit-slider-thumb,
  .volume input::-webkit-slider-thumb {
    appearance: none;
    width: 14px;
    height: 14px;
    margin-top: -5px;
    border-radius: 50%;
    background: var(--ink);
    opacity: 0;
    transition: opacity 120ms;
  }
  .seek:hover input::-webkit-slider-thumb,
  .volume:hover input::-webkit-slider-thumb,
  input:focus-visible::-webkit-slider-thumb {
    opacity: 1;
  }
  .times {
    display: flex;
    justify-content: space-between;
    font-size: 13px;
    color: var(--ink-3);
    font-variant-numeric: tabular-nums;
  }
  .controls {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin: 18px 0 10px;
    padding: 8px 14px;
    border-radius: 999px;
    background: #00000038;
    border: 1px solid #ffffff10;
  }
  .ctl {
    position: relative;
    width: 44px;
    height: 44px;
    border-radius: 50%;
    border: 0;
    display: grid;
    place-items: center;
    background: none;
    color: var(--ink-2);
    cursor: pointer;
  }
  .ctl:hover {
    color: var(--ink);
    background: #ffffff0c;
  }
  .ctl.lit {
    color: var(--brass);
  }
  .ctl.big {
    width: 60px;
    height: 60px;
    background: #00000060;
    color: var(--ink);
    box-shadow: inset 0 0 0 1px #ffffff14;
  }
  .ctl.small {
    width: 32px;
    height: 32px;
    flex: none;
  }
  .one {
    position: absolute;
    top: 6px;
    right: 6px;
    font: 700 10px/1 var(--sans);
  }
  .where {
    margin: 0 0 16px;
    font-size: 14px;
    color: var(--ink-2);
  }
  .volume {
    display: flex;
    align-items: center;
    gap: 8px;
    max-width: 240px;
    margin-bottom: 18px;
  }
  /* what comes next: a queued song, the record's next song, or the quiet */
  .upnext {
    display: flex;
    align-items: center;
    gap: 14px;
    border-top: 1px solid var(--line);
    padding-top: 14px;
    margin: 6px 0 16px;
  }
  .upnext :global(.cv) {
    width: 52px;
    height: 52px;
    flex: none;
    border-radius: 3px;
    font-size: 20px;
  }
  .upnext div {
    flex: 1;
    min-width: 0;
  }
  .upnext .k {
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--muted, var(--ink-3));
  }
  .upnext b {
    display: block;
    font-size: 16px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .upnext small {
    display: block;
    font-size: 14px;
    color: var(--muted, var(--ink-3));
  }
  .leave {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 6px;
  }
  .pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    border: 0;
    border-radius: 999px;
    padding: 10px 18px;
    background: #ffffff14;
    cursor: pointer;
    font-weight: 600;
  }
  .pill:hover:not(:disabled) {
    background: #ffffff22;
  }
  .pill:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .err {
    color: var(--danger);
  }
  .empty {
    grid-column: 1 / -1;
    justify-self: center;
    text-align: center;
    display: grid;
    justify-items: center;
    gap: 6px;
  }
  .idle-deck {
    width: 180px;
    height: 180px;
    opacity: 0.6;
    margin-bottom: 18px;
  }
  .empty h1 {
    font-size: 36px;
  }
  .empty p {
    margin: 0 0 14px;
    color: var(--ink-2);
  }
  @container (max-width: 760px) {
    .listening {
      grid-template-columns: minmax(0, 1fr);
      align-items: start;
    }
    .deck {
      justify-self: center;
      max-width: 520px;
    }
  }
</style>
