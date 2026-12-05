<script lang="ts">
  // Listening: the whole window becomes the turntable (the draft's stage). The record, its jacket and the arm on
  // the left, leaning after the mouse; the song, where it sits on its side of the record, the controls, the
  // volume and what plays next on the right.
  import type { Track } from '@shared/types'
  import Icon from '../parts/Icon.svelte'
  import Cover from '../parts/Cover.svelte'
  import Turntable from '../parts/Turntable.svelte'
  import { back, go, nav } from '../lib/nav.svelte'
  import { tracksFor } from '../lib/library.svelte'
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
  import { BLANK_RECORD, tiltFor, type Palette, type Tilt } from '../lib/palette'
  import { coverPalette } from '../lib/coverColours'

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

  // the record is pressed in the cover's colours
  let palette = $state.raw<Palette>(BLANK_RECORD)
  $effect(() => {
    const url = player.track?.image
    if (!url) {
      palette = BLANK_RECORD
      return
    }
    let current = true
    void coverPalette(url).then((p) => {
      if (current) palette = p ?? BLANK_RECORD
    })
    return () => {
      current = false
    }
  })

  // the room's glow takes the record's colour while it plays (the draft's setAmb); app.css's amber otherwise
  $effect(() => {
    const root = document.documentElement.style
    if (player.track) root.setProperty('--amb', palette[1])
    else root.removeProperty('--amb')
    return () => root.removeProperty('--amb')
  })

  // the deck leans after the mouse, 10° at most; not at all when the system asks for less motion
  let still = $state(matchMedia('(prefers-reduced-motion: reduce)').matches)
  $effect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)')
    const change = (): void => {
      still = mq.matches
    }
    mq.addEventListener('change', change)
    return () => mq.removeEventListener('change', change)
  })
  let stage = $state<HTMLElement>()
  let deck = $state<HTMLElement>()
  let pointer = $state<{ x: number; y: number } | null>(null)
  $effect(() => {
    const el = stage
    if (!el) return
    const enter = (): void => measure()
    const move = (e: PointerEvent): void => {
      pointer = { x: e.clientX, y: e.clientY }
    }
    const leave = (): void => {
      pointer = null
    }
    el.addEventListener('pointerenter', enter)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    return () => {
      el.removeEventListener('pointerenter', enter)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
    }
  })
  // where the deck is, measured when it changes size and when the mouse comes in (not on every move)
  let box = { left: 0, top: 0, width: 0, height: 0 }
  const measure = (): void => {
    if (deck) box = deck.getBoundingClientRect()
  }
  $effect(() => {
    const el = deck
    if (!el) return
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  })
  const tilt: Tilt = $derived(tiltFor(pointer, box, still ? 0 : 10))

  // dragging the seek bar shows where you'll land; letting go seeks there
  let scrubbing = $state<number | null>(null)
  const shown = $derived(scrubbing ?? position)
  // a new song ends any drag that was under way (it was about the old one)
  $effect(() => {
    void player.track?.uri
    scrubbing = null
  })

  /** let go of the seek bar: seek where it was dragged to. Pointer up, cancel, blur and change all end a drag
      (Chromium fires no change when you let go on the value you started from), and only the first one seeks. */
  function letGo(): void {
    if (scrubbing === null) return
    const ms = scrubbing
    scrubbing = null
    seek(ms)
    now = performance.now()
  }

  // the bottom line: a queued song, else the record's next song, else quiet
  const coming = $derived(upNext(queue.items[0] ?? null, player.nextUp))

  const repeatLabel = $derived({ off: 'Repeat: off', context: 'Repeat: the whole record', track: 'Repeat: this song' }[player.repeat])

  function leave(): void {
    if (nav.canBack) back()
    else go({ kind: 'records' })
  }
</script>

