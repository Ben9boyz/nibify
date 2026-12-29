<!--
  An artist's discography inside nibify's drop-down and sleeve (parts/RecordStack.svelte): their banner, fading into the
  sheet, with their name on it; their most played songs, and the albums that are; then everything they've put
  out, newest first, by kind. A song pressed plays, and the others after it. A cover opens that record over it; ▶ plays it; dragged, it goes where covers go (up to the
  pins, say); right-click is Spotify's own menu. The 2D view's own page for it is one press further.
-->
<script lang="ts">
  import { clock, short } from '../lib/format';
  import { queueUp } from '../lib/queueUp';
  import { patiently, type Patient } from '../lib/patient';
  import { discographyOf, readDiscography } from '../lib/discography';
  import { tryTo } from '../lib/say';
  import { spotifyMenu } from '../lib/menu';
  import { pointedAt, pointedAway } from '../lib/pointed';
  import { readRecord } from '../lib/records';
  import { pageOf } from '../lib/uri';
  import type { Discography, PopularSong, Release, SpotifyAdapter } from '../spotify/adapter';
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
  const onNow = () => spotify.nowPlaying().track;
  let song = $state.raw(onNow());
  $effect(() => spotify.onSongChange(() => (song = onNow())));
  const playing = $derived(song?.album.uri ?? null);

  // what's listened to the most: the songs, and the albums
  const FEW = 5;
  let more = $state(false);
  const popular = $derived(shelf?.popular ?? []);
  const best = $derived((shelf?.topAlbums ?? []).map((u) => shelf!.releases.find((r) => r.uri === u)).filter((r) => !!r).slice(0, 4));
  const playSong = (s: PopularSong) => void tryTo('play that song', spotify.playArtist(uri, s));
  const playAll = () => void tryTo(`play ${called}`, spotify.playArtist(uri));
  let queued = $state<string | null>(null);
  const enqueue = (s: PopularSong) => void tryTo('add it to the queue', queueUp(spotify, [s.uri], `${short(s.name)} added to the queue`), () => (queued = s.uri));
  /** the banner is there, unpacked: it fades in */
  let bannered = $state(false);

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
  const ahead = (r: Release) => pointedAt(() => void readRecord(spotify, r.uri).catch(() => {}));
  $effect(() => pointedAway);
  const again = () => {
    if (!failed) return;
    failed = false;
    reading?.again();
  };
</script>

<!-- (the network's back: it's read by itself) -->
<svelte:window ononline={again} />

