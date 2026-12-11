<!--
  #9: the iTunes drop-down, opened under an album or playlist card in the 2D view (src/twod/drop.ts places it).
  A playlist's songs each say their artist; a long list (a playlist can hold hundreds) reads row by row, so it
  scrolls in order, inside the box. iTunes 11's
  album view in nibify's room: the album's sleeve on the left with its record peeking out (turning while this album
  plays), its songs flowing in columns on the right, by disc for a double album (lib/byDisc.ts, ported), the playing
  one marked. Play album, play from a song, open the album's page, ×. A notch points up at the card it came from.
-->
<script lang="ts">
  import { onDestroy, tick } from 'svelte';
  import { byDisc, discHeadings } from '../lib/byDisc';
  import { addedWhen, clock } from '../lib/format';
  import { createPlayer } from '../lib/player.svelte';
  import { playCounts, type PlayCounts } from '../lib/plays';
  import { spotifyMenu } from '../lib/menu';
  import { flyTo } from '../lib/fly';
  import { pageOf } from '../lib/uri';
  import type { Album, SpotifyAdapter } from '../spotify/adapter';
  import Icon from './Icon.svelte';
  import Sleeve from './Sleeve.svelte';

  let {
    spotify,
    uri,
    shown = { name: '', coverUrl: null },
    onclose,
    onready,
    variant = 'drop',
  }: {
    spotify: SpotifyAdapter;
    uri: string;
    /** the card's own name and picture, until (or where) Spotify says better */
    shown?: { name: string; coverUrl: string | null };
    onclose: () => void;
    onready?: () => void;
    /** 'sleeve': the back of a record turned over (src/twod/pull.ts), filling its box, no notch */
    variant?: 'drop' | 'sleeve';
  } = $props();

  const isList = $derived(uri.startsWith('spotify:playlist:'));
  const what = $derived(isList ? 'playlist' : 'album');
  /** past this many songs, the list reads row by row (it will scroll) */
  const LONG = 40;

  // svelte-ignore state_referenced_locally (fixed for the drop-down's life)
  const player = createPlayer(spotify, 700);
  onDestroy(() => player.stop());

  let album = $state.raw<Album | null>(null);
  let failed = $state(false);
  $effect(() => {
    let current = true;
    (uri.startsWith('spotify:playlist:') ? spotify.playlist(uri) : spotify.album(uri)).then(
      (a) => {
        if (!current) return;
        album = a;
        void tick().then(() => onready?.());
      },
      () => current && (failed = true),
    );
    return () => {
      current = false;
    };
  });

  const discs = $derived(album ? byDisc(album.songs) : []);
  // your plays of each song (the 2D view's play log); a playlist you've played from gets the Plays column
  let plays = $state.raw<PlayCounts>(new Map());
  $effect(() => {
    if (!isList) return;
    let current = true;
    const read = () => void playCounts().then((p) => current && (plays = p));
    read();
    const again = () => setTimeout(read);
    window.addEventListener('accueil:stats', again);
    return () => {
      current = false;
      window.removeEventListener('accueil:stats', again);
    };
  });
  const counted = $derived(!!album?.songs.some((x) => plays.get(x.uri)));
  /** a playlist whose songs say when they were added gets the Date added column */
  const dated = $derived(!!album?.songs.some((x) => x.addedAt));
  const headed = $derived(discHeadings(discs));
  const playingHere = $derived(player.now.contextUri === uri || player.now.track?.album.uri === uri);
  const playingSong = $derived(player.now.track?.uri ?? null);
  const total = $derived(discs.reduce((sum, d) => sum + d.ms, 0));
  const name = $derived(album?.name || shown.name);
  const cover = $derived(album?.coverUrl ?? shown.coverUrl);
  /** 66:17, or past ten hours of music, 28 h 5 min */
  const length = (ms: number) => (ms >= 36_000_000 ? `${Math.floor(ms / 3_600_000)} h ${Math.round((ms % 3_600_000) / 60_000)} min` : clock(ms));
  /** on an album, a song's artists when they aren't just the album's (a feature, a split) */
  const featured = (song: { artists: { name: string; uri: string }[] }) =>
    album && song.artists.map((a) => a.uri).join() !== album.artists.map((a) => a.uri).join() ? song.artists : null;

  // like Spotify's lists: names open their pages, a right-click opens Spotify's own menu for what's under it
  function go(e: MouseEvent, uri: string): void {
    e.preventDefault();
    e.stopPropagation();
    if (!pageOf(uri)) return;
    // the name flies to its place on Spotify's page (lib/fly.ts), then the drop-down goes
    void flyTo(spotify, uri, e.currentTarget as Element);
    onclose();
  }
  const menu = (uri: string) => (e: MouseEvent) => void spotifyMenu(uri, e);
  function rowKey(e: KeyboardEvent, uri: string): void {
    if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    play(uri);
  }
  const play = (from?: string) => void spotify.playAlbum(uri, from).then(player.refresh, () => {});
  const openPage = () => {
    const page = pageOf(uri);
    if (page) spotify.navigate(page);
    onclose();
  };