<section class="stage" bind:this={stage}>
  <div class="deck" bind:this={deck} style:--sh="{tilt.sheen}deg">
    <div class="rig" class:live={tilt.live} style:transform={tilt.x || tilt.y ? `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` : 'none'}>
      {#if player.track}
        <div class="slv"><Cover src={player.track.image} title={player.track.album} cors /></div>
        <div class="tt">
          <Turntable
            image={player.track.image}
            title={player.track.album}
            label="{player.track.artist} ★ {player.track.album} ★"
            {palette}
            playing={!player.paused}
            {sideProgress}
            description={player.paused ? `${player.track.album} by ${player.track.artist} on the turntable` : `${player.track.album} by ${player.track.artist}, turning on the turntable`}
          />
        </div>
      {:else}
        <div class="slv" style:background="#1d1916"></div>
        <div class="tt"><Turntable blank label="nibify ★ pick a record ★" description="An empty turntable" /></div>
      {/if}
    </div>
  </div>

  {#if player.track}
    <div class="np">
      <div class="k">{player.paused ? 'Paused' : 'Now playing'}</div>
      <div class="title">
        <h1>{player.track.name}</h1>
        <button class="more" onclick={(e) => player.track && openMenu(playingSong(player.track), e)} aria-label="More options for {player.track.name}"><Icon name="dots" /></button>
      </div>
      <p class="by">{player.track.artist}</p>

      {#if place}
        <div class="segs" role="group" aria-label="Side {place.side.label}" title="Side {place.side.label} of the record">
          {#each place.segments as seg, i (i)}
            <button
              aria-current={i === place.index ? 'true' : undefined}
              style:--f={seg.share}
              style:--p="{seg.fill * 100}%"
              onclick={() => playRecord(player.track!.albumUri, seg.track.uri)}
              aria-label="Play {seg.track.name}"
              title={seg.track.name}
            ></button>
          {/each}
        </div>
      {/if}

      <label class="bar">
        <span class="visually-hidden">Position in the song</span>
        <input
          type="range"
          min="0"
          max={Math.max(1, player.clock.durationMs)}
          step="1000"
          value={shown}
          aria-valuetext="{clock(shown)} of {clock(player.clock.durationMs)}"
          style:--p="{player.clock.durationMs ? (shown / player.clock.durationMs) * 100 : 0}%"
          oninput={(e) => (scrubbing = Number(e.currentTarget.value))}
          onchange={letGo}
          onpointerup={letGo}
          onpointercancel={letGo}
          onblur={letGo}
        />
      </label>
      <div class="times" aria-hidden="true"><span>{clock(shown)}</span><span>{clock(player.clock.durationMs)}</span></div>

      <div class="pill">
        <button class="cb" class:sel={player.shuffle} aria-pressed={player.shuffle} onclick={toggleShuffle} aria-label="Shuffle" title="Shuffle">
          <Icon name="shuffle" />
        </button>
        <button class="cb" onclick={previousTrack} aria-label="Previous" title="Previous"><Icon name="prev" /></button>
        <button class="cb big" onclick={togglePlay} aria-label={player.paused ? 'Play' : 'Pause'}>
          <Icon name={player.paused ? 'play' : 'pause'} size={22} />
        </button>
        <button class="cb" onclick={skipNext} aria-label="Next" title="Next"><Icon name="next" /></button>
        <button class="cb" class:sel={player.repeat !== 'off'} data-one={player.repeat === 'track'} onclick={cycleRepeat} aria-label={repeatLabel} title={repeatLabel}>
          <Icon name="repeat" />
        </button>
      </div>

      <div class="lockrow">
        {#if place}
          <span class="meta">Side {place.side.label} · song {place.index + 1} of {place.count} · {clock(place.leftMs)} left on the record</span>
        {/if}
        <div class="vol">
          <button class="cb small" onclick={toggleMute} aria-label={volume.level > 0 ? 'Mute' : 'Unmute'}>
            <Icon name={volume.level > 0 ? 'vol' : 'mute'} size={18} />
          </button>
          <input
            aria-label="Volume"
            aria-valuetext="{Math.round(volume.level * 100)} percent"
            type="range"
            min="0"
            max="100"
            value={Math.round(volume.level * 100)}
            style:--p="{volume.level * 100}%"
            oninput={(e) => setVolume(Number(e.currentTarget.value) / 100)}
          />
        </div>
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
        <button class="btn" onclick={leave}><span aria-hidden="true">←</span> Back to browsing</button>
        <button class="btn" onclick={() => toggleQueue()} aria-expanded={queue.open}><Icon name="queue" size={16} /> Queue{queue.items.length ? ` (${queue.items.length})` : ''}</button>
      </div>
      {#if player.error}<p class="err" role="alert">{player.error}</p>{/if}
    </div>
  {:else}
    <div class="np">
      <div class="k">Nothing playing</div>
      <h1>The platter is empty.</h1>
      <p class="by">Pull a record from a crate.</p>
      <div><button class="btn pri" onclick={() => go({ kind: 'records' })}>Go to your library</button></div>
    </div>
  {/if}
</section>

<style>
  /* the draft's stage, deck and now-playing column, as they are */
  .stage {
    display: grid;
    grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
    gap: clamp(20px, 3vw, 48px);
    align-items: center;
    min-height: 100%;
    padding: 8px 0;
    /* (the arm and the leaning deck reach past the column; never a sideways scroll for it) */
    overflow-x: clip;
  }
  .deck {
    position: relative;
    width: 100%;
    max-width: 640px;
    aspect-ratio: 1.42;
    perspective: 1400px;
    --sh: -30deg;
  }
  .rig {
    position: absolute;
    inset: 0;
    transform-style: preserve-3d;
    transition: transform 0.7s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .rig.live {
    transition: transform 0.15s ease-out;
  }
  .slv {
    position: absolute;
    left: 0;
    top: 6%;
    width: 62%;
    aspect-ratio: 1;
    z-index: 2;
    border-radius: 10px;
    overflow: hidden;
    box-shadow: 0 24px 50px -16px rgba(0, 0, 0, 0.8);
  }
  .slv :global(.cover) {
    width: 100%;
    height: 100%;
    display: block;
    font-size: 120px;
  }
  .tt {
    position: absolute;
    left: 31%;
    top: -2%;
    width: 72%;
    height: 104%;
    z-index: 3;
    overflow: visible;
    transform-style: preserve-3d;
    display: flex;
    align-items: center;
  }
  .np {
    display: flex;
    flex-direction: column;
    gap: 14px;
    max-width: 520px;
  }
  .k {
    font: 700 13px 'Manrope', sans-serif;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    color: var(--brass);
  }
  h1 {
    font: 500 clamp(34px, 4vw, 56px)/1.02 'Fraunces', serif;
    letter-spacing: -0.02em;
    margin: 0;
    overflow-wrap: anywhere;
  }
  .by {
    font: italic 400 22px 'Fraunces', serif;
    color: var(--muted);
    margin: -6px 0 4px;
  }
  .title {
    display: flex;
    align-items: flex-start;
    gap: 10px;
  }
  .more {
    flex: none;
    margin-top: 10px;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    border: 0;
    display: grid;
    place-items: center;
    background: var(--glass);
    color: var(--muted);
  }
  .more:hover {
    background: var(--glass2);
    color: var(--ink);
  }
  /* the side of the record, one segment per song, filled as it plays (the draft's .segs); each is a button that
     drops the needle on that song: a 24px-tall target round the 6px bar you see */
  .segs {
    display: flex;
    gap: 3px;
    margin: -9px 0;
  }
  .segs button {
    position: relative;
    flex: var(--f);
    min-width: 6px;
    height: 24px;
    padding: 0;
    border: 0;
    background: none;
  }
  .segs button::before {
    content: '';
    position: absolute;
    inset: 9px 0;
    border-radius: 3px;
    background: linear-gradient(90deg, var(--brass) var(--p), rgba(255, 240, 220, 0.13) var(--p));
    transition: inset 120ms;
  }
  .segs button:hover::before,
  .segs button:focus-visible::before {
    inset: 7px 0;
  }
  .segs button:focus-visible {
    outline-offset: 0;
    border-radius: 4px;
  }
  /* the seek bar is a real slider, drawn as the draft's .bar: 4px, a cream fill */
  .bar {
    display: block;
    margin: -7px 0;
  }
  .bar input,
  .vol input {
    display: block;
    width: 100%;
    height: 18px;
    margin: 0;
    appearance: none;
    background: transparent;
    cursor: pointer;
  }
  .bar input::-webkit-slider-runnable-track,
  .vol input::-webkit-slider-runnable-track {
    height: 4px;
    border-radius: 4px;
    background: linear-gradient(90deg, var(--cream) var(--p), rgba(255, 240, 220, 0.14) var(--p));
  }
  .bar input::-webkit-slider-thumb,
  .vol input::-webkit-slider-thumb {
    appearance: none;
    width: 14px;
    height: 14px;
    margin-top: -5px;
    border-radius: 50%;
    background: var(--cream);
    opacity: 0;
    transition: opacity 120ms;
  }
  .bar:hover input::-webkit-slider-thumb,
  .vol:hover input::-webkit-slider-thumb,
  input:focus-visible::-webkit-slider-thumb {
    opacity: 1;
  }
  .times {
    display: flex;
    justify-content: space-between;
    font-size: 13px;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
    margin-top: -6px;
  }
  .pill {
    display: flex;
    align-items: center;
    gap: 6px;
    background: linear-gradient(180deg, rgba(255, 245, 230, 0.09), rgba(255, 245, 230, 0.04));
    border: 1px solid rgba(255, 240, 220, 0.08);
    border-radius: 999px;
    padding: 8px 12px;
    align-self: flex-start;
    box-shadow: 0 14px 30px -14px rgba(0, 0, 0, 0.7);
  }
  .lockrow {
    display: flex;
    gap: 12px 18px;
    align-items: center;
    flex-wrap: wrap;
  }
  .meta {
    font-size: 13px;
    color: var(--muted);
    display: flex;
    gap: 14px;
    flex-wrap: wrap;
  }
  /* the volume (nibify's own): the draft's rail .vol */
  .vol {
    flex: 1 1 160px;
    max-width: 220px;
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--muted);
  }
  .cb.small {
    width: 32px;
    height: 32px;
    flex: none;
    color: var(--muted);
  }
  .cb.small :global(svg) {
    width: 18px;
    height: 18px;
  }
  .upnext {
    display: flex;
    align-items: center;
    gap: 14px;
    border-top: 1px solid var(--line);
    padding-top: 14px;
    margin-top: 6px;
  }
  .upnext :global(.cv) {
    width: 52px;
    height: 52px;
    flex: none;
    border-radius: 6px;
    overflow: hidden;
    box-shadow: 0 10px 24px -10px rgba(0, 0, 0, 0.7);
    font-size: 20px;
  }
  .upnext div {
    flex: 1;
    min-width: 0;
  }
  .upnext .k {
    letter-spacing: 0.16em;
    font-size: 12px;
    color: var(--muted);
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
    color: var(--muted);
  }
  .leave {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
  }
  .err {
    color: var(--danger);
    margin: 0;
  }
  @container (max-width: 760px) {
    .stage {
      grid-template-columns: 1fr;
    }
    .deck {
      max-width: 440px;
      margin: 0 auto;
    }
  }
</style>
