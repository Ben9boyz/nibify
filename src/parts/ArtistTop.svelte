<!--
  The top of an artist's discography, in the drop-down and the sleeve (parts/ArtistShelf.svelte) and on the 2D view's
  page for it (parts/ArtistPageTop.svelte): their banner, fading into what's under it, with their name on it; their most
  played songs, and the albums that are. A song pressed plays, and the others after it. Sized by the container
  `nib-artist` it's in, whose `--side` is the room at its sides, which the banner goes over.
-->
<script lang="ts">
  import { clock, short } from '../lib/format';
  import { twice } from '../lib/twice';
  import { queueUp } from '../lib/queueUp';
  import { tryTo } from '../lib/say';
  import { spotifyMenu } from '../lib/menu';
  import type { Discography, PopularSong, Release, SpotifyAdapter } from '../spotify/adapter';
  import Cover from './Cover.svelte';
  import Icon from './Icon.svelte';
  import ReleaseCard from './ReleaseCard.svelte';

  let {
    spotify,
    uri,
    shelf,
    called,
    failed = false,
    came = false,
    tall = false,
    onrecord,
    onpage,
  }: {
    spotify: SpotifyAdapter;
    uri: string;
    /** null: on its way */
    shelf: Discography | null;
    called: string;
    failed?: boolean;
    came?: boolean;
    /** there's room for more of the banner */
    tall?: boolean;
    onrecord: (uri: string, shown: { name: string; coverUrl: string | null }, among: readonly Release[]) => void;
    /** opens Spotify's own page for them, from a button up there */
    onpage?: () => void;
  } = $props();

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
</script>

<div class="artist">
  <!-- svelte-ignore a11y_no_static_element_interactions (the right-click is a shortcut to Spotify's menu) -->
  <header class:tall class:bare={!!shelf && !shelf.bannerUrl} oncontextmenu={(e) => spotifyMenu(uri, e)}>
    {#if shelf?.bannerUrl}<img class="banner" class:there={bannered} src={shelf.bannerUrl} alt="" draggable="false" decoding="async" onload={() => (bannered = true)} />
    {:else if shelf}<Cover src={shelf.imageUrl} title={called} class="face" />{/if}
    <div class="who">
      <h3>{called}</h3>
      <p>{shelf ? `${shelf.monthlyListeners ? `${shelf.monthlyListeners.toLocaleString('en-US')} monthly listeners · ` : ''}${shelf.releases.length} ${shelf.releases.length === 1 ? 'release' : 'releases'}` : 'Full discography'}</p>
    </div>
    {#if onpage}<button class="page" type="button" onclick={onpage}>Artist page</button>{/if}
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
                <button class="go" type="button" onclick={twice(() => playSong(s))} title="Play {s.name}">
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
          <div class="few" class:one={best.length === 1}>{#each best as r (r.uri)}<ReleaseCard {spotify} {r} {playing} onopen={() => onrecord(r.uri, { name: r.name, coverUrl: r.coverUrl }, best)} />{/each}</div>
        </section>
      {/if}
    </div>
  {/if}
</div>

<style>
  .artist {
    color: var(--nib-ink);
    font: 14px/1.45 'Manrope', system-ui, sans-serif;
    text-align: left;
  }
  .artist,
  .artist :global(*) {
    box-sizing: border-box;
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
  header.tall {
    height: clamp(210px, 25cqi, 360px);
  }
  /* (with no banner there's nothing to see up there) */
  header.bare.bare {
    height: clamp(178px, 12.5cqi, 214px);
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
    border-radius: var(--corner, 0);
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
    border-radius: var(--sk-play-r, 50%);
    corner-shape: var(--sk-play-c, round);
    background: var(--sk-play, var(--nib-brass));
    color: var(--sk-play-ink, var(--nib-on-brass));
    box-shadow: var(--sk-play-edge, none);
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
  .top > :only-child {
    grid-column: 1 / -1;
  }
  /* (no songs beside them: as large as the discography's under them) */
  .best:only-child .few:not(.one) {
    grid-template-columns: repeat(auto-fill, minmax(var(--least, 146px), 1fr));
    column-gap: var(--between, 18px);
  }
  h4 {
    margin: 0 0 12px;
    font: var(--sk-weight, 500) 22px/1.2 var(--nib-display, 'Fraunces'), serif;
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
    border-radius: var(--sk-row-r, 10px);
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
    border-radius: var(--sk-row-r, 10px);
    text-align: left;
    cursor: default;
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
  .song:focus-within {
    background: color-mix(in srgb, var(--nib-brass) 24%, transparent);
    border-radius: var(--sk-row-r, 10px);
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
    unicode-bidi: plaintext;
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
    border-radius: var(--sk-btn-r, 50%);
    corner-shape: var(--sk-btn-c, round);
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
    height: 40px;
    border-radius: 4px;
  }
  .wait.row i {
    width: 34%;
    height: 11px;
    border-radius: 6px;
  }
  /* (a very wide sheet: the songs grow with the covers beside them) */
  @container nib-artist (min-width: 1700px) {
    .who p,
    .t {
      font-size: 16px;
    }
    .plays,
    .len {
      font-size: 14.5px;
    }
    h4 {
      font-size: 26px;
    }
    .go {
      grid-template-columns: 24px 48px minmax(0, 1fr) auto 52px;
    }
    .go :global(.small),
    .wait.row span {
      width: 48px;
      height: 48px;
    }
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
  /* (Spotify has no picture of them: their first letter; round, so no frame) */
  header :global(.nocover) {
    color: var(--nib-muted);
  }
  header :global(.nocover)::before {
    content: none;
  }
  .who {
    position: relative;
    min-width: 0;
    margin-right: auto;
  }
  h3 {
    margin: 0;
    font: var(--sk-weight, 500) clamp(34px, 5.2cqi, 76px) / 1.02 var(--nib-display, 'Fraunces'), serif;
    letter-spacing: -0.02em;
    overflow-wrap: anywhere;
  }
  p {
    margin: 6px 0 0;
    color: var(--nib-muted);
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
  .came {
    animation: come 260ms ease-out;
  }
  @keyframes come {
    from {
      opacity: 0.3;
    }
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
  @media (prefers-reduced-motion: reduce) {
    .came,
    .wait :is(span, i) {
      animation: none;
    }
    .banner,
    .big {
      transition: none;
    }
  }
</style>
