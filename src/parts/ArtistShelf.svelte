<!--
  An artist's discography inside nibify's drop-down and sleeve (parts/RecordStack.svelte): everything they've put out,
  newest first, by kind. A cover opens that record over it; ▶ plays it; dragged, it goes where covers go (up to the
  pins, say); right-click is Spotify's own menu. The 2D view's own page for it is one press further.
-->
<script lang="ts">
  import { patiently, type Patient } from '../lib/patient';
  import { discographyOf, readDiscography } from '../lib/discography';
  import { tryTo } from '../lib/say';
  import { spotifyMenu } from '../lib/menu';
  import { readRecord } from '../lib/records';
  import { pageOf } from '../lib/uri';
  import type { Discography, Release, SpotifyAdapter } from '../spotify/adapter';
  import Cover from './Cover.svelte';
  import Icon from './Icon.svelte';

  let {
    spotify,
    uri,
    name = '',
    variant = 'drop',
    onclose,
    onback,
    onrecord,
  }: {
    spotify: SpotifyAdapter;
    uri: string;
    name?: string;
    variant?: 'drop' | 'sleeve';
    onclose: (leaving?: boolean) => void;
    onback: () => void;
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

  const KINDS: { kind: Release['kind']; many: string; one: string }[] = [
    { kind: 'album', many: 'Albums', one: 'Album' },
    { kind: 'ep', many: 'EPs', one: 'EP' },
    { kind: 'single', many: 'Singles', one: 'Single' },
    { kind: 'compilation', many: 'Compilations', one: 'Compilation' },
  ];
  let only = $state<Release['kind'] | null>(null);
  const kinds = $derived(KINDS.map((k) => ({ ...k, n: shelf?.releases.filter((r) => r.kind === k.kind).length ?? 0 })).filter((k) => k.n));
  const shownNow = $derived(shelf?.releases.filter((r) => !only || r.kind === only) ?? []);
  const called = $derived(shelf?.name || name);
  const about = (r: Release) => [r.date.slice(0, 4), KINDS.find((k) => k.kind === r.kind)!.one].filter(Boolean).join(' · ');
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
  const play = (e: MouseEvent, r: Release) => {
    e.stopPropagation();
    void tryTo(`play ${r.name}`, spotify.playAlbum(r.uri));
  };
  const drag = (e: DragEvent, r: Release) => spotify.dragLibraryItem(e, r.uri, r.name);
  // pointed at for a moment: its songs read ahead
  let dwell: ReturnType<typeof setTimeout> | undefined;
  const ahead = (r: Release) => {
    clearTimeout(dwell);
    dwell = setTimeout(() => readRecord(spotify, r.uri).catch(() => {}), 90);
  };
  $effect(() => () => clearTimeout(dwell));
  const again = () => {
    if (!failed) return;
    failed = false;
    reading?.again();
  };
</script>

<!-- (the network's back: it's read by itself) -->
<svelte:window ononline={again} />

<section class="shelf" class:sleeve={variant === 'sleeve'} aria-label="{called}, full discography">
  <button class="back" type="button" onclick={onback} aria-label="Back" title="Back (Esc)"><Icon name="back" size={17} /></button>
  <button class="x" type="button" onclick={() => onclose()} aria-label="Close"><Icon name="x" size={17} /></button>
  <!-- svelte-ignore a11y_no_static_element_interactions (the right-click is a shortcut to Spotify's menu) -->
  <header oncontextmenu={(e) => spotifyMenu(uri, e)}>
    <!-- (its place kept until it comes, so the name stays where it is) -->
    {#if shelf}<Cover src={shelf.imageUrl} title={called} class="face" />{:else}<span class="face" aria-hidden="true"></span>{/if}
    <div class="who">
      <h3>{called}</h3>
      <p>{shelf ? `${shelf.releases.length} ${shelf.releases.length === 1 ? 'release' : 'releases'}` : 'Full discography'}</p>
    </div>
    <div class="tools">
      {#if kinds.length > 1}
        <div class="kinds" role="group" aria-label="Show">
          <button type="button" aria-pressed={!only} onclick={() => (only = null)}>All</button>
          {#each kinds as k (k.kind)}<button type="button" aria-pressed={only === k.kind} onclick={() => (only = k.kind)}>{k.many} <span>{k.n}</span></button>{/each}
        </div>
      {/if}
      <button class="page" type="button" onclick={() => go(discographyOf(uri))}>Open as a page</button>
      <button class="page" type="button" onclick={() => go(pageOf(uri))}>Artist page</button>
    </div>
  </header>
  {#if failed}
    <p class="calm">Couldn't read this discography just now. <button class="again" type="button" onclick={again}>Try again</button></p>
  {:else if shelf && !shelf.releases.length}
    <p class="calm">Nothing on the shelf. Spotify lists no records of their own; their page may show where they play along.</p>
  {:else}
    {#key only}
      <ul class="covers" aria-busy={!shelf}>
        {#each shownNow as r, i (r.uri)}
          <li class={came && !only ? 'came' : 'rise'} style:--i={Math.min(i, RISING)}>
            <!-- svelte-ignore a11y_no_static_element_interactions (as the 2D view's own cards) -->
            <div class="card" class:playing={r.uri === playing} draggable="true" ondragstart={(e) => drag(e, r)} onpointerenter={() => ahead(r)} onpointerleave={() => clearTimeout(dwell)} oncontextmenu={(e) => spotifyMenu(r.uri, e)}>
              <button class="open" type="button" onclick={() => onrecord(r.uri, { name: r.name, coverUrl: r.coverUrl }, shownNow)} data-record={r.uri} title={r.name}>
                <span class="pic"><Cover src={r.coverUrl} title={r.name} /></span>
                <span class="nm">{r.name}</span>
                <small>{about(r)}</small>
              </button>
              <button class="play" type="button" onclick={(e) => play(e, r)} aria-label="Play {r.name}"><Icon name="play" size={16} /></button>
            </div>
          </li>
        {/each}
        {#if !shelf}{#each { length: 24 } as _, i (i)}<li class="wait" style:--i={i}><span></span><i></i><i></i></li>{/each}{/if}
      </ul>
    {/key}
  {/if}
</section>

<style>
  .shelf,
  .shelf :global(*) {
    box-sizing: border-box;
  }
  .shelf {
    position: relative;
    display: grid;
    grid-template: auto minmax(0, 1fr) / minmax(0, 1fr);
    gap: 22px;
    /* the same however many there are, so nothing under it moves as they come in */
    /* (as tall as the record it was opened from, which keeps its place under it; no taller for having many, or it would
       grow as they come in: `.covers` counts for nothing) */
    min-height: min(620px, calc(var(--nib-drop-max, 100000px) - 40px));
    max-height: calc(var(--nib-drop-max, 100000px) - 40px);
    margin: 18px 2px 22px;
    padding: 28px 32px 0;
    border-radius: 20px;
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
    padding: 40px 44px 0;
    border-radius: inherit;
    box-shadow: inset 0 0 0 1px var(--nib-line);
  }
  /* (as the drop-down's own) */
  .again {
    margin-left: 6px;
    padding: 6px 14px;
    border-radius: 999px;
    background: var(--nib-glass);
    color: var(--nib-ink);
    font: 600 13px 'Manrope', sans-serif;
    font-family: 'Manrope', sans-serif !important;
  }
  .again:hover {
    background: var(--nib-glass2);
  }
  /* (inside its edge, as each place draws nothing outside itself, and over the cover, which grows under the hand) */
  .playing .pic {
    position: relative;
  }
  .playing .pic::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: inset 0 0 0 3px var(--nib-brass);
  }
  .playing .nm {
    font-weight: 700;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 14px 20px;
    padding-right: 96px;
  }
  header :global(.face) {
    width: 72px;
    height: 72px;
    border-radius: 50%;
    background: var(--nib-glass2);
  }
  /* (Spotify has no picture of them: their first letter) */
  header :global(.nocover) {
    place-items: center;
    color: var(--nib-muted);
    font: 500 32px 'Fraunces', serif;
  }
  .who {
    min-width: 0;
    margin-right: auto;
  }
  h3 {
    margin: 0;
    font: 500 clamp(28px, 3vw, 42px) / 1.05 'Fraunces', serif;
    letter-spacing: -0.02em;
    overflow-wrap: anywhere;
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
  }
  .kinds {
    display: flex;
    gap: 2px;
    padding: 3px;
    border-radius: 999px;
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
    border-radius: 999px;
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
  .back,
  .x {
    position: absolute;
    z-index: 2;
    top: 16px;
    right: 16px;
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: var(--nib-glass);
    transition: transform 0.3s cubic-bezier(0.3, 1.5, 0.5, 1);
  }
  .back {
    right: 60px;
  }
  .x:hover {
    background: var(--nib-glass2);
    transform: rotate(90deg);
  }
  .back:hover {
    background: var(--nib-glass2);
    transform: translateX(-2px);
  }
  .covers {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(146px, 1fr));
    align-content: start;
    gap: 22px 18px;
    margin: 0 -14px;
    padding: 6px 14px 28px;
    contain: size;
    min-height: 0;
    overflow-y: auto;
    list-style: none;
  }
  @container nib-drop (min-width: 1500px) {
    .covers {
      grid-template-columns: repeat(auto-fill, minmax(176px, 1fr));
      gap: 26px 22px;
    }
  }
  .sleeve .covers {
    grid-template-columns: repeat(auto-fill, minmax(164px, 1fr));
  }
  /* (one out of sight costs nothing to draw) */
  li {
    min-width: 0;
    content-visibility: auto;
    contain-intrinsic-size: auto 205px;
  }
  .card {
    position: relative;
  }
  .open {
    display: block;
    width: 100%;
    padding: 0;
    border-radius: 8px;
    text-align: left;
  }
  .pic {
    display: block;
    aspect-ratio: 1;
    border-radius: 8px;
    overflow: hidden;
    background: var(--nib-glass);
    box-shadow: 0 8px 20px -12px color-mix(in srgb, var(--nib-shadow) 80%, transparent);
  }
  .pic :global(.cover) {
    width: 100%;
    height: 100%;
    transition: transform 0.45s cubic-bezier(0.16, 1, 0.3, 1);
  }
  .pic :global(.nocover) {
    place-items: center;
    font: 500 44px 'Fraunces', serif;
  }
  .card:hover .pic :global(.cover) {
    transform: scale(1.035);
  }
  .nm {
    display: block;
    margin-top: 9px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  small {
    color: var(--nib-muted);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }
  /* (its place: the cover's bottom corner, whatever the width, the cover being square) */
  .play {
    position: absolute;
    top: 0;
    right: 8px;
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    margin-top: calc(100% - 46px);
    border-radius: 50%;
    background: var(--nib-brass);
    color: var(--nib-on-brass);
    opacity: 0;
    transform: translateY(6px);
    transition:
      opacity 0.18s,
      transform 0.25s cubic-bezier(0.3, 1.5, 0.5, 1);
  }
  .card:hover .play,
  .play:focus-visible {
    opacity: 1;
    transform: none;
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
    border-radius: 8px;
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
    .pic :global(.cover),
    .play,
    .back,
    .x {
      transition: none;
    }
  }
</style>
