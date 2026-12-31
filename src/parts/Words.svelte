<!--
  The words, lit line by line as they're sung: a column that fades out at its ends, the sung line large and bright
  and kept in the middle (unless you've just scrolled them yourself), the ones gone by dimmer; a synced line pressed
  seeks to it. The full-screen player's words, and, smaller, the Lyrics preview of Spotify's Now Playing panel in
  modified Spotify.
-->
<script lang="ts">
  import { isDj, isTalk } from '../lib/talk';
  import { untrack, type Snippet } from 'svelte';
  import { afterLayout } from '../lib/afterLayout';
  import { lineAt } from '../lib/lyrics';
  import type { Lyrics, SpotifyAdapter, Track } from '../spotify/adapter';
  import { patiently, type Patient } from '../lib/patient';

  let {
    spotify,
    track,
    positionMs,
    paused = false,
    onseek,
    small = false,
    onanswer,
    instead,
  }: {
    spotify: SpotifyAdapter;
    track: Track | null;
    positionMs: number;
    /** the little record by a song without words rests too */
    paused?: boolean;
    /** a synced line was pressed: seek to it */
    onseek: (ms: number) => void;
    /** the Now Playing panel's size */
    small?: boolean;
    /** Spotify has said (or couldn't be asked) whether this song has words */
    onanswer?: (uri: string, has: boolean) => void;
    /** shown under the note when the song has no words */
    instead?: Snippet;
  } = $props();

  // (asked again only when the song changes)
  type Found = { uri: string; state: 'finding' | 'none' | 'failed' } | { uri: string; state: 'here'; lyrics: Lyrics };
  let words = $state.raw<Found | null>(null);
  let asking: Patient | undefined;
  const again = () => {
    if (words?.state !== 'failed') return;
    words = { uri: words.uri, state: 'finding' };
    asking?.again();
  };
  const songUri = $derived(track?.uri ?? null);
  $effect(() => {
    if (!songUri) return;
    const t = untrack(() => track)!;
    if (isTalk(t)) return void (words = { uri: t.uri, state: 'none' });
    // (found, or none: kept. Still being looked for, the song was gone for a moment and the asking stopped with it: anew)
    const had = untrack(() => words);
    if (had?.uri === t.uri && (had.state === 'here' || had.state === 'none')) return;
    words = { uri: t.uri, state: 'finding' };
    asking = patiently(() => spotify.lyrics(t), {
      got: (lyrics) => (words = lyrics ? { uri: t.uri, state: 'here', lyrics } : { uri: t.uri, state: 'none' }),
      failed: () => (words = { uri: t.uri, state: 'failed' }),
    });
    return asking.stop;
  });
  const lyrics = $derived(words?.state === 'here' && words.uri === track?.uri ? words.lyrics : null);
  const sung = $derived(lineAt(lyrics, positionMs));
  // (the panel: the song before's stay, out of sight, while this one's are found. The card shrank to a line and grew
  // back at every song, and all under it with it.)
  let before = $state.raw<Lyrics | null>(null);
  $effect(() => {
    if (lyrics) before = lyrics;
    else if (words && words.state !== 'finding') before = null;
  });
  const drawn = $derived(lyrics ?? (small && track && (words?.state === 'finding' || words?.uri !== track.uri) ? before : null));
  $effect(() => {
    const w = words;
    if (w && w.state !== 'finding') untrack(() => onanswer?.(w.uri, w.state === 'here'));
  });

  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let list = $state<HTMLElement>();
  let readingUntil = 0;
  /** the list that's at its sung line already: the first time it's just there, it doesn't run down from the top */
  let placed: HTMLElement | null = null;
  $effect(() => {
    const i = sung;
    const el = list;
    if (!lyrics) placed = null;
    if (!el || (i < 0 && (!lyrics || placed === el))) return;
    return afterLayout(el, () => {
      if (i < 0) return void (el.scrollTop = 0);
      if (Date.now() < readingUntil) return;
      const line = el.children[i] as HTMLElement | undefined;
      if (line) el.scrollTo?.({ top: line.offsetTop - el.clientHeight / 2 + line.clientHeight / 2, behavior: calm || placed !== el ? 'auto' : 'smooth' });
      placed = el;
    });
  });
  const reading = () => (readingUntil = Date.now() + 4000);
  /** gone to with the keyboard: in the middle, not in the faded ends, and it stays there a while as if scrolled to */
  const reached = (e: FocusEvent) => {
    const button = e.target as HTMLElement;
    const line = button.closest('li');
    if (!list || !line || !button.matches(':focus-visible')) return;
    reading();
    list.scrollTo?.({ top: line.offsetTop - list.clientHeight / 2 + line.clientHeight / 2, behavior: calm ? 'auto' : 'smooth' });
  };
  const seek = (ms: number) => {
    readingUntil = 0;
    onseek(ms);
  };
</script>

<!-- (the network's back: they're asked for by themselves) -->
<svelte:window ononline={again} />

<div class="words" class:small class:synced={lyrics?.synced}>
  {#if !track}
    <p class="quiet">Words will come with the music.</p>
  {:else if drawn}
    <ol bind:this={list} class:going={!lyrics} inert={!lyrics} onwheel={reading} ontouchmove={reading} onfocusin={reached}>
      {#each drawn.lines as line, i (i)}
        <li class:sung={i === sung} class:past={sung >= 0 && i < sung} class:pause={!line.text}>
          {#if drawn.synced}
            <button type="button" onclick={() => seek(line.ms)} aria-current={i === sung ? 'true' : undefined}>{line.text || '♪'}</button>
          {:else}
            {line.text || ' '}
          {/if}
        </li>
      {/each}
    </ol>
    {#if drawn.provider}<p class="credit" class:going={!lyrics}>Lyrics by {drawn.provider}</p>{/if}
    {#if !lyrics}<p class="quiet late" aria-live="polite">Finding the words…</p>{/if}
  {:else if words?.state === 'finding'}
    <p class="quiet" aria-live="polite">Finding the words…</p>
  {:else}
    <div class="quiet" aria-live="polite">
      <svg class="groove" class:paused viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" pathLength="100" transform="rotate(0 32 32)" /><circle cx="32" cy="32" r="22" pathLength="100" transform="rotate(130 32 32)" /><circle cx="32" cy="32" r="14" pathLength="100" transform="rotate(250 32 32)" /><circle cx="32" cy="32" r="3" /></svg>
      {#if words?.state === 'failed'}
        <b>The words didn't come through.</b>
        <span>Spotify couldn't be asked for them just now. The music is still here.</span>
        <button class="again" type="button" onclick={again}>Try again</button>
      {:else if isTalk(track)}
        <b>{isDj(track) ? 'The DJ has the word.' : 'A word in between.'}</b>
        <span>The music is on its way.</span>
      {:else}
        <b>No words on this one.</b>
        <span>Just the groove. Lean back and listen.</span>
      {/if}
    </div>
    {@render instead?.()}
  {/if}
</div>

<style>
  .words {
    display: contents;
  }
  ol {
    /* (the lines' offsetTop counts from here, so the sung one is centred in the panel as in full screen) */
    position: relative;
    list-style: none;
    /* (room at the left for the ring round a line gone to with the keyboard: the box cuts it) */
    margin: 0 0 0 -6px;
    padding: 0 0 0 6px;
    min-height: 0;
    height: 100%;
    /* (a few lines only: in the middle) */
    align-content: safe center;
    overflow-y: auto;
    scrollbar-width: none;
    mask-image: linear-gradient(transparent, currentColor 22%, currentColor 78%, transparent);
    font: var(--sk-weight, 500) calc(24 * var(--px, 1px)) / 1.35 var(--nib-display, 'Fraunces'), serif;
  }
  /* room above and below, so the first and the last line can be sung clear of the edges: by the height there is. (By the
     width, it couldn't shrink in a low window, and the words lay over the volume and what's next, and took their clicks.) */
  ol::before,
  ol::after {
    content: '';
    display: block;
    height: 40%;
    max-height: calc(156 * var(--px, 1px));
  }
  .small ol::before,
  .small ol::after {
    display: none;
  }
  ol::-webkit-scrollbar {
    display: none;
  }
  /* in the Now Playing panel: a window of a few lines, the sung one in the middle */
  .small ol {
    height: 240px;
    padding: 100px 0 100px 6px;
    font-size: 19px;
  }
  .small :is(ol, .credit) {
    transition: opacity 0.35s ease;
  }
  .small .going {
    opacity: 0;
    transition-duration: 0.2s;
  }
  /* (said only when they take long, in the empty room they'll have) */
  .late {
    position: absolute;
    top: 108px;
    animation: late 0.4s 1.5s ease both;
  }
  @keyframes late {
    from {
      opacity: 0;
    }
  }
  li {
    /* (room for the sung line, a little larger than the rest) */
    max-width: 94%;
    margin: 0 0 0.55em;
    color: var(--nib-ink);
    white-space: pre-wrap;
    /* (a long line in even halves, not with its last word alone underneath) */
    text-wrap-style: balance;
  }
  .synced li {
    /* (opacity, not colour: the graphics card fades it, nothing is drawn again.
       Readable against a light room too: 4.5 to come, 3 sung) */
    opacity: 0.64;
    transition:
      opacity 0.4s,
      transform 0.4s;
    transform-origin: left center;
  }
  .synced li.past {
    opacity: 0.5;
  }
  .synced li.sung {
    opacity: 1;
    transform: scale(1.06);
  }
  li button {
    all: unset;
    cursor: pointer;
    border-radius: 6px;
  }
  .synced li:hover {
    opacity: 0.9;
  }
  .synced li.sung:hover {
    opacity: 1;
  }
  li button:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 3px;
  }
  .credit {
    margin: 8px 0 0;
    font-size: calc(12 * var(--px, 1px));
    letter-spacing: 0.06em;
    color: var(--nib-muted);
  }
  .quiet {
    display: grid;
    justify-items: start;
    gap: 6px;
    margin: 0;
    color: var(--nib-muted);
    font-size: calc(15 * var(--px, 1px));
  }
  .quiet b {
    font: var(--sk-slant, italic) 500 calc(24 * var(--px, 1px))/1.2 var(--nib-display, 'Fraunces'), serif;
    color: var(--nib-ink);
  }
  /* (no words, in the panel: one quiet line, not a big empty card) */
  .small .quiet b {
    font: inherit;
    color: inherit;
  }
  .small .quiet :is(.groove, span) {
    display: none;
  }
  .again {
    margin-top: 6px;
    padding: 6px 14px;
    border: 0;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    color: var(--nib-ink);
    background: var(--nib-glass);
    font: 600 calc(14 * var(--px, 1px)) / 1.2 'Manrope', sans-serif;
    cursor: pointer;
  }
  .again:hover {
    background: var(--nib-glass2);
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
  /* (a gap in each of its rings, or it wouldn't be seen to turn) */
  .groove [pathLength] {
    stroke-dasharray: 80 20;
    stroke-linecap: round;
  }
  .groove.paused {
    animation-play-state: paused;
  }
  @keyframes turn {
    to {
      transform: rotate(360deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .groove {
      animation: none;
    }
    .synced li {
      transition: none;
    }
  }
  /* (a short window: the room goes to the songs) */
  @media (max-height: 800px) {
    .quiet .groove {
      display: none;
    }
    .quiet b {
      font-size: calc(18 * var(--px, 1px));
    }
  }
  @media (max-height: 700px) {
    .quiet span {
      display: none;
    }
  }
</style>
