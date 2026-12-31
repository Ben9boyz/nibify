<!--
  An artist's discography inside nibify's drop-down and sleeve (parts/RecordStack.svelte): their banner,
  popular songs and top albums (parts/ArtistTop.svelte), then everything they've put out, newest first, by kind. A cover opens that record over it; ▶ plays it; dragged, it goes where covers go (up to the
  pins, say); right-click is Spotify's own menu. The 2D view's own page for it is one press further.
-->
<script lang="ts">
  import { patiently, type Patient } from '../lib/patient';
  import { discographyOf, readDiscography } from '../lib/discography';
  import { pageOf } from '../lib/uri';
  import type { Discography, Release, SpotifyAdapter } from '../spotify/adapter';
  import ArtistTop from './ArtistTop.svelte';
  import BackTo from './BackTo.svelte';
  import Icon from './Icon.svelte';
  import ReleaseCard, { KINDS } from './ReleaseCard.svelte';

  let {
    spotify,
    uri,
    name = '',
    variant = 'drop',
    onclose,
    onback,
    backTo = '',
    onrecord,
  }: {
    spotify: SpotifyAdapter;
    uri: string;
    name?: string;
    variant?: 'drop' | 'sleeve';
    onclose: (leaving?: boolean) => void;
    onback: () => void;
    /** what's under it */
    backTo?: string;
    /** `among`: the records in sight, in their order, to flip through */
    onrecord: (uri: string, shown: { name: string; coverUrl: string | null }, among: readonly Release[]) => void;
  } = $props();

  let shelf = $state.raw<Discography | null>(null);
  /** it was waited for: the covers come out of the places drawn for them */
  let came = $state(false);
  const opened = performance.now();
  let failed = $state(false);
  let reading: Patient | undefined;
  $effect(() => {
    const wanted = uri;
    reading = patiently((fresh) => readDiscography(spotify, wanted, fresh), {
      got: (d) => {
        failed = false;
        came = !shelf && performance.now() - opened > 120;
        shelf = d;
      },
      failed: () => (failed = true),
    });
    return reading.stop;
  });

  let only = $state<Release['kind'] | null>(null);
  const kinds = $derived(KINDS.map((k) => ({ ...k, n: shelf?.releases.filter((r) => r.kind === k.kind).length ?? 0 })).filter((k) => k.n));
  const shownNow = $derived(shelf?.releases.filter((r) => !only || r.kind === only) ?? []);
  const called = $derived(shelf?.name || name);
  /** the covers that come in one after another; the rest come with the last of them */
  const RISING = 18;

  // the record that's playing wears the room's accent, as in the 2D view's grids
  const onNow = () => spotify.nowPlaying().track?.album.uri ?? null;
  let playing = $state(onNow());
  $effect(() => spotify.onSongChange(() => (playing = onNow())));

  const go = (page: string | null) => {
    if (page) spotify.navigate(page);
    onclose(true);
  };
  const again = () => {
    if (!failed) return;
    failed = false;
    reading?.again();
  };
</script>

<!-- (the network's back: it's read by itself) -->
<svelte:window ononline={again} />