{#snippet cardOf(r: Release, among: readonly Release[])}
  <!-- svelte-ignore a11y_no_static_element_interactions (as the 2D view's own cards) -->
  <div class="card" class:playing={r.uri === playing} draggable="true" ondragstart={(e) => drag(e, r)} onpointerenter={() => ahead(r)} onpointerleave={pointedAway} oncontextmenu={(e) => spotifyMenu(r.uri, e)}>
    <button class="open" type="button" onclick={() => onrecord(r.uri, { name: r.name, coverUrl: r.coverUrl }, among)} data-record={r.uri} title={r.name}>
      <span class="pic"><Cover src={r.coverUrl} title={r.name} /></span>
      <span class="nm">{r.name}</span>
      <small>{about(r)}</small>
    </button>
    <button class="play" type="button" onclick={(e) => play(e, r)} aria-label="Play {r.name}"><Icon name="play" size={16} /></button>
  </div>
{/snippet}

<section class="shelf" class:sleeve={variant === 'sleeve'} aria-label="{called}, full discography">
  <button class="back" type="button" onclick={onback} aria-label="Back" title="Back (Esc)"><Icon name="back" size={17} /></button>
  <button class="x" type="button" onclick={() => onclose()} aria-label="Close"><Icon name="x" size={17} /></button>
  <div class="all">
    <!-- svelte-ignore a11y_no_static_element_interactions (the right-click is a shortcut to Spotify's menu) -->
    <header class:bare={!!shelf && !shelf.bannerUrl} oncontextmenu={(e) => spotifyMenu(uri, e)}>
      {#if shelf?.bannerUrl}<img class="banner" class:there={bannered} src={shelf.bannerUrl} alt="" draggable="false" decoding="async" onload={() => (bannered = true)} />
      {:else if shelf}<Cover src={shelf.imageUrl} title={called} class="face" />{/if}
      <div class="who">
        <h3>{called}</h3>
        <p>{shelf ? `${shelf.monthlyListeners ? `${shelf.monthlyListeners.toLocaleString('en-US')} monthly listeners · ` : ''}${shelf.releases.length} ${shelf.releases.length === 1 ? 'release' : 'releases'}` : 'Full discography'}</p>
      </div>
      {#if popular.length}<button class="big" type="button" onclick={playAll} aria-label="Play {called}" title="Play {called}"><Icon name="play" size={22} /></button>{/if}
    </header>
    {#if !shelf && !failed}
      <div class="top" aria-hidden="true"><div class="popular">{#each { length: FEW } as _, i (i)}<div class="wait row" style:--i={i}><span></span><i></i></div>{/each}</div></div>
    {:else if popular.length || best.length}
      <div class="top" class:came>
        {#if popular.length}
          <section class="popular" aria-label="Popular">
            <h4>Popular</h4>
            <ol>
              {#each popular.slice(0, more ? 10 : FEW) as s, i (s.uri)}
                <!-- svelte-ignore a11y_no_noninteractive_element_interactions (dragged, and Spotify's menu, as any song) -->
                <li class="song" class:on={song?.uri === s.uri} draggable="true" ondragstart={(e) => spotify.dragLibraryItem(e, s.uri, s.name)} oncontextmenu={(e) => spotifyMenu(s.uri, e)}>
                  <button class="go" type="button" onclick={() => playSong(s)} title="Play {s.name}">
                    <span class="n">{i + 1}<Icon name="play" size={14} /></span>
                    <Cover src={s.coverUrl} title={s.name} class="small" />
                    <span class="t">{s.name}</span>
                    <span class="plays">{s.plays?.toLocaleString('en-US') ?? ''}</span>
                    <span class="len">{clock(s.durationMs)}</span>
                  </button>
                  <button class="q" class:done={queued === s.uri} type="button" onclick={() => enqueue(s)} aria-label="Add {s.name} to the queue" title={queued === s.uri ? 'In the queue' : 'Add to the queue'}><Icon name={queued === s.uri ? 'check' : 'plus'} size={15} /></button>
                </li>
              {/each}
            </ol>
            {#if popular.length > FEW}<button class="page" type="button" onclick={() => (more = !more)} aria-expanded={more}>{more ? 'Show fewer' : 'Show more'}</button>{/if}
          </section>
        {/if}
        {#if best.length}
          <section class="best" aria-label="Top albums">
            <h4>{best.length > 1 ? 'Top albums' : 'Top album'}</h4>
            <div class="few" class:one={best.length === 1}>{#each best as r (r.uri)}{@render cardOf(r, best)}{/each}</div>
          </section>
        {/if}
      </div>
    {/if}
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
              {@render cardOf(r, shownNow)}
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
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    /* the same however many there are, so nothing under it moves as they come in */
    /* (as tall as the record it was opened from, which keeps its place under it; no taller for having many, or it would
       grow as they come in: `.all` counts for nothing) */
    min-height: min(620px, calc(var(--nib-drop-max, 100000px) - 40px));
    max-height: calc(var(--nib-drop-max, 100000px) - 40px);
    margin: 18px 2px 22px;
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
    --side: 44px;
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
  /* (all of it scrolls, the banner away with it) */
  .all {
    contain: strict;
    container: nib-artist / inline-size;
    min-height: 0;
    padding: 0 var(--side) 28px;
    border-radius: inherit;
    overflow: hidden auto;
  }
  header {
    position: relative;
    display: flex;
    align-items: flex-end;
    gap: 20px;
    height: clamp(210px, 25cqi, 250px);
    margin: 0 calc(-1 * var(--side));
    padding: 0 var(--side) 22px;
  }
  .sleeve header {
    height: clamp(210px, 25cqi, 360px);
  }
  /* (with no banner there's nothing to see up there) */
  header.bare.bare {
    height: 150px;
  }
  /* into the sheet itself, and on behind the first songs: whatever the picture, the name and they are on hardly
     anything but the sheet's own ground */
  .banner {
    --on: 200px;
    position: absolute;
    inset: 0;
    width: 100%;
    height: calc(100% + var(--on));
    object-fit: cover;
    object-position: 50% 22%;
    mask-image: linear-gradient(
      var(--nib-ink) 18%,
      color-mix(in srgb, var(--nib-ink) 34%, transparent) calc(100% - var(--on) - 96px),
      color-mix(in srgb, var(--nib-ink) 13%, transparent) calc(100% - var(--on)),
      transparent
    );
    opacity: 0;
    transition: opacity 0.5s;
    pointer-events: none;
  }
  .banner.there {
    opacity: 1;
  }
  .big {
    position: relative;
    display: grid;
    place-items: center;
    width: 56px;
    height: 56px;
    border-radius: 50%;
    background: var(--nib-brass);
    color: var(--nib-on-brass);
    transition: transform 0.25s cubic-bezier(0.3, 1.5, 0.5, 1);
  }
  .big:hover {
    transform: scale(1.06);
  }
  .top {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) clamp(250px, 32cqi, 330px);
    gap: 24px clamp(24px, 4cqi, 64px);
    align-items: start;
    margin: 10px 0 30px;
  }
  .few {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px 16px;
  }
  .few.one {
    grid-template-columns: minmax(0, 220px);
  }
  /* (room for them all in a row, as tall as the five songs beside them) */
  @container nib-artist (min-width: 1300px) {
    .top {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    }
    .few {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
  }
  .popular:only-child {
    grid-column: 1 / -1;
  }
  h4 {
    margin: 0 0 12px;
    font: 500 22px/1.2 'Fraunces', serif;
  }
  ol {
    margin: 0 -10px;
    padding: 0;
    list-style: none;
  }
  .song {
    display: flex;
    align-items: center;
    padding-right: 8px;
    border-radius: 10px;
    contain-intrinsic-size: auto 56px;
  }
  .song:is(:hover, :focus-within) {
    background: var(--nib-glass);
  }
  .go {
    flex: 1;
    min-width: 0;
    display: grid;
    grid-template-columns: 22px 40px minmax(0, 1fr) auto 46px;
    align-items: center;
    gap: 14px;
    height: 56px;
    padding: 0 6px 0 10px;
    border-radius: 10px;
    text-align: left;
  }
  .go :global(.small) {
    display: grid;
    width: 40px;
    height: 40px;
    border-radius: 4px;
    object-fit: cover;
  }
  .n {
    display: grid;
    place-items: center;
    color: var(--nib-muted);
    font-variant-numeric: tabular-nums;
  }
  .n :global(svg) {
    display: none;
  }
  .song:hover .n {
    font-size: 0;
  }
  .song:hover .n :global(svg) {
    display: block;
    color: var(--nib-ink);
  }
  .t {
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .on :is(.t, .n) {
    color: var(--nib-brass-text, var(--nib-brass));
  }
  .plays,
  .len {
    color: var(--nib-muted);
    font-size: 13px;
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  .q {
    display: grid;
    place-items: center;
    flex: none;
    width: 30px;
    height: 30px;
    padding: 0;
    border-radius: 50%;
    color: var(--nib-muted);
    opacity: 0;
  }
  .song:is(:hover, :focus-within) .q,
  .q.done {
    opacity: 1;
  }
  .q:hover {
    background: var(--nib-glass2);
    color: var(--nib-ink);
  }
  .popular > .page {
    margin: 6px 0 0 -4px;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 14px;
    height: 56px;
    padding: 0;
  }
  .wait.row span {
    width: 40px;
    border-radius: 4px;
  }
  .wait.row i {
    width: 34%;
    margin: 0;
  }
  @container nib-artist (max-width: 720px) {
    .top {
      grid-template-columns: minmax(0, 1fr);
    }
    .few {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }
    .plays {
      display: none;
    }
    .go {
      grid-template-columns: 22px 40px minmax(0, 1fr) 46px;
    }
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
    position: relative;
    min-width: 0;
    margin-right: auto;
  }
  h3 {
    margin: 0;
    font: 500 clamp(34px, 5.2cqi, 76px) / 1.02 'Fraunces', serif;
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
    margin-bottom: 14px;
  }
  .tools h4 {
    margin: 0 auto 0 0;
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
    /* (over any picture) */
    background: color-mix(in srgb, var(--nib-panel) 84%, transparent);
    transition: transform 0.3s cubic-bezier(0.3, 1.5, 0.5, 1);
  }
  .back {
    right: 60px;
  }
  .x:hover {
    background: var(--nib-panel);
    transform: rotate(90deg);
  }
  .back:hover {
    background: var(--nib-panel);
    transform: translateX(-2px);
  }
  .covers {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(146px, 1fr));
    align-content: start;
    gap: 22px 18px;
    margin: 0 -14px;
    padding: 6px 14px 0;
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
  .covers li {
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
    .banner,
    .big,
    .play,
    .back,
    .x {
      transition: none;
    }
  }
</style>