</script>

{#snippet link(uri: string, text: string)}<a class="lnk" href={pageOf(uri) ?? undefined} onclick={(e) => go(e, uri)} oncontextmenu={menu(uri)}>{text}</a>{/snippet}
{#snippet artistLinks(artists: { name: string; uri: string }[])}{#each artists as a, i (i)}{#if i}{', '}{/if}{#if a.uri}{@render link(a.uri, a.name)}{:else}{a.name}{/if}{/each}{/snippet}

<section class="drop" class:sleeve={variant === 'sleeve'} aria-label={name ? `${name}, its songs` : what}>
  <button class="x" type="button" onclick={onclose} aria-label="Close" title="Close (Esc)"><Icon name="x" size={17} /></button>
  <div class="slv">
    <Sleeve image={cover} title={name} record spinning={playingHere && !player.now.paused} label={name ? `${album?.artists[0]?.name ?? ''} ★ ${name} ★` : ''} />
  </div>
  <div class="body">
    {#if album}
      <!-- svelte-ignore a11y_no_static_element_interactions (the right-click is a shortcut to Spotify's menu) -->
      <header oncontextmenu={menu(uri)}>
        <h3>{name}</h3>
        <p class="by">{#if album.artists.length}{isList ? 'By ' : ''}{@render artistLinks(album.artists)} · {/if}{album.songs.length} songs · {length(total)}</p>
        <div class="acts">
          <button class="pri" type="button" onclick={() => play()}><Icon name="play" size={14} /> Play {what}</button>
          <button class="ghost" type="button" onclick={openPage}>Open {what} page</button>
        </div>
      </header>
      {#if isList}
        <!-- a playlist: Spotify's own columns, # · Title (its cover, its artists) · Album · Date added · ⏱ -->
        <div class="songs table" class:long={album.songs.length > LONG} class:dated class:counted role="table" aria-label="{name}, its songs">
          <div class="th" role="row">
            <span class="n" role="columnheader">#</span>
            <span role="columnheader">Title</span>
            <span class="alb" role="columnheader">Album</span>
            {#if dated}<span class="when" role="columnheader">Date added</span>{/if}
            {#if counted}<span class="pl" role="columnheader">Plays</span>{/if}
            <span class="d" role="columnheader" aria-label="Duration" title="Duration"><Icon name="clock" size={15} /></span>
          </div>
          <ol class="rows">
            {#each album.songs as song, i (i)}
              <li>
                <div role="button" tabindex="0" class="song" aria-current={song.uri === playingSong} onclick={() => play(song.uri)} onkeydown={(e) => rowKey(e, song.uri)} oncontextmenu={menu(song.uri)} title="Play from {song.name}">
                  <span class="n">{#if song.uri === playingSong}<span class="eq" class:still={player.now.paused}><i></i><i></i><i></i></span>{:else}{song.n}{/if}</span>
                  <span class="tt">
                    {#if song.coverUrl}<img src={song.coverUrl} alt="" loading="lazy" />{:else}<span class="ph" aria-hidden="true"></span>{/if}
                    <span class="t"><span class="nm">{@render link(song.uri, song.name)}</span><small class="a">{@render artistLinks(song.artists)}</small></span>
                  </span>
                  <span class="alb">{#if song.album.uri}{@render link(song.album.uri, song.album.name)}{:else}{song.album.name}{/if}</span>
                  {#if dated}<span class="when">{song.addedAt ? addedWhen(song.addedAt) : ''}</span>{/if}
                  {#if counted}<span class="pl">{plays.get(song.uri)?.toLocaleString('en') ?? ''}</span>{/if}
                  <span class="d">{clock(song.durationMs)}</span>
                </div>
              </li>
            {/each}
          </ol>
        </div>
      {:else}
        <div class="songs" class:long={album.songs.length > LONG}>
          {#each discs as disc (disc.number)}
            <ol class="disc" aria-label={headed ? `Disc ${disc.number}` : undefined}>
              {#if headed}<li class="dh" aria-hidden="true">Disc {disc.number}</li>{/if}
              {#each disc.tracks as song (song.uri)}
                <li>
                  <div role="button" tabindex="0" class="song" aria-current={song.uri === playingSong} onclick={() => play(song.uri)} onkeydown={(e) => rowKey(e, song.uri)} oncontextmenu={menu(song.uri)} title="Play from {song.name}">
                    <span class="n">{#if song.uri === playingSong}<span class="eq" class:still={player.now.paused}><i></i><i></i><i></i></span>{:else}{song.n}{/if}</span>
                    <span class="t">{@render link(song.uri, song.name)}{#if featured(song)}<small class="a">{@render artistLinks(featured(song)!)}</small>{/if}</span>
                    <span class="d">{clock(song.durationMs)}</span>
                  </div>
                </li>
              {/each}
            </ol>
          {/each}
        </div>
      {/if}
    {:else if failed}
      <p class="calm">Couldn't read this {what} just now. <button class="ghost" type="button" onclick={openPage}>Open its page</button></p>
    {:else}
      <p class="calm">Taking the record out…</p>
    {/if}
  </div>
</section>

<style>
  .drop {
    position: relative;
    display: grid;
    grid-template-columns: 180px minmax(0, 1fr);
    gap: 28px;
    margin: 14px 2px 18px;
    padding: 24px 28px 22px 24px;
    border-radius: 14px;
    background: var(--nib-panel);
    color: var(--nib-ink);
    box-shadow:
      inset 0 0 0 1px var(--nib-line),
      0 24px 50px -24px color-mix(in srgb, var(--nib-shade) 70%, transparent);
    font: 14px/1.45 'Manrope', system-ui, sans-serif;
    animation: unfold 260ms cubic-bezier(0.2, 0.8, 0.2, 1);
    transform-origin: var(--nib-notch, 50%) top;
    box-sizing: border-box;
  }
  /* the notch, pointing up at the card */
  .drop::before {
    content: '';
    position: absolute;
    top: -9px;
    left: calc(var(--nib-notch, 50%) - 10px);
    width: 20px;
    height: 20px;
    background: var(--nib-panel);
    box-shadow: inset 1px 1px 0 var(--nib-line);
    transform: rotate(45deg);
    border-radius: 3px 0 0 0;
  }
  @keyframes unfold {
    from {
      opacity: 0;
      transform: scaleY(0.92) translateY(-6px);
    }
  }
  .x {
    position: absolute;
    top: 10px;
    right: 10px;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    border: 0;
    background: var(--nib-glass);
    color: var(--nib-ink);
    display: grid;
    place-items: center;
    cursor: pointer;
  }
  .x:hover {
    background: var(--nib-glass2);
  }
  .slv {
    width: 150px;
    align-self: start;
    --out: 0.22;
  }
  .drop:hover .slv {
    --out: 0.3;
  }
  /* no taller than the view (src/twod/drop.ts works it out; less the margins and padding): the song list shrinks
     to fit and scrolls inside, with its own scrollbar */
  .body {
    min-width: 0;
    min-height: 0;
    max-height: calc(var(--nib-drop-max, 100000px) - 32px - 46px);
    display: flex;
    flex-direction: column;
  }
  header {
    flex: none;
    margin-bottom: 14px;
    padding-right: 36px;
  }
  h3 {
    margin: 0;
    font: 500 26px/1.1 'Fraunces', serif;
  }
  .by {
    margin: 4px 0 12px;
    color: var(--nib-muted);
    font-size: 13px;
  }
  .acts {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .acts button,
  .calm button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    border: 0;
    border-radius: 999px;
    padding: 8px 16px;
    font: 700 13px 'Manrope', sans-serif;
    cursor: pointer;
  }
  .pri {
    background: var(--nib-brass);
    color: var(--nib-on-brass);
  }
  .ghost {
    background: var(--nib-glass);
    color: var(--nib-ink);
  }
  .ghost:hover {
    background: var(--nib-glass2);
  }
  /* the songs flow down in columns, iTunes-style; a disc never splits across a column where it can help it */
  /* (no overscroll-behavior: with nothing to scroll inside, it would swallow the wheel and the page wouldn't move) */
  .songs {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    columns: 2 260px;
    column-gap: 28px;
    column-rule: 1px solid var(--nib-line);
  }
  /* a long list reads row by row (left to right, then down), so scrolling keeps its order */
  .songs.long {
    columns: auto;
    column-rule: none;
  }
  .songs.long .disc {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    column-gap: 28px;
  }
  .songs.long .dh {
    grid-column: 1 / -1;
  }
  .disc {
    margin: 0 0 10px;
    padding: 0;
    list-style: none;
  }
  .dh {
    break-after: avoid;
    margin: 2px 0 4px;
    padding: 0 8px;
    font: italic 400 14px 'Fraunces', serif;
    color: var(--nib-brass);
  }
  .song {
    display: grid;
    grid-template-columns: 26px minmax(0, 1fr) auto;
    align-items: baseline;
    gap: 6px;
    width: 100%;
    padding: 5px 8px;
    border: 0;
    border-radius: 6px;
    background: none;
    color: var(--nib-ink);
    font: inherit;
    text-align: left;
    cursor: pointer;
    break-inside: avoid;
  }
  /* names that open their pages: plain until pointed at, underlined then, as Spotify's */
  .lnk {
    color: inherit;
    text-decoration: none;
    cursor: pointer;
  }
  .lnk:hover {
    text-decoration: underline;
  }
  .song:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: -2px;
  }
  .song:hover {
    background: var(--nib-glass);
  }
  .song[aria-current='true'] {
    background: color-mix(in srgb, var(--nib-brass) 16%, transparent);
    color: var(--nib-brass);
    font-weight: 700;
  }
  .n {
    color: var(--nib-muted);
    font-variant-numeric: tabular-nums;
    text-align: right;
    padding-right: 4px;
  }
  .t {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* a playlist song's artist, after its name */
  .a {
    margin-left: 8px;
    color: var(--nib-muted);
    font-size: 12px;
    font-weight: 400;
  }
  .d {
    color: var(--nib-muted);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }
  /* a playlist, as Spotify lays one out: a row of headings that stays put, then one song to a row in columns.
     Narrow, Album and Date added step aside. */
  .songs.table {
    columns: auto;
    column-rule: none;
    container-type: inline-size;
    --cols: 34px minmax(0, 4fr) minmax(0, 3fr) 56px;
  }
  .songs.table.dated {
    --cols: 34px minmax(0, 4fr) minmax(0, 3fr) minmax(0, 1.7fr) 56px;
  }
  .songs.table.counted {
    --cols: 34px minmax(0, 4fr) minmax(0, 3fr) 64px 56px;
  }
  .songs.table.dated.counted {
    --cols: 34px minmax(0, 4fr) minmax(0, 3fr) minmax(0, 1.7fr) 64px 56px;
  }
  /* your plays: right-aligned figures, as Spotify's album pages count them */
  .pl {
    text-align: right;
    color: var(--nib-muted);
    font-size: 13px;
    font-weight: 400;
    font-variant-numeric: tabular-nums;
  }
  .th,
  .table .song {
    display: grid;
    grid-template-columns: var(--cols);
    gap: 16px;
    align-items: center;
  }
  .th {
    position: sticky;
    top: 0;
    z-index: 1;
    padding: 6px 12px 8px;
    margin-bottom: 6px;
    background: var(--nib-panel);
    border-bottom: 1px solid var(--nib-line);
    color: var(--nib-muted);
    font: 600 12.5px 'Manrope', sans-serif;
  }
  .th .d {
    display: flex;
    justify-content: flex-end;
  }
  .rows {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .table .song {
    padding: 6px 12px;
  }
  .tt {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }
  .tt img,
  .tt .ph {
    flex: none;
    width: 40px;
    height: 40px;
    border-radius: 4px;
    object-fit: cover;
    background: var(--nib-glass2);
  }
  .table .t {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .nm {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .table .a {
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 13px;
  }
  .table .song[aria-current='true'] .a {
    color: var(--nib-muted);
  }
  .alb,
  .when {
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    color: var(--nib-muted);
    font-size: 13px;
    font-weight: 400;
  }
  .table .d {
    text-align: right;
  }
  @container (max-width: 560px) {
    .th,
    .table .song {
      grid-template-columns: 34px minmax(0, 1fr) 56px;
    }
    .alb,
    .when,
    .pl {
      display: none;
    }
  }
  /* the playing song's little equaliser (still when paused) */
  .eq {
    display: inline-flex;
    align-items: flex-end;
    gap: 2px;
    height: 11px;
  }
  .eq i {
    width: 3px;
    height: 100%;
    background: var(--nib-brass);
    transform-origin: bottom;
    animation: eq 0.9s ease-in-out infinite alternate;
  }
  .eq i:nth-child(2) {
    animation-delay: -0.3s;
  }
  .eq i:nth-child(3) {
    animation-delay: -0.6s;
  }
  .eq.still i {
    animation-play-state: paused;
  }
  @keyframes eq {
    from {
      transform: scaleY(0.25);
    }
  }
  .calm {
    color: var(--nib-muted);
    font: italic 400 15px 'Fraunces', serif;
  }
  /* the back of a record pulled out: the whole box, the songs scrolling inside */
  .drop.sleeve {
    grid-template-columns: 240px minmax(0, 1fr);
    height: 100%;
    margin: 0;
    grid-template-rows: minmax(0, 1fr);
    padding: 32px 36px 28px 32px;
    animation: none;
    box-shadow: inset 0 0 0 1px var(--nib-line);
  }
  .drop.sleeve::before {
    display: none;
  }
  .drop.sleeve .body {
    max-height: none;
    height: 100%;
  }
  .drop.sleeve .slv {
    width: min(220px, 100%);
  }
  .drop.sleeve h3 {
    font-size: 34px;
  }
  @media (max-width: 640px) {
    .drop {
      grid-template-columns: 1fr;
    }
    .slv {
      width: 120px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .drop,
    .eq i {
      animation: none;
    }
  }
</style>
