<!--
  The record in your hands: press the sleeve in full screen and it comes up from the deck, as large as the window lets it,
  and folds open. The front on the left; on the right the back, in the room's colours (the cover's own): what it's called and
  who by, its songs side by side with the needle's place under the one that plays, and the small print at the foot. A press on a
  song plays it. Esc, the front or the room round it puts it back.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { along } from '../lib/along';
  import { byDisc, discHeadings } from '../lib/byDisc';
  import { keepInside, stepInto } from '../lib/focus';
  import { clock, compact, lengthOf, outOn } from '../lib/format';
  import { hugeCover } from '../lib/imageUrl';
  import { playCounts, playsOf, type PlayCounts } from '../lib/plays';
  import { settings } from '../lib/settings.svelte';
  import type { Album, NowPlaying, Track } from '../spotify/adapter';
  import Cover from './Cover.svelte';
  import Icon from './Icon.svelte';
  import Vinyl from './Vinyl.svelte';

  let {
    track,
    album,
    now,
    from,
    onplay,
    ontoggle,
    onback,
  }: {
    track: Track;
    /** its record, once Spotify has given it */
    album: Album | null;
    now: NowPlaying;
    /** the sleeve on the deck, which it comes from and goes back to */
    from: () => Element | null | undefined;
    /** a song pressed; without one, from the start */
    onplay: (uri?: string) => void;
    ontoggle: () => void;
    onback: () => void;
  } = $props();

  let el = $state<HTMLElement>();
  let front = $state<HTMLElement>();
  let list = $state<HTMLElement>();

  const by = $derived((album?.artists.length ? album.artists : track.artists).map((a) => a.name).join(', '));
  const discs = $derived(album ? byDisc(album.songs) : []);
  const headed = $derived(discHeadings(discs));
  const count = $derived(album?.songs.length ?? 0);
  const total = $derived(discs.reduce((sum, d) => sum + d.ms, 0));
  const streams = $derived((album?.songs ?? []).reduce((sum, s) => sum + (s.streams ?? 0), 0));
  let plays = $state.raw<PlayCounts>(new Map());
  const heard = $derived(album?.songs.some((s) => plays.get(s.uri)) ? playsOf(album.songs, plays) : null);
  /** who else is on a song, beside whose record it is */
  const guests = (artists: { name: string }[]) => {
    const theirs = new Set((album?.artists ?? []).map((a) => a.name));
    return artists.filter((a) => !theirs.has(a.name)).map((a) => a.name).join(', ');
  };
  // one list as long as it reads well, then two side by side, printed as large as they fill the back (a guest takes a line more)
  const lines = $derived((album?.songs ?? []).reduce((sum, s) => sum + (guests(s.artists) ? 1.45 : 1), 0) + (headed ? discs.length * 1.5 : 0));
  const two = $derived(lines > 13);
  const size = $derived(Math.min(two ? 2.3 : 2.75, Math.max(1.75, 27.5 / Math.max(1, two ? lines / 2 : lines))));
  const huge = $derived(hugeCover(track.coverUrl));
  let sharp = $state<string | null>(null);

  // ── up from the deck, and back to it ──
  const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
  const calm = () => !front?.animate || matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** where the deck's sleeve is, as a move of the front from its own place */
  const atDeck = (): string | null => {
    const a = from()?.getBoundingClientRect();
    const b = front?.getBoundingClientRect();
    return a?.width && b?.width ? `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width})` : null;
  };
  let going = $state(false);
  export function back(): void {
    if (going) return;
    going = true;
    const to = calm() ? null : atDeck();
    if (!to) return onback();
    // (folded shut first: the back is off by the time it lands)
    const run = front!.animate([{ transform: 'none' }, { transform: to }], { duration: 420, delay: 90, easing: 'cubic-bezier(0.5, 0, 0.2, 1)', fill: 'forwards' });
    run.onfinish = run.oncancel = onback;
  }
  onMount(() => {
    const start = calm() ? null : atDeck();
    if (start) front!.animate([{ transform: start }, { transform: 'none' }], { duration: 560, easing: EASE });
    stepInto(el!);
    const free = keepInside(el!);
    let here = true;
    void playCounts().then((p) => here && (plays = p));
    return () => ((here = false), free());
  });
  // (the playing song in sight, on a long record: the list alone is moved)
  $effect(() => {
    void track.uri;
    const row = list?.querySelector<HTMLElement>('[aria-current]');
    if (!row || !list || list.scrollHeight <= list.clientHeight) return;
    const d = row.getBoundingClientRect().top - list.getBoundingClientRect().top;
    if (d < 0 || d > list.clientHeight - row.offsetHeight) list.scrollTop += d - list.clientHeight / 2;
  });
  const around = (e: MouseEvent) => {
    if (!(e.target as Element).closest('.back')) back();
  };
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (Esc and the button do the same) -->
<div class="held" class:going role="group" aria-label="{track.album.name}, the record" bind:this={el} onclick={around}>
  <div class="veil"></div>
  <div class="fold">
    <span class="disc"><Vinyl image={track.coverUrl} title={track.album.name} label="{by} ★ {track.album.name} ★" press={settings.press} labelStyle={settings.labelStyle} spinning={!now.paused} glow={false} /></span>
    <section class="back" aria-label="The back of the sleeve">
      <header>
        <span class="small"><Cover src={track.coverUrl} title={track.album.name} /></span>
        <div class="who">
          <h2 title={track.album.name}>{track.album.name}</h2>
          <p class="by" title={by}>{by}</p>
        </div>
        <button class="play" type="button" onclick={() => onplay()} title="Play the record from the start"><Icon name="play" size={16} /><span>Play</span></button>
      </header>
      <div class="songs" class:two style:--size={size.toFixed(2)} bind:this={list}>
        {#each discs as disc (disc.number)}
          {#if headed}<h3>Disc {disc.number}<span>{lengthOf(disc.ms)}</span></h3>{/if}
          <ol aria-label={headed ? `Disc ${disc.number}` : 'Songs'}>
            {#each disc.tracks as song (song.uri + song.n)}
              {@const on = song.uri === track.uri}
              {@const feat = guests(song.artists)}
              <li>
                <button type="button" aria-current={on ? 'true' : undefined} aria-label={on ? (now.paused ? `Go on with ${song.name}` : `Pause ${song.name}`) : `Play ${song.name}`} title={song.name} onclick={() => (on ? ontoggle() : onplay(song.uri))}>
                  <span class="n">{#if on}<Icon name={now.paused ? 'play' : 'pause'} size={13} />{:else}{song.n}{/if}</span>
                  <span class="name">{song.name}{#if feat}<small>{feat}</small>{/if}</span>
                  <span class="len">{clock(song.durationMs)}</span>
                  {#if on}<i use:along={{ positionMs: now.positionMs, durationMs: track.durationMs, paused: now.paused }}></i>{/if}
                </button>
              </li>
            {/each}
          </ol>
        {/each}
      </div>
      <footer>
        {#if album}
          <span>{count} {count === 1 ? 'song' : 'songs'} · {lengthOf(total)}</span>
          {#if heard}<span title={heard.most && count > 1 ? `Most played: ${heard.most}` : undefined}>{heard.all.toLocaleString('en')} {heard.all === 1 ? 'play' : 'plays'} by you</span>{/if}
          {#if streams}<span>{compact(streams)} on Spotify</span>{/if}
          {#if album.date}<span>Out {outOn(album.date)}</span>{/if}
          {#if album.label}<span class="label" title={album.label}>{album.label}</span>{/if}
        {/if}
      </footer>
    </section>
    <button class="front" type="button" bind:this={front} onclick={back} aria-label="Put the record back" title="Put it back (Esc)">
      <Cover src={track.coverUrl} title={track.album.name} cors fades />
      {#if huge && huge !== track.coverUrl}{#key huge}<img src={huge} alt="" class:sharp={sharp === huge} onload={() => (sharp = huge)} />{/key}{/if}
    </button>
  </div>
</div>

<style>
  .held {
    position: absolute;
    inset: 0;
    z-index: 7;
    display: grid;
    place-items: center;
    outline: none;
    /* the sleeve's side: two of them and the record's edge fit the width, one the height */
    --s: min(84vh, 43cqi, 1180px);
    --u: calc(var(--s) / 100);
  }
  :where(.held) button {
    font: inherit;
    color: inherit;
    cursor: pointer;
  }
  .veil {
    position: absolute;
    inset: 0;
    background: color-mix(in srgb, var(--nib-room) 97%, transparent);
    animation: in 0.45s ease both;
  }
  @keyframes in {
    from {
      opacity: 0;
    }
  }
  .fold {
    position: relative;
    display: flex;
    width: calc(var(--s) * 2);
    height: var(--s);
    /* (the record's edge past the back: the whole of it in the middle) */
    margin-right: calc(var(--s) * 0.1);
    perspective: calc(var(--s) * 3.4);
  }
  .front {
    position: absolute;
    left: 0;
    top: 0;
    width: var(--s);
    height: var(--s);
    padding: 0;
    border: 0;
    background: none;
    border-radius: 3px 0 0 3px;
    overflow: hidden;
    transform-origin: 0 0;
    box-shadow: 0 calc(3 * var(--u)) calc(7 * var(--u)) calc(-3 * var(--u)) rgba(0, 0, 0, 0.6);
  }
  .front :global(:is(img, .cover)) {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .front > img {
    position: absolute;
    inset: 0;
    opacity: 0;
    transition: opacity 0.4s;
  }
  .front > img.sharp {
    opacity: 1;
  }
  .front::after {
    content: '';
    position: absolute;
    inset: 0;
    /* fixed colour: light on the card, and the shade where it folds */
    background: linear-gradient(270deg, rgba(0, 0, 0, 0.34), rgba(0, 0, 0, 0.08) 1.6%, transparent 5%), linear-gradient(125deg, rgba(255, 255, 255, 0.12), transparent 40%);
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.07);
  }
  .disc {
    position: absolute;
    left: 118%;
    left: calc(var(--s) * 1.24);
    top: calc(var(--s) * 0.03);
    width: calc(var(--s) * 0.94);
    height: calc(var(--s) * 0.94);
    animation: slide 0.7s 0.42s cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }
  @keyframes slide {
    from {
      transform: translateX(-24%);
      opacity: 0;
    }
    30% {
      opacity: 1;
    }
  }
  .back {
    position: absolute;
    left: var(--s);
    top: 0;
    width: var(--s);
    height: var(--s);
    display: flex;
    flex-direction: column;
    padding: calc(5.4 * var(--u)) calc(5.6 * var(--u)) calc(4.4 * var(--u));
    border-radius: 0 3px 3px 0;
    /* fixed colour: the shade in the fold */
    background:
      linear-gradient(90deg, rgba(0, 0, 0, 0.3), rgba(0, 0, 0, 0.08) 1.6%, transparent 5%),
      linear-gradient(160deg, color-mix(in srgb, var(--nib-ink) 7%, transparent), transparent 46%),
      var(--nib-panel);
    box-shadow:
      inset 0 0 0 1px color-mix(in srgb, var(--nib-ink) 8%, transparent),
      0 calc(3 * var(--u)) calc(7 * var(--u)) calc(-3 * var(--u)) rgba(0, 0, 0, 0.6);
    transform-origin: 0 50%;
    backface-visibility: hidden;
    animation: unfold 0.62s 0.3s cubic-bezier(0.25, 0.75, 0.25, 1) both;
  }
  @keyframes unfold {
    from {
      transform: rotateY(-90deg);
    }
  }
  .small {
    display: none;
  }
  header {
    display: flex;
    align-items: flex-start;
    gap: calc(3 * var(--u));
  }
  .who {
    flex: 1;
    min-width: 0;
  }
  h2 {
    margin: 0;
    font: 500 calc(6.6 * var(--u)) / 1.08 'Fraunces', serif;
    letter-spacing: -0.015em;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
    padding-bottom: 0.08em;
  }
  .by {
    margin: calc(0.9 * var(--u)) 0 0;
    font: italic 400 max(14px, calc(2.8 * var(--u))) / 1.3 'Fraunces', serif;
    color: color-mix(in srgb, var(--nib-ink) 80%, transparent);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .play {
    flex: none;
    display: flex;
    align-items: center;
    gap: 7px;
    height: max(34px, calc(5.2 * var(--u)));
    padding: 0 max(14px, calc(2.3 * var(--u))) 0 max(11px, calc(1.8 * var(--u)));
    border: 0;
    border-radius: 99px;
    background: var(--nib-knob);
    color: var(--nib-on-knob);
    box-shadow: 0 0 0 1px var(--nib-knob-rim);
    font-weight: 600;
    font-size: max(13px, calc(1.9 * var(--u)));
    transition: transform 0.2s;
  }
  .play :global(svg) {
    width: 1.1em;
    height: 1.1em;
  }
  .play:hover {
    transform: scale(1.04);
  }
  .songs {
    flex: 1;
    min-height: 0;
    margin: calc(3.6 * var(--u)) calc(-1.6 * var(--u)) calc(2.4 * var(--u));
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: color-mix(in srgb, var(--nib-ink) 24%, transparent) transparent;
    --row: max(13px, calc(var(--size) * var(--less, 1) * var(--u)));
  }
  h3 {
    display: flex;
    justify-content: space-between;
    margin: calc(2 * var(--u)) calc(1.6 * var(--u)) calc(0.6 * var(--u));
    font: 500 max(14px, calc(2.5 * var(--u))) / 1.3 'Fraunces', serif;
    color: var(--nib-brass);
  }
  h3:first-child {
    margin-top: 0;
  }
  h3 span {
    font: 400 max(12px, calc(1.7 * var(--u))) / 1.9 'Manrope', sans-serif;
    color: color-mix(in srgb, var(--nib-ink) 72%, transparent);
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .two ol {
    columns: 2;
    column-gap: calc(1.6 * var(--u));
  }
  li {
    break-inside: avoid;
  }
  li button {
    position: relative;
    display: grid;
    grid-template-columns: 1.7em minmax(0, 1fr) auto;
    align-items: baseline;
    gap: 0.5em;
    width: 100%;
    padding: 0.5em calc(1.6 * var(--u));
    border: 0;
    border-radius: 7px;
    background: none;
    text-align: left;
    font-size: var(--row);
    line-height: 1.32;
  }
  li button:hover {
    background: var(--nib-glass);
  }
  li button:focus-visible {
    outline-offset: -2px;
  }
  li button[aria-current] {
    color: var(--nib-brass);
    font-weight: 600;
  }
  .n,
  .len {
    font-size: 0.86em;
    font-variant-numeric: tabular-nums;
    color: color-mix(in srgb, currentColor 72%, transparent);
  }
  .n :global(svg) {
    display: block;
    width: 0.95em;
    height: 0.95em;
    translate: -1px 0.12em;
  }
  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .name small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 0.82em;
    font-weight: 400;
    color: color-mix(in srgb, var(--nib-ink) 74%, transparent);
  }
  li i {
    position: absolute;
    left: calc(1.6 * var(--u));
    right: calc(1.6 * var(--u));
    bottom: 1px;
    height: 2px;
    border-radius: 2px;
    background: currentColor;
    transform-origin: 0 50%;
  }
  footer {
    display: flex;
    flex-wrap: wrap;
    gap: 0.2em 1.6em;
    padding-top: calc(2.2 * var(--u));
    border-top: 1px solid var(--nib-line);
    min-height: 1.5em;
    font-size: max(12px, calc(1.62 * var(--u)));
    line-height: 1.5;
    color: color-mix(in srgb, var(--nib-ink) 76%, transparent);
  }
  .label {
    margin-left: auto;
    max-width: 60%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .going {
    pointer-events: none;
  }
  .going .veil {
    animation: out 0.5s ease forwards;
  }
  .going .back {
    animation: shut 0.22s cubic-bezier(0.6, 0, 0.9, 0.5) forwards;
  }
  .going .disc {
    animation: out 0.12s forwards;
  }
  @keyframes out {
    to {
      opacity: 0;
    }
  }
  @keyframes shut {
    to {
      transform: rotateY(-90deg);
    }
  }

  /* a narrow window: the back alone, its cover small beside the name */
  @container (max-width: 1000px) {
    .held {
      --s: min(90vh, 88cqi);
      /* (the cover beside the name takes some of the height) */
      --less: 0.84;
    }
    .fold {
      width: var(--s);
      margin: 0;
    }
    .back {
      left: 0;
      border-radius: 3px;
      animation-name: in;
    }
    .front,
    .disc {
      display: none;
    }
    .small {
      display: block;
      flex: none;
      width: calc(17 * var(--u));
      aspect-ratio: 1;
      border-radius: 3px;
      overflow: hidden;
    }
    .small :global(*) {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .veil,
    .back,
    .disc {
      animation: none;
    }
  }
</style>
