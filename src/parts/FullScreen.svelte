<!--
  Nibify's full-screen player (#10), after nibify-old's Listening view: the whole window becomes the turntable. The
  sleeve and the record on the platter on the left, leaning after the mouse, the arm crossing the record as its side
  plays; the song, where it sits on its record, the controls and the volume in the middle; and the words, lit line by
  line as they're sung, on the right. Esc, ✕ or a click on the empty room closes it (lib/fullscreen.ts).
  The record is pressed as Tune the room says (#11); with a lock on, its chip shows by the kicker and next and
  previous stay inside the record (#7). Pressing the sleeve brings it in front of the turntable, and the record lifts off the
  platter into it, peeking out as on Spotify's album and playlist pages (one record, not two); pressed again, the
  sleeve goes back and the record drops onto the platter. Look (beside ✕) changes the
  record and the player here, as Settings → Look does.
-->
<script lang="ts">
  import { onDestroy, onMount, untrack } from 'svelte';
  import { byDisc, needleAt, whereOnRecord } from '../lib/byDisc';
  import { clock } from '../lib/format';
  import { lineAt } from '../lib/lyrics';
  import { tiltFor, type Tilt } from '../lib/palette';
  import { createPlayer } from '../lib/player.svelte';
  import { settings } from '../lib/settings.svelte';
  import { chipText, isOn } from '../lib/lock';
  import { locks, lockedStep } from '../lib/lock.svelte';
  import type { Album, Lyrics, Repeat, SpotifyAdapter } from '../spotify/adapter';
  import Icon from './Icon.svelte';
  import Sleeve from './Sleeve.svelte';
  import Turntable from './Turntable.svelte';
  import RecordLook from './RecordLook.svelte';

  let { spotify, tickMs = 250, onclose }: { spotify: SpotifyAdapter; tickMs?: number; onclose: () => void } = $props();

  // svelte-ignore state_referenced_locally (fixed while it's open)
  const player = createPlayer(spotify, tickMs);
  onDestroy(() => player.stop());

  const now = $derived(player.now);
  const track = $derived(now.track);
  const artist = $derived(track?.artists[0] ?? null);

  // ── the record: the playing song's album, to place the song on its disc (the needle, the bar of songs) ──
  // (asked again only when the song or the album changes: Spotify is read every tick, a new song object each time, and
  // an effect on the object would drop the answer still on its way)
  const songUri = $derived(track?.uri ?? null);
  const albumUri = $derived(track?.album.uri ?? null);
  let album = $state.raw<Album | null>(null);
  $effect(() => {
    const uri = albumUri;
    if (!uri || untrack(() => album?.uri) === uri) return;
    let current = true;
    spotify.album(uri).then(
      (a) => current && (album = a),
      () => current && (album = null),
    );
    return () => {
      current = false;
    };
  });
  const discs = $derived(album && album.uri === track?.album.uri ? byDisc(album.songs) : null);
  const place = $derived(track && discs ? whereOnRecord(discs, track.uri, now.positionMs) : null);
  const needle = $derived(place ? needleAt(place) : null);
  /** one per album and disc: another one drops onto the platter */
  const onDeck = $derived(track ? `${track.album.uri} ${place?.disc.number ?? 1}` : '');

  // ── the words ──
  type Words = { uri: string; state: 'finding' | 'none' | 'failed' } | { uri: string; state: 'here'; lyrics: Lyrics };
  let words = $state.raw<Words | null>(null);
  $effect(() => {
    if (!songUri) return;
    const t = untrack(() => track)!;
    if (untrack(() => words?.uri) === t.uri) return;
    words = { uri: t.uri, state: 'finding' };
    let current = true;
    spotify.lyrics(t).then(
      (lyrics) => current && (words = lyrics ? { uri: t.uri, state: 'here', lyrics } : { uri: t.uri, state: 'none' }),
      () => current && (words = { uri: t.uri, state: 'failed' }),
    );
    return () => {
      current = false;
    };
  });
  const lyrics = $derived(words?.state === 'here' && words.uri === track?.uri ? words.lyrics : null);
  const sung = $derived(lineAt(lyrics, now.positionMs));

  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  // the sung line stays in the middle of the words, unless you've just scrolled them yourself
  let list = $state<HTMLElement>();
  let readingUntil = 0;
  $effect(() => {
    const i = sung;
    const el = list;
    if (!el || i < 0 || Date.now() < readingUntil) return;
    const line = el.children[i] as HTMLElement | undefined;
    if (line) el.scrollTo?.({ top: line.offsetTop - el.clientHeight / 2 + line.clientHeight / 2, behavior: calm ? 'auto' : 'smooth' });
  });
  const reading = () => (readingUntil = Date.now() + 4000);

  // ── the deck leans after the mouse, 10° at most; not at all when the system asks for less motion ──
  let deck = $state<HTMLElement>();
  let pointer = $state<{ x: number; y: number } | null>(null);
  let box = { left: 0, top: 0, width: 0, height: 0 };
  const measure = () => deck && (box = deck.getBoundingClientRect());
  const tilt: Tilt = $derived(
    calm
      ? tiltFor(null, box, 0)
      : settings.tiltMode === 'static'
        ? { x: 0, y: 0, sheen: -30, live: false }
        : tiltFor(pointer, box, 10),
  );

  // ── the bar: while it's dragged it shows where it will land; Spotify seeks only when it's let go ──
  let dragging = $state<number | null>(null);
  const at = $derived(dragging ?? Math.min(now.positionMs, track?.durationMs ?? 0));
  const valueOf = (e: Event) => Number((e.currentTarget as HTMLInputElement).value);
  const act = (fn: () => void) => () => {
    fn();
    player.refresh();
  };
  const seekTo = (ms: number) => {
    spotify.seek(ms);
    readingUntil = 0;
    player.refresh();
  };
  const REPEAT_NEXT: Record<Repeat, Repeat> = { off: 'context', context: 'track', track: 'off' };
  const REPEAT_SAID: Record<Repeat, string> = { off: 'Repeat', context: 'Repeat all', track: 'Repeat one' };
  const volume = $derived(now.muted ? 0 : Math.round(now.volume * 100));

  const kicker = $derived(!track ? 'Nothing playing' : now.paused ? 'Resting on the platter' : place && place.discs > 1 ? `Now spinning · disc ${place.disc.number}` : 'Now spinning');
  const leftOn = $derived(place ? `${place.index + 1} of ${place.count} · ${Math.max(1, Math.round(place.leftMs / 60_000))} min left on this ${place.discs > 1 ? 'disc' : 'record'}` : '');

  // ── leaving: Esc (before anything else in Spotify takes it), ✕, or a click on the empty room ──
  let x = $state<HTMLButtonElement>();
  /** the Look panel is open */
  let looking = $state(false);
  /** the sleeve is in front of the turntable; toggling saves the choice */
  let front = $state(settings.sleeveFront);
  const toggleFront = () => {
    front = !front;
    settings.sleeveFront = front;
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    e.preventDefault();
    e.stopPropagation();
    // (Esc closes the Look panel first)
    if (looking) looking = false;
    else onclose();
  };
  onMount(() => {
    x?.focus();
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });
  const outside = (e: MouseEvent) => {
    if (!(e.target === e.currentTarget || (e.target as Element).classList?.contains('stage'))) return;
    if (looking) looking = false;
    else onclose();
  };
</script>

<!-- (the room itself is what a click closes; every part of it has its own keys, and Esc closes from anywhere) -->
<!-- svelte-ignore a11y_click_events_have_key_events -->
<div class="full" role="dialog" aria-modal="true" aria-label="Now playing" tabindex="-1" onclick={outside} onpointerenter={measure} onpointermove={(e) => (pointer = { x: e.clientX, y: e.clientY })} onpointerleave={() => (pointer = null)}>
  {#if track?.coverUrl}<div class="glow" style:background-image="url('{track.coverUrl}')" aria-hidden="true"></div>{/if}
  {#if looking}
    <div class="lookpanel" role="group" aria-label="The record and the player">
      <RecordLook cover={track?.coverUrl ?? null} />
    </div>
  {/if}

  <div class="stage">
    <div class="deck" bind:this={deck} style:--sh="{tilt.sheen}deg">
      <div class="rig" class:live={tilt.live} style:transform={tilt.x || tilt.y ? `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` : 'none'}>
        {#if track}
          <button class="slv" class:front={settings.sleeveFront} type="button" onclick={toggleFront} aria-pressed={settings.sleeveFront} aria-label={settings.sleeveFront ? 'Put the sleeve back beside the turntable' : 'Bring the sleeve in front of the turntable'}>
            <Sleeve image={track.coverUrl} title={track.album.name} record spinning={!now.paused} label="{artist?.name ?? ''} ★ {track.album.name} ★" press={settings.press} labelStyle={settings.labelStyle} />
          </button>
          <div class="tt">
            <Turntable
              image={track.coverUrl}
              title={track.album.name}
              label="{artist?.name ?? ''} ★ {track.album.name} ★"
              playing={!now.paused}
              press={settings.press}
              labelStyle={settings.labelStyle}
              arm={settings.arm}
              deck={settings.deck}
              empty={false}
              {needle}
              record={onDeck}
              description={now.paused ? `${track.album.name} by ${artist?.name ?? ''} on the turntable` : `${track.album.name} by ${artist?.name ?? ''}, turning on the turntable`}
            />
          </div>
        {:else}
          <div class="slv"><Sleeve image={null} title="" /></div>
          <div class="tt"><Turntable blank arm={settings.arm} deck={settings.deck} label="nibify ★ pick a record ★" description="An empty turntable" /></div>
        {/if}
      </div>
    </div>

    <div class="np">
      <div class="k"><span class="lbl">{kicker}</span>{#if isOn(locks.lock, locks.now)}<span class="lk">{chipText(locks.lock, locks.now)}</span>{/if}<span class="spacer"></span><button class="x small look" class:on={looking} type="button" onclick={() => (looking = !looking)} aria-label="Look" aria-expanded={looking} title="The record and the player"><Icon name="tune" size={18} /></button><button class="x small" type="button" bind:this={x} onclick={onclose} aria-label="Close full screen" title="Close (Esc)"><Icon name="x" size={18} /></button></div>
      {#if track}
        <h1>{track.name}</h1>
        <p class="by">{track.artists.map((a) => a.name).join(', ')}<span class="on">&nbsp;· {track.album.name}</span></p>

        {#if place}
          <div class="segs" class:many={place.count > 40} role="group" aria-label={place.discs > 1 ? `Disc ${place.disc.number}` : 'The whole record'}>
            {#each place.segments as seg, i (i)}
              <button
                type="button"
                aria-current={i === place.index ? 'true' : undefined}
                style:--f={seg.share}
                style:--p="{seg.fill * 100}%"
                onclick={() => void spotify.playAlbum(track.album.uri, seg.track.uri).then(() => player.refresh())}
                aria-label="Play {seg.track.name}"
                title={seg.track.name}
              ></button>
            {/each}
          </div>
        {/if}

        <span class="bar" style:--done="{track.durationMs ? (at / track.durationMs) * 100 : 0}%">
          <input type="range" aria-label="Seek" min="0" max={track.durationMs} step="1000" value={at} oninput={(e) => (dragging = valueOf(e))}
            onchange={(e) => {
              seekTo(valueOf(e));
              dragging = null;
            }} />
        </span>
        <span class="times" aria-hidden="true"><span>{clock(at)}</span><span>{clock(track.durationMs)}</span></span>

        <div class="pill">
          <button class="cb sm" class:sel={now.shuffle} type="button" onclick={act(() => spotify.setShuffle(!now.shuffle))} aria-label="Shuffle" aria-pressed={now.shuffle} title="Shuffle"><Icon name="shuffle" size={18} /></button>
          <button class="cb" type="button" onclick={act(() => lockedStep('previous') || spotify.previous())} aria-label="Previous"><Icon name="prev" size={20} /></button>
          <button class="cb big" type="button" onclick={act(() => spotify.togglePlay())} aria-label={now.paused ? 'Play' : 'Pause'}><Icon name={now.paused ? 'play' : 'pause'} size={22} /></button>
          <button class="cb" type="button" onclick={act(() => lockedStep('next') || spotify.next())} aria-label="Next"><Icon name="next" size={20} /></button>
          <button class="cb sm" class:sel={now.repeat !== 'off'} data-one={now.repeat === 'track'} type="button" onclick={act(() => spotify.setRepeat(REPEAT_NEXT[now.repeat]))} aria-label={REPEAT_SAID[now.repeat]} title={REPEAT_SAID[now.repeat]}><Icon name="repeat" size={18} /></button>
        </div>

        <div class="row">
          {#if leftOn}<span class="meta">{leftOn}</span>{/if}
          <span class="vol" style:--done="{volume}%">
            <button class="cb sm" type="button" onclick={act(() => spotify.toggleMute())} aria-label={now.muted ? 'Unmute' : 'Mute'} aria-pressed={now.muted}><Icon name={now.muted || now.volume === 0 ? 'mute' : 'vol'} size={18} /></button>
            <input type="range" aria-label="Volume" min="0" max="100" step="1" value={volume} oninput={(e) => {
                if (now.muted) spotify.toggleMute();
                spotify.setVolume(valueOf(e) / 100);
                player.refresh();
              }} />
          </span>
        </div>
      {:else}
        <h1>The platter is empty.</h1>
        <p class="by">Pick a record and it will spin here.</p>
      {/if}
    </div>

    <section class="words" aria-label="Lyrics" class:synced={lyrics?.synced}>
      {#if !track}
        <p class="quiet">Words will come with the music.</p>
      {:else if lyrics}
        <ol bind:this={list} onwheel={reading} ontouchmove={reading}>
          {#each lyrics.lines as line, i (i)}
            <li class:sung={i === sung} class:past={sung >= 0 && i < sung} class:pause={!line.text}>
              {#if lyrics.synced}
                <button type="button" onclick={() => seekTo(line.ms)} aria-current={i === sung ? 'true' : undefined}>{line.text || '♪'}</button>
              {:else}
                {line.text || ' '}
              {/if}
            </li>
          {/each}
        </ol>
        {#if lyrics.provider}<p class="credit">Lyrics by {lyrics.provider}</p>{/if}
      {:else if words?.state === 'finding'}
        <p class="quiet" aria-live="polite">Finding the words…</p>
      {:else}
        <div class="quiet" aria-live="polite">
          <svg class="groove" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" /><circle cx="32" cy="32" r="22" /><circle cx="32" cy="32" r="14" /><circle cx="32" cy="32" r="3" /></svg>
          {#if words?.state === 'failed'}
            <b>The words didn't come through.</b>
            <span>Spotify couldn't be asked for them just now. The music is still here.</span>
          {:else}
            <b>No words on this one.</b>
            <span>Just the groove. Lean back and listen.</span>
          {/if}
        </div>
      {/if}
    </section>
  </div>
</div>

<style>
  /* the whole window: the room's paint, held a little darker, the cover's colours glowing behind the deck */
  .full {
    position: fixed;
    inset: 0;
    z-index: 9000;
    overflow: hidden;
    color: var(--nib-ink);
    background:
      radial-gradient(120% 90% at 25% 40%, transparent, color-mix(in srgb, var(--nib-shade) 55%, transparent)),
      var(--nib-paint, var(--nib-room));
    font: 16px/1.5 'Manrope', system-ui, sans-serif;
    -webkit-font-smoothing: antialiased;
    container-type: inline-size;
    animation: rise 0.5s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .full :global(*) {
    box-sizing: border-box;
  }
  .full button {
    font: inherit;
    color: inherit;
    cursor: pointer;
  }
  @keyframes rise {
    from {
      opacity: 0;
      transform: scale(1.02);
    }
  }
  /* closing: the room sinks back into Spotify, the record and the words drifting down a little ahead of it */
  :global(.nib-leaving) > .full {
    animation: sink 0.38s cubic-bezier(0.4, 0, 0.7, 0.2) forwards;
    pointer-events: none;
  }
  :global(.nib-leaving) > .full .stage {
    animation: drift 0.38s cubic-bezier(0.4, 0, 0.7, 0.2) forwards;
  }
  @keyframes sink {
    to {
      opacity: 0;
      transform: scale(1.02);
    }
  }
  @keyframes drift {
    to {
      transform: translateY(14px) scale(0.985);
    }
  }
  .glow {
    position: absolute;
    left: -10%;
    top: -10%;
    width: 70%;
    height: 120%;
    background-size: cover;
    background-position: center;
    filter: blur(90px) saturate(1.3);
    opacity: 0.28;
    pointer-events: none;
    transition: background-image 1s;
  }
  .x.small.look {
    margin-left: 8px;
  }
  .x.small.look.on {
    background: var(--nib-cream);
    color: var(--nib-on-cream);
    border-color: var(--nib-cream);
  }
  .lookpanel {
    position: absolute;
    top: 48px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 5;
    width: min(380px, calc(100% - 44px));
    max-height: calc(100% - 100px);
    overflow: auto;
    padding: 14px 16px;
    border-radius: 14px;
    border: 1px solid var(--nib-line);
    background: var(--nib-glass);
    backdrop-filter: blur(24px) saturate(1.2);
    color: var(--nib-ink);
    box-shadow: 0 18px 40px rgba(0, 0, 0, 0.3);
    display: grid;
    gap: 12px;
  }
  .x {
    position: absolute;
    top: 22px;
    right: 22px;
    z-index: 2;
    width: 40px;
    height: 40px;
    border: 0;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--nib-glass);
    color: var(--nib-ink);
    backdrop-filter: blur(8px);
  }
  .x:hover {
    background: color-mix(in srgb, var(--nib-ink) 16%, transparent);
  }
  .x.small {
    position: static;
    width: auto;
    height: auto;
    margin-left: 12px;
    padding: 3px 9px;
    border: 1px solid var(--nib-brass);
    border-radius: 999px;
    background: none;
    backdrop-filter: none;
    color: var(--nib-brass);
    font-size: 12px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .x.small:hover {
    background: color-mix(in srgb, var(--nib-brass) 16%, transparent);
  }

  /* three parts side by side on a wide screen; the words go under the song on a narrower one */
  .stage {
    position: relative;
    height: 100%;
    display: grid;
    grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr) minmax(0, 0.95fr);
    grid-template-areas: 'deck np words';
    gap: clamp(20px, 3vw, 56px);
    align-items: center;
    padding: clamp(28px, 5vh, 64px) clamp(24px, 4vw, 72px);
  }
  @container (max-width: 1180px) {
    .stage {
      grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
      grid-template-rows: auto minmax(0, 1fr);
      grid-template-areas: 'deck np' 'deck words';
      align-items: start;
    }
    .deck {
      align-self: center;
    }
  }
  @container (max-width: 760px) {
    .stage {
      grid-template-columns: 1fr;
      grid-template-rows: auto auto minmax(0, 1fr);
      grid-template-areas: 'deck' 'np' 'words';
      overflow: auto;
    }
    .deck {
      max-width: 420px;
      margin: 0 auto;
    }
  }

  /* nibify-old's deck: the sleeve leaning on the turntable, the whole rig tilting after the mouse */
  .deck {
    grid-area: deck;
    position: relative;
    width: 100%;
    max-width: 700px;
    aspect-ratio: 1.42;
    perspective: 1400px;
    justify-self: center;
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
    z-index: 2;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
    /* beside the turntable, its record is in it; in front, it peeks out as on Spotify's album and playlist pages */
    --out: 0;
    transition: transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .slv:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 4px;
  }
  /* pressed: the sleeve comes in front of the turntable, over its record, record stays in */
  .slv.front {
    z-index: 4;
    transform: translate3d(8%, -2%, 60px) scale(1.04);
    --out: 0;
  }
  @media (prefers-reduced-motion: reduce) {
    .slv {
      transition: none;
    }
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

  /* the song */
  .np {
    grid-area: np;
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-width: 0;
  }
  .k {
    font: 700 12px 'Manrope', sans-serif;
    letter-spacing: 0.22em;
    text-transform: uppercase;
    color: var(--nib-brass);
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
  }
  .spacer {
    flex: 1;
  }
  .lk {
    margin-left: 12px;
    padding: 3px 9px;
    border: 1px solid var(--nib-brass);
    border-radius: 999px;
    letter-spacing: 0.06em;
    text-transform: none;
    font-variant-numeric: tabular-nums;
  }
  h1 {
    font: 500 clamp(32px, 3.6vw, 58px)/1.02 'Fraunces', serif;
    letter-spacing: -0.02em;
    margin: 0;
    overflow-wrap: anywhere;
  }
  .by {
    font: italic 400 20px/1.3 'Fraunces', serif;
    color: var(--nib-muted);
    margin: -4px 0 4px;
  }
  .by .on {
    opacity: 0.7;
  }
  /* the record (this disc), one segment per song, filled as it plays; each drops the needle on its song */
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
    background: linear-gradient(90deg, var(--nib-brass) var(--p), color-mix(in srgb, var(--nib-ink) 13%, transparent) var(--p));
    transition: inset 120ms;
  }
  .segs.many {
    gap: 1px;
  }
  .segs.many button {
    min-width: 1px;
  }
  .segs button:hover::before,
  .segs button:focus-visible::before {
    inset: 7px 0;
  }
  /* the seek bar and the volume, drawn as the sidebar's */
  .bar,
  .vol input {
    display: block;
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
    background: linear-gradient(90deg, var(--nib-cream) var(--done), color-mix(in srgb, var(--nib-ink) 14%, transparent) var(--done));
  }
  .bar input::-webkit-slider-thumb,
  .vol input::-webkit-slider-thumb {
    appearance: none;
    width: 14px;
    height: 14px;
    margin-top: -5px;
    border-radius: 50%;
    background: var(--nib-cream);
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
    color: var(--nib-muted);
    font-variant-numeric: tabular-nums;
    margin-top: -10px;
  }
  .pill {
    display: flex;
    align-items: center;
    gap: 6px;
    align-self: flex-start;
    padding: 8px 12px;
    border-radius: 999px;
    background: linear-gradient(180deg, color-mix(in srgb, var(--nib-ink) 9%, transparent), color-mix(in srgb, var(--nib-ink) 4%, transparent));
    border: 1px solid color-mix(in srgb, var(--nib-ink) 8%, transparent);
    box-shadow: 0 14px 30px -14px rgba(0, 0, 0, 0.7);
  }
  .cb {
    width: 42px;
    height: 42px;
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
    /* fixed colour: the play knob, dark in any room (as the sidebar's) */
    width: 54px;
    height: 54px;
    background: radial-gradient(circle at 50% 35%, #3a332e, #1d1916);
    color: #f3ece1;
    box-shadow:
      0 0 0 1px rgba(255, 240, 220, 0.1),
      0 8px 22px -6px rgba(0, 0, 0, 0.8),
      0 0 26px -6px color-mix(in srgb, var(--nib-amb) 60%, transparent);
  }
  .cb.sm {
    width: 36px;
    height: 36px;
    color: var(--nib-muted);
  }
  .cb.sm:hover,
  .cb.sel {
    color: var(--nib-brass);
  }
  .cb.sel::after {
    content: '';
    position: absolute;
    bottom: 1px;
    left: 50%;
    width: 4px;
    height: 4px;
    margin-left: -2px;
    border-radius: 50%;
    background: currentColor;
  }
  .cb[data-one='true']::before {
    content: '1';
    position: absolute;
    top: 5px;
    right: 6px;
    font: 700 9px 'Manrope', sans-serif;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 10px 18px;
    align-items: center;
  }
  .meta {
    font-size: 13px;
    color: var(--nib-muted);
  }
  .vol {
    flex: 1 1 150px;
    max-width: 220px;
    display: flex;
    align-items: center;
    gap: 6px;
  }

  /* the words: a column that fades out at its ends, the sung line large and bright, the ones gone by dimmer */
  .words {
    grid-area: words;
    position: relative;
    align-self: stretch;
    min-height: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 40% 0;
    max-height: 100%;
    overflow-y: auto;
    scrollbar-width: none;
    mask-image: linear-gradient(transparent, currentColor 22%, currentColor 78%, transparent);
    font: 500 clamp(18px, 1.6vw, 24px) / 1.35 'Fraunces', serif;
  }
  ol::-webkit-scrollbar {
    display: none;
  }
  li {
    margin: 0 0 0.55em;
    color: var(--nib-ink);
    white-space: pre-wrap;
  }
  .synced li {
    color: color-mix(in srgb, var(--nib-ink) 42%, transparent);
    transition:
      color 0.4s,
      transform 0.4s;
    transform-origin: left center;
  }
  .synced li.past {
    color: color-mix(in srgb, var(--nib-ink) 26%, transparent);
  }
  .synced li.sung {
    color: var(--nib-ink);
    transform: scale(1.06);
    text-shadow: 0 0 24px color-mix(in srgb, var(--nib-amb) 50%, transparent);
  }
  li button {
    all: unset;
    cursor: pointer;
    border-radius: 6px;
  }
  li button:hover {
    color: var(--nib-ink);
  }
  li button:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 3px;
  }
  .credit {
    margin: 8px 0 0;
    font-size: 12px;
    letter-spacing: 0.06em;
    color: var(--nib-muted);
  }
  .quiet {
    display: grid;
    justify-items: start;
    gap: 6px;
    margin: 0;
    color: var(--nib-muted);
    font-size: 15px;
  }
  .quiet b {
    font: italic 500 24px/1.2 'Fraunces', serif;
    color: var(--nib-ink);
  }
  .groove {
    width: 56px;
    height: 56px;
    margin-bottom: 6px;
    fill: none;
    stroke: color-mix(in srgb, var(--nib-ink) 22%, transparent);
    stroke-width: 1.2;
    animation: turn 6s linear infinite;
  }
  @keyframes turn {
    to {
      transform: rotate(360deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .full,
    .groove,
    :global(.nib-leaving) > .full,
    :global(.nib-leaving) > .full .stage {
      animation: none;
    }
    .synced li {
      transition: none;
    }
  }
</style>
