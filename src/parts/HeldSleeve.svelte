<!--
  The record in your hands: press the sleeve in full screen and it comes up from the deck, as large as the window lets it,
  and folds open. The front on the left; on the right the back, in the room's colours (the cover's own): what it's called and
  who by, its songs side by side with the needle's place under the one that plays, and the small print at the foot. A song pressed
  once is selected, twice it plays. Esc, the front or the room round it puts it back.
  Another record, taken from the right, has a Play of its own; begun, it folds shut and flies over to the deck, where it's
  the one that plays by the time it's gone from sight.
-->
<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { along } from '../lib/along';
  import { twice } from '../lib/twice';
  import { byDisc, discHeadings } from '../lib/byDisc';
  import { keepInside, stepInto } from '../lib/focus';
  import { clock, compact, lengthOf, outOn } from '../lib/format';
  import { hugeCover, pictureOf } from '../lib/imageUrl';
  import { playCounts, playsOf, type PlayCounts } from '../lib/plays';
  import { settings } from '../lib/settings.svelte';
  import { WAY_SAID, wayOf } from '../lib/shuffleMemory.svelte';
  import { sizeOf } from '../lib/title';
  import type { Album, NowPlaying, ShelfRecord, Track } from '../spotify/adapter';
  import Cover from './Cover.svelte';
  import Icon from './Icon.svelte';
  import Vinyl from './Vinyl.svelte';

  let {
    rec,
    track,
    album,
    unread = false,
    now,
    from,
    onto,
    shows,
    songs,
    oncarry,
    onplay,
    ontoggle,
    onback,
  }: {
    /** the one in your hands: the playing song's own, or another */
    rec: ShelfRecord;
    track: Track | null;
    /** its songs, once Spotify has given them */
    album: Album | null;
    /** …which it hasn't, so far */
    unread?: boolean;
    now: NowPlaying;
    /** the sleeve it comes from and goes back to */
    from: () => Element | null | undefined;
    /** another record: the place on the deck where it goes when it's begun, for a record of so many songs */
    onto?: (songs?: number) => Element | null | undefined;
    /** the cover on the deck now */
    shows?: () => string | undefined;
    /** how many songs the playing one's record has, once known */
    songs?: number;
    /** it's on its way over (true), and laid down */
    oncarry?: (on: boolean) => void;
    /** a song pressed twice, or none: the whole record */
    onplay: (uri?: string) => void;
    ontoggle: () => void;
    onback: () => void;
  } = $props();

  let el = $state<HTMLElement>();
  let front = $state<HTMLElement>();
  let list = $state<HTMLElement>();

  const isList = $derived(rec.uri.includes(':playlist:'));
  const by = $derived(!isList && album?.artists.length ? album.artists.map((a) => a.name).join(', ') : rec.by);
  /** it's what plays: a song from it is the one that's on */
  const its = $derived(isList ? now.contextUri === rec.uri : track?.album.uri === rec.uri);
  /** (a playlist can have thousands: as many as anyone reads on a sleeve) */
  const MOST = 300;
  const shown = $derived(isList ? (album?.songs ?? []).slice(0, MOST).map((s, i) => ({ ...s, disc: 1, n: i + 1 })) : (album?.songs ?? []));
  const discs = $derived(album ? byDisc(shown) : []);
  const headed = $derived(discHeadings(discs));
  const count = $derived(album?.songs.length ?? 0);
  const total = $derived((album?.songs ?? []).reduce((sum, s) => sum + s.durationMs, 0));
  const streams = $derived((album?.songs ?? []).reduce((sum, s) => sum + (s.streams ?? 0), 0));
  let plays = $state.raw<PlayCounts>(new Map());
  const heard = $derived(album?.songs.some((s) => plays.get(s.uri)) ? playsOf(album.songs, plays) : null);
  /** who else is on a song, beside whose record it is */
  const guests = (artists: { name: string }[]) => {
    const theirs = new Set(isList ? [] : (album?.artists ?? []).map((a) => a.name));
    return artists.filter((a) => !theirs.has(a.name)).map((a) => a.name).join(', ');
  };
  // one list as long as it reads well, then two side by side, printed as large as they fill the back (a guest takes a line more)
  const lines = $derived(shown.reduce((sum, s) => sum + (guests(s.artists) ? 1.45 : 1), 0) + (headed ? discs.length * 1.5 : 0));
  // (more than two columns hold: one after all, as any list that's scrolled, not a hundred down and then up again)
  const two = $derived(lines > 13 && lines <= 40);
  const size = $derived(Math.min(two ? 2.3 : 2.75, Math.max(1.75, 27.5 / Math.max(1, two ? lines / 2 : lines > 40 ? 12 : lines))));
  const huge = $derived(hugeCover(rec.imageUrl));
  let sharp = $state<string | null>(null);

  // ── up from the deck, and back to it ──
  const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
  const calm = () => !front?.animate || matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** where that sleeve is, as a move of the front from its own place */
  const placeOf = (el: Element | null | undefined, own: Element | undefined = front): string | null => {
    const a = el?.getBoundingClientRect();
    const b = own?.getBoundingClientRect();
    return a?.width && b?.width ? `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width})` : null;
  };
  let going = $state(false);
  export function back(): void {
    if (going) return;
    going = true;
    const to = calm() ? null : placeOf(from());
    if (!to) return onback();
    // (folded shut first: the back is off by the time it lands)
    const run = front!.animate([{ transform: 'none' }, { transform: to }], { duration: 420, delay: 90, easing: 'cubic-bezier(0.5, 0, 0.2, 1)', fill: 'forwards' });
    run.onfinish = run.oncancel = onback;
  }
  // ── begun: over to the deck, whose own sleeve and record stay as they are till it's laid down; then they become this one,
  // and it goes. Out of a playlist comes the album its song is on, and that is what's left lying there. ──
  const LANDS_MS = 720;
  const TURNED_MS = 2600;
  const OUT_MS = 1050;
  let landing = $state(false);
  /** the album that comes out of a playlist's sleeve */
  let inner = $state.raw<{ src: string; title: string } | null>(null);
  let card = $state<HTMLElement>();
  const same = (a: string | null | undefined, b: string | null | undefined) => !!a && !!b && pictureOf(a) === pictureOf(b);
  function begin(uri?: string): void {
    if (going) return;
    const was = track?.uri;
    const deck = onto?.(isList ? undefined : album?.songs.length);
    // (told first: the deck waits for it from the start)
    if (deck) oncarry?.(true);
    onplay(uri);
    if (!deck) return;
    going = landing = true;
    const to = calm() ? null : placeOf(deck);
    const until = (is: () => boolean, then: () => void) => {
      const t = performance.now();
      const look = () => (is() || performance.now() - t > TURNED_MS || !el ? then() : void setTimeout(look, 40));
      look();
    };
    const away = (what: Element | undefined) => {
      if (!what?.animate) return onback();
      const off = what.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' });
      off.onfinish = off.oncancel = onback;
    };
    /** the deck has it too, under this one */
    const there = () => same(shows?.(), track?.coverUrl);
    const laid = () => {
      if (!isList || !to) {
        oncarry?.(false);
        return until(() => track?.uri !== was && there(), () => away(front));
      }
      // (its record's size is waited for, so the album is laid down where the deck will have it)
      until(() => track?.uri !== was && songs !== undefined, () => void comeOut(to, there, away));
    };
    if (!to) return laid();
    // (up a little and round as it goes, as a hand would carry it)
    const [x, y, k] = /translate\((.+)px, (.+)px\) scale\((.+)\)/.exec(to)!.slice(1).map(Number) as [number, number, number];
    const mid = `translate(${x * 0.55}px, ${y * 0.45 - 60}px) scale(${1 + (k - 1) * 0.62}) rotate(-5deg)`;
    const run = front!.animate(
      [
        { transform: 'none', easing: 'cubic-bezier(0.45, 0, 0.7, 0.6)' },
        { transform: mid, offset: 0.5, easing: 'cubic-bezier(0.3, 0.45, 0.2, 1)' },
        { transform: to },
      ],
      { duration: LANDS_MS, delay: 110, fill: 'both' },
    );
    run.onfinish = run.oncancel = laid;
  }
  /** the song's album, up out of the playlist's sleeve and down onto the deck as that one is taken away */
  async function comeOut(from: string, there: () => boolean, away: (what: Element | undefined) => void): Promise<void> {
    const src = track?.coverUrl;
    if (!src || same(src, rec.imageUrl)) {
      oncarry?.(false);
      return void setTimeout(() => away(front), there() ? 0 : 400);
    }
    inner = { src, title: track!.album.name };
    await tick();
    await card?.querySelector('img')?.decode?.().catch(() => {});
    const down = placeOf(onto?.(songs), card) ?? from;
    if (!card || !front) return onback();
    card.style.visibility = 'visible';
    const up = `translateY(${-0.52 * front.getBoundingClientRect().height}px) ${from} rotate(1.5deg)`;
    card.animate([{ transform: from, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' }, { transform: up, offset: 0.5, easing: 'cubic-bezier(0.5, 0, 0.2, 1)' }, { transform: down }], { duration: OUT_MS, fill: 'both' }).onfinish = () => {
      oncarry?.(false);
      const t = performance.now();
      const look = () => (there() || performance.now() - t > TURNED_MS ? away(card) : void setTimeout(look, 40));
      look();
    };
    const off = `translate(${-0.16 * front.getBoundingClientRect().width}px, ${0.1 * front.getBoundingClientRect().height}px) ${from} rotate(-4deg)`;
    front.animate([{ transform: from, opacity: 1, easing: 'cubic-bezier(0.5, 0, 0.6, 1)' }, { transform: off, opacity: 0 }], { duration: OUT_MS * 0.42, delay: OUT_MS * 0.46, fill: 'both' });
  }
  onMount(() => {
    const start = calm() ? null : placeOf(from());
    if (start) front!.animate([{ transform: start }, { transform: 'none' }], { duration: 560, easing: EASE });
    stepInto(el!);
    const free = keepInside(el!);
    let here = true;
    void playCounts().then((p) => here && (plays = p));
    return () => ((here = false), free());
  });
  // (the playing song in sight, on a long record: the list alone is moved)
  $effect(() => {
    void track?.uri;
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
<div class="held" class:going class:landing role="group" aria-label="{rec.name}, the record" bind:this={el} onclick={around}>
  <div class="veil"></div>
  <div class="fold">
    <span class="disc"><Vinyl image={rec.imageUrl} title={rec.name} label="{by} ★ {rec.name} ★" press={settings.press} labelStyle={settings.labelStyle} spinning={its && !now.paused} glow={false} /></span>
    <section class="back" aria-label="The back of the sleeve">
      <header>
        <span class="small"><Cover src={rec.imageUrl} title={rec.name} /></span>
        <div class="who">
          <h2 title={rec.name} style:--fit={sizeOf(rec.name, 32)}>{rec.name}</h2>
          <p class="by" title={by}>{by}</p>
        </div>
        {#if onto && !its && !(album && !count)}<button class="begin" type="button" onclick={() => begin()} aria-label="Play {rec.name}" title={wayOf(rec.uri) === 'off' ? 'Play it' : `Play it, in any order: ${WAY_SAID[wayOf(rec.uri)]}`}><Icon name="play" size={20} /></button>{/if}
      </header>
      <div class="songs" class:two style:--size={size.toFixed(2)} bind:this={list}>
        {#each discs as disc (disc.number)}
          {#if headed}<h3>Disc {disc.number}<span>{lengthOf(disc.ms)}</span></h3>{/if}
          <ol aria-label={headed ? `Disc ${disc.number}` : 'Songs'}>
            {#each disc.tracks as song (song.uri + song.n)}
              {@const on = its && song.uri === (track?.songUri ?? track?.uri)}
              {@const feat = guests(song.artists)}
              <li>
                <button type="button" aria-current={on ? 'true' : undefined} aria-label={on ? (now.paused ? `Go on with ${song.name}` : `Pause ${song.name}`) : `Play ${song.name}`} title="Play {song.name}" onclick={twice(() => (on ? ontoggle() : begin(song.uri)))}>
                  <span class="n">{#if on}<Icon name={now.paused ? 'play' : 'pause'} size={13} />{:else}{song.n}{/if}</span>
                  <span class="name">{song.name}{#if feat}<small>{feat}</small>{/if}</span>
                  <span class="len">{clock(song.durationMs)}</span>
                  {#if on}<i use:along={{ positionMs: now.positionMs, durationMs: song.durationMs, paused: now.paused }}></i>{/if}
                </button>
              </li>
            {/each}
          </ol>
        {/each}
        {#if count > shown.length}<p class="more">and {(count - shown.length).toLocaleString('en')} more</p>{/if}
        {#if album && !count}<p class="more">Nothing in it yet.</p>{/if}
        {#if unread}<p class="more" role="status">Its songs couldn’t be read just now.</p>{/if}
      </div>
      <footer>
        {#if album}
          <span>{count.toLocaleString('en')} {count === 1 ? 'song' : 'songs'} · {lengthOf(total)}</span>
          {#if heard}<span title={heard.most && count > 1 ? `Most played: ${heard.most}` : undefined}>{heard.all.toLocaleString('en')} {heard.all === 1 ? 'play' : 'plays'} by you</span>{/if}
          {#if streams}<span>{compact(streams)} on Spotify</span>{/if}
          {#if album.date}<span>Out {outOn(album.date)}</span>{/if}
          {#if album.label}<span class="label" title={album.label}>{album.label}</span>{/if}
        {/if}
      </footer>
    </section>
    {#if inner}<div class="front card" bind:this={card} aria-hidden="true"><Cover src={inner.src} title={inner.title} cors /></div>{/if}
    <button class="front" type="button" bind:this={front} onclick={back} aria-label="Put the record back" title="Put it back (Esc)">
      <Cover src={rec.imageUrl} title={rec.name} cors fades />
      {#if huge && huge !== rec.imageUrl}{#key huge}<img src={huge} alt="" class:sharp={sharp === huge} onload={() => (sharp = huge)} />{/key}{/if}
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
    background: var(--nib-panel);
    border-radius: 3px 0 0 3px;
    overflow: hidden;
    transform-origin: 0 0;
    box-shadow: 0 calc(3 * var(--u)) calc(7 * var(--u)) calc(-3 * var(--u)) rgba(0, 0, 0, 0.6);
  }
  /* (an album out of a playlist: only its own shadow on it, no fold) */
  .card {
    /* (till it's on its way) */
    visibility: hidden;
    border-radius: 3px;
  }
  .front :global(:is(img, .cover)) {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  /* (no picture: the plain sleeve, parts/Cover) */
  .front :global(.nocover) {
    display: grid;
    width: 100%;
    height: 100%;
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
  .begin {
    flex: none;
    display: grid;
    place-items: center;
    width: max(44px, calc(8.4 * var(--u)));
    aspect-ratio: 1;
    padding: 0;
    border: 0;
    border-radius: var(--sk-play-r, 50%);
    corner-shape: var(--sk-play-c, round);
    background: var(--sk-play, var(--nib-brass));
    color: var(--sk-play-ink, var(--nib-on-brass));
    box-shadow: var(--sk-play-edge, none);
    transition: transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .begin:hover {
    transform: scale(1.05);
  }
  .begin:focus-visible {
    outline: 2px solid var(--nib-ink);
    outline-offset: 3px;
  }
  .begin :global(svg) {
    width: 44%;
    height: 44%;
  }
  .more {
    margin: 1em calc(1.6 * var(--u));
    font-size: max(13px, calc(1.8 * var(--u)));
    color: color-mix(in srgb, var(--nib-ink) 72%, transparent);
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
    font: var(--sk-weight, 500) calc(6.6 * var(--u) * var(--fit, 1)) / 1.08 var(--nib-display, 'Fraunces'), serif;
    letter-spacing: -0.015em;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
    /* (room for a capital Å's ring above the first line, and a g's tail under the last: the box trims both) */
    padding: 0.13em 0 0.12em;
    margin: -0.13em 0 -0.04em;
  }
  .by {
    margin: calc(0.9 * var(--u)) 0 0;
    font: var(--sk-slant, italic) 400 max(14px, calc(2.8 * var(--u))) / 1.3 var(--sk-aside, var(--nib-display, 'Fraunces')), serif;
    color: color-mix(in srgb, var(--nib-ink) 80%, transparent);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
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
    font: var(--sk-weight, 500) max(14px, calc(2.5 * var(--u))) / 1.3 var(--nib-display, 'Fraunces'), serif;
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
    border-radius: var(--sk-row-r, 7px);
    background: none;
    text-align: left;
    cursor: default;
    font-size: var(--row);
    line-height: 1.32;
  }
  li button:hover {
    background: var(--nib-glass);
  }
  li button:focus {
    background: color-mix(in srgb, var(--nib-brass) 24%, transparent);
    outline: none;
  }
  li button:focus-visible {
    outline: 2px solid var(--nib-brass);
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
  li button:not([aria-current]):hover .n {
    font-size: 0;
  }
  li button:not([aria-current]):hover .n::before {
    content: '';
    display: inline-block;
    width: calc(0.62 * var(--row));
    height: calc(0.74 * var(--row));
    background: var(--nib-ink);
    clip-path: polygon(0 0, 100% 50%, 0 100%);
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
    unicode-bidi: plaintext;
    white-space: nowrap;
  }
  .name small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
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
    unicode-bidi: plaintext;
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