<section class="shelf" class:sleeve={variant === 'sleeve'} aria-label="{called}, full discography">
  <BackTo to={backTo} {onback} />
  <button class="x" type="button" onclick={() => onclose()} aria-label="Close"><Icon name="x" size={17} /></button>
  <div class="all">
    <ArtistTop {spotify} {uri} {shelf} {called} {failed} {came} tall={variant === 'sleeve'} {onrecord} />
    <div class="tools">
      <h4>Discography</h4>
      {#if kinds.length > 1}
        <div class="kinds" role="group" aria-label="Show">
          <button type="button" aria-pressed={!only} onclick={() => (only = null)}>All</button>
          {#each kinds as k (k.kind)}<button type="button" aria-pressed={only === k.kind} onclick={() => (only = k.kind)}>{k.many} <span>{k.n}</span></button>{/each}
        </div>
      {/if}
      <button class="page" type="button" onclick={() => go(discographyOf(uri))}>Open as a page</button>
      <button class="page" type="button" onclick={() => go(pageOf(uri))}>Artist page</button>
    </div>
    {#if failed}
      <p class="calm">Couldn't read this discography just now. <button class="again" type="button" onclick={again}>Try again</button></p>
    {:else if shelf && !shelf.releases.length}
      <p class="calm">Nothing on the shelf. Spotify lists no records of their own; their page may show where they play along.</p>
    {:else}
      {#key only}
        <ul class="covers" aria-busy={!shelf}>
          {#each shownNow as r, i (r.uri)}
            <li class={came && !only ? 'came' : 'rise'} style:--i={Math.min(i, RISING)}>
              <ReleaseCard {spotify} {r} {playing} onopen={() => onrecord(r.uri, { name: r.name, coverUrl: r.coverUrl }, shownNow)} />
            </li>
          {/each}
          {#if !shelf}{#each { length: 24 } as _, i (i)}<li class="wait" style:--i={i}><span></span><i></i><i></i></li>{/each}{/if}
        </ul>
      {/key}
    {/if}
  </div>
</section>

<style>
  .shelf,
  .shelf :global(*) {
    box-sizing: border-box;
  }
  .shelf {
    position: relative;
    display: grid;
    --side: 32px;
    --back: var(--side);
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    /* the same however many there are, so nothing under it moves as they come in */
    /* (as tall as the record it was opened from, which keeps its place under it; no taller for having many, or it would
       grow as they come in: `.all` counts for nothing) */
    min-height: min(620px, calc(var(--nib-drop-max, 100000px) - 40px));
    max-height: calc(var(--nib-drop-max, 100000px) - 40px);
    margin: 18px 2px 22px;
    border-radius: var(--sk-panel-r, 20px);
    corner-shape: var(--sk-panel-c, round);
    background: var(--nib-panel);
    color: var(--nib-ink);
    box-shadow:
      inset 0 0 0 1px var(--nib-line),
      0 34px 60px -30px color-mix(in srgb, var(--nib-shadow) 85%, transparent);
    font: 14px/1.45 'Manrope', system-ui, sans-serif;
    text-align: left;
  }
  .shelf.sleeve {
    height: 100%;
    min-height: 0;
    max-height: none;
    margin: 0;
    --side: 44px;
    border-radius: inherit;
    box-shadow: inset 0 0 0 1px var(--nib-line);
  }
  /* (as the drop-down's own) */
  .again {
    margin-left: 6px;
    padding: 6px 14px;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    background: var(--nib-glass);
    color: var(--nib-ink);
    font: 600 13px 'Manrope', sans-serif;
    font-family: 'Manrope', sans-serif !important;
  }
  .again:hover {
    background: var(--nib-glass2);
  }
  /* (all of it scrolls, the banner away with it) */
  /* the covers' columns, the top albums' (ArtistTop) and the discography's: one under the other */
  .all {
    --least: 146px;
    --between: 18px;
    contain: strict;
    container: nib-artist / inline-size;
    min-height: 0;
    padding: 0 var(--side) 28px;
    border-radius: inherit;
    overflow: hidden auto;
  }
  h4 {
    margin: 0 0 12px;
    font: var(--sk-weight, 500) 22px/1.2 var(--nib-display, 'Fraunces'), serif;
  }
  p {
    margin: 6px 0 0;
    color: var(--nib-muted);
  }
  .tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 14px;
    margin-bottom: 14px;
  }
  .tools h4 {
    margin: 0 auto 0 0;
  }
  .kinds {
    display: flex;
    gap: 2px;
    padding: 3px;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    background: var(--nib-glass);
  }
  button {
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  button:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
  .kinds button {
    min-height: 32px;
    padding: 0 13px;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    color: var(--nib-muted);
    font-weight: 600;
    font-size: 13px;
    transition:
      background 0.18s,
      color 0.18s;
  }
  .kinds button:hover {
    color: var(--nib-ink);
  }
  .kinds button[aria-pressed='true'] {
    background: var(--nib-panel);
    color: var(--nib-ink);
    box-shadow: 0 1px 3px color-mix(in srgb, var(--nib-shadow) 35%, transparent);
  }
  .kinds span {
    margin-left: 3px;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    color: var(--nib-muted);
  }
  .page {
    min-height: 32px;
    padding: 0 4px;
    color: var(--nib-muted);
    font-size: 13px;
  }
  .page:hover {
    color: var(--nib-ink);
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }
  .x {
    position: absolute;
    z-index: 2;
    top: 16px;
    right: 16px;
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    border-radius: var(--sk-btn-r, 50%);
    corner-shape: var(--sk-btn-c, round);
    /* (over any picture, and the names that scroll by under it: nothing shows through) */
    background: linear-gradient(var(--nib-glass) 0 0), var(--nib-panel);
    transition: transform 0.3s cubic-bezier(0.3, 1.5, 0.5, 1);
  }
  .x:hover {
    background: linear-gradient(var(--nib-glass2) 0 0), var(--nib-panel);
    transform: rotate(90deg);
  }
  .covers {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(var(--least), 1fr));
    align-content: start;
    gap: 22px var(--between);
    margin: 0 -14px;
    padding: 6px 14px 0;
    list-style: none;
  }
  @container nib-drop (min-width: 1500px) {
    .all {
      --least: 176px;
      --between: 22px;
    }
    .covers {
      row-gap: 26px;
    }
  }
  .sleeve .all {
    --least: 164px;
  }
  /* (one out of sight costs nothing to draw) */
  .covers li {
    min-width: 0;
    content-visibility: auto;
    contain-intrinsic-size: auto 205px;
  }
  .rise {
    animation: rise 420ms cubic-bezier(0.16, 1, 0.3, 1) both;
    animation-delay: calc(var(--i) * 16ms);
  }
  /* (faded in where they stand: text doesn't fly) */
  @keyframes rise {
    from {
      opacity: 0;
    }
  }
  .came {
    animation: come 260ms ease-out;
  }
  @keyframes come {
    from {
      opacity: 0.3;
    }
  }
  /* (as tall as a cover with its name and its year) */
  .wait {
    padding-bottom: 6px;
  }
  .wait span {
    display: block;
    aspect-ratio: 1;
    border-radius: var(--sk-cover-r, 8px);
  }
  .wait i {
    display: block;
    width: 72%;
    height: 11px;
    margin-top: 14px;
    border-radius: 6px;
  }
  .wait i + i {
    width: 40%;
    height: 9px;
    margin-top: 9px;
  }
  .wait :is(span, i) {
    background: var(--nib-glass2);
    animation: breathe 0.9s ease-in-out infinite alternate;
    animation-delay: calc(var(--i) * 70ms);
  }
  @keyframes breathe {
    to {
      opacity: 0.35;
    }
  }
  .calm {
    margin: 12px 0;
  }
  @media (prefers-reduced-motion: reduce) {
    .rise,
    .came,
    .wait :is(span, i) {
      animation: none;
    }
    .x {
      transition: none;
    }
  }
</style>
