<!--
  #9: the iTunes drop-down, opened under an album or playlist card in the 2D view (src/twod/drop.ts places it), and the
  back of nibify's own sleeve (src/twod/pull.ts, variant 'sleeve'). In its cover's own colours: the sleeve large on the
  left with its record peeking out (turning while it plays), its cover, blurred, behind it, and its songs on the right:
  an album's in columns by disc (lib/byDisc.ts, ported), a playlist's in Spotify's own columns. The playing song shows
  how far it is. An artist's name opens their discography (lib/discography.ts); a song's and an album's their pages.
  Shuffle plays it in any order; a song's ＋ puts it in the queue; a long playlist has a field to find a song in it, and a
  button to the one playing. Long playlists are put in a few songs at a time, and only what's in sight is drawn.
-->
<script lang="ts">
  import { onDestroy, tick } from 'svelte';
  import Cover from './Cover.svelte';
  import { byDisc, discHeadings } from '../lib/byDisc';
  import { discographyOf, openDiscography, warmDiscography } from '../lib/discography';
  import { addedWhen, clock } from '../lib/format';
  import { createPlayer } from '../lib/player.svelte';
  import { playCounts, type PlayCounts } from '../lib/plays';
  import { readRecord } from '../lib/records';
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
    onfill,
    onready,
    variant = 'drop',
  }: {
    spotify: SpotifyAdapter;
    uri: string;
    /** the card's own name and picture, until (or where) Spotify says better */
    shown?: { name: string; coverUrl: string | null };
    /** `leaving`: a page was opened from it, so there's nothing to go back to */
    onclose: (leaving?: boolean) => void;
    /** just before its songs are put in, and once they are */
    onfill?: () => void;
    onready?: () => void;
    /** 'sleeve': the back of a record turned over (src/twod/pull.ts), filling its box, no notch */
    variant?: 'drop' | 'sleeve';
  } = $props();

  const isList = $derived(uri.startsWith('spotify:playlist:'));
  const what = $derived(isList ? 'playlist' : 'album');
  /** past this many songs, the list reads row by row (it will scroll) */
  const LONG = 40;
  /** a playlist's songs put in at first (more than fit), then this many at a time once it's open */
  const FIRST = 40;
  const MORE = 20;
  const SETTLED_MS = 700;
  /** the rows that come in one after another */
  const RISING = 14;

  // svelte-ignore state_referenced_locally (fixed for the drop-down's life)
  const player = createPlayer(spotify, 700);
  onDestroy(() => player.stop());

  let album = $state.raw<Album | null>(null);
  let failed = $state(false);
  let count = $state(FIRST);
  $effect(() => {
    let current = true;
    readRecord(spotify, uri).then(
      (a) => {
        if (!current) return;
        onfill?.();
        album = a;
        void tick().then(() => onready?.());
      },
      () => current && (failed = true),
    );
    return () => {
      current = false;
    };
  });
  // the rest of a long playlist, once it has opened, a little at a time so nothing stutters
  $effect(() => {
    const all = isList ? (album?.songs.length ?? 0) : 0;
    if (all <= FIRST) return;
    let timer: ReturnType<typeof setTimeout>;
    const more = () => {
      count += MORE;
      if (count < all) timer = setTimeout(more, 30);
    };
    timer = setTimeout(more, SETTLED_MS);
    return () => clearTimeout(timer);
  });

  // ── find a song in a long playlist: by its name, its artists or its album ──
  const FINDS = 15;
  const canFind = $derived(isList && (album?.songs.length ?? 0) > FINDS);
  let find = $state('');
  const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const found = $derived.by(() => {
    const words = plain(find).split(/\s+/).filter(Boolean);
    if (!words.length || !album) return null;
    return album.songs.filter((s) => {
      const text = plain(`${s.name} ${s.artists.map((a) => a.name).join(' ')} ${s.album.name}`);
      return words.every((w) => text.includes(w));
    });
  });
  function findKey(e: KeyboardEvent): void {
    // (Spotify's own keys stay out of the field; Esc empties it before it closes anything)
    e.stopPropagation();
    if (e.key !== 'Escape') return;
    e.preventDefault();
    if (find) find = '';
    else onclose();
  }

  // ── a song's ＋: into the queue; it turns into a tick for a moment ──
  let queued = $state<string | null>(null);
  let queuedTimer: ReturnType<typeof setTimeout> | undefined;
  onDestroy(() => clearTimeout(queuedTimer));
  function enqueue(e: MouseEvent, song: { uri: string }): void {
    e.stopPropagation();
    void spotify.addToQueue([song.uri]).then(
      () => {
        queued = song.uri;
        clearTimeout(queuedTimer);
        queuedTimer = setTimeout(() => (queued = null), 1600);
      },
      () => {},
    );
  }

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
  /** the record itself is what plays (not a song of it from somewhere else): the button then pauses it */
  const playsThis = $derived(player.now.contextUri === uri);
  const going = $derived(playsThis && !player.now.paused);
  /** how far the playing song is, 0–1 */
  const far = $derived(player.now.track?.durationMs ? Math.min(1, player.now.positionMs / player.now.track.durationMs) : 0);
  const total = $derived(discs.reduce((sum, d) => sum + d.ms, 0));
  const name = $derived(album?.name || shown.name);
  const cover = $derived(album?.coverUrl ?? shown.coverUrl);
  /** 66:17, or past ten hours of music, 28 h 5 min */
  const length = (ms: number) => (ms >= 36_000_000 ? `${Math.floor(ms / 3_600_000)} h ${Math.round((ms % 3_600_000) / 60_000)} min` : clock(ms));
  /** on an album, a song's artists when they aren't just the album's (a feature, a split) */
  const featured = (song: { artists: { name: string; uri: string }[] }) =>
    album && song.artists.map((a) => a.uri).join() !== album.artists.map((a) => a.uri).join() ? song.artists : null;

  // names open their pages (an artist's, the discography), a right-click opens Spotify's own menu for what's under it
  const hrefOf = (uri: string) => discographyOf(uri) ?? pageOf(uri);
  function go(e: MouseEvent, uri: string): void {
    e.preventDefault();
    e.stopPropagation();
    if (!hrefOf(uri)) return;
    // (a song's or an album's name flies to its place on Spotify's page: lib/fly.ts)
    if (!openDiscography(spotify, uri)) void flyTo(spotify, uri, e.currentTarget as Element);
    onclose(true);
  }
  const menu = (uri: string) => (e: MouseEvent) => void spotifyMenu(uri, e);
  function rowKey(e: KeyboardEvent, uri: string): void {
    if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    play(uri);
  }
  let rows = $state<HTMLElement>();
  /** where the playing song is in a long playlist (-1: it isn't) */
  const playingAt = $derived(canFind && playingSong ? album!.songs.findIndex((s) => s.uri === playingSong) : -1);
  async function toPlaying(): Promise<void> {
    find = '';
    count = Math.max(count, playingAt + 10);
    await tick();
    const row = rows?.children[playingAt] as HTMLElement | undefined;
    const list = rows?.parentElement;
    if (!row || !list) return;
    const still = matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    list.scrollTo?.({ top: row.offsetTop - list.clientHeight / 2 + row.offsetHeight / 2, behavior: still ? 'auto' : 'smooth' });
    row.querySelector<HTMLElement>('.song')?.focus({ preventScroll: true });
  }
  const shufflePlay = () => {
    if (!player.now.shuffle) spotify.setShuffle(true);
    play();
  };
  const play = (from?: string) => void spotify.playAlbum(uri, from).then(player.refresh, () => {});
  const toggle = () => {
    if (!playsThis) return play();
    spotify.togglePlay();
    player.refresh();
  };
  const openPage = () => {
    const page = pageOf(uri);
    if (page) spotify.navigate(page);
    onclose(true);
  };
</script>

{#snippet link(uri: string, text: string)}<a class="lnk" href={hrefOf(uri) ?? undefined} title={discographyOf(uri) ? `${text}: full discography` : undefined} onclick={(e) => go(e, uri)} onpointerenter={() => warmDiscography(uri)} onfocus={() => warmDiscography(uri)} oncontextmenu={menu(uri)}>{text}</a>{/snippet}
{#snippet artistLinks(artists: { name: string; uri: string }[])}{#each artists as a, i (i)}{#if i}{', '}{/if}{#if a.uri}{@render link(a.uri, a.name)}{:else}{a.name}{/if}{/each}{/snippet}
{#snippet adder(song: { uri: string; name: string })}<button class="q" class:done={queued === song.uri} type="button" onclick={(e) => enqueue(e, song)} onkeydown={(e) => e.stopPropagation()} aria-label="Add {song.name} to the queue" title={queued === song.uri ? 'In the queue' : 'Add to queue'}><Icon name={queued === song.uri ? 'check' : 'plus'} size={15} /></button>{/snippet}
{#snippet number(song: { uri: string; n: number })}<span class="n" class:on={song.uri === playingSong}>{#if song.uri === playingSong}<span class="eq" class:still={player.now.paused}><i></i><i></i><i></i></span>{:else}{song.n}{/if}</span>{/snippet}

<section class="drop" class:sleeve={variant === 'sleeve'} aria-label={name ? `${name}, its songs` : what}>
  <button class="x" type="button" onclick={() => onclose()} aria-label="Close" title="Close (Esc)"><Icon name="x" size={17} /></button>
  <div class="slv">
    <Sleeve image={cover} title={name} record spinning={playingHere && !player.now.paused} label={name ? `${album?.artists[0]?.name ?? ''} ★ ${name} ★` : ''} />
  </div>
  <!-- svelte-ignore a11y_no_static_element_interactions (the right-click is a shortcut to Spotify's menu) -->
  <header oncontextmenu={menu(uri)}>
    <h3>{name}</h3>
    {#if album}
      {#if album.artists.length}<p class="by">{isList ? 'By ' : ''}{@render artistLinks(album.artists)}</p>{/if}
      <p class="meta">{album.songs.length} {album.songs.length === 1 ? 'song' : 'songs'} · {length(total)}</p>
    {/if}
    <div class="acts">
      <button class="pri" type="button" onclick={toggle}><Icon name={going ? 'pause' : 'play'} size={16} /> {going ? 'Pause' : playsThis ? 'Resume' : `Play ${what}`}</button>
      <button class="ghost" type="button" onclick={shufflePlay} title="Play the {what} in any order"><Icon name="shuffle" size={16} /> Shuffle</button>
      {#if playingAt >= 0}<button class="ghost" type="button" onclick={toPlaying}><Icon name="turntable" size={16} /> Now playing</button>{/if}
      <button class="page" type="button" onclick={openPage}>Open {what} page</button>
      {#if canFind}
        <label class="find"><Icon name="search" size={15} /><input type="text" placeholder="Find a song" aria-label="Find a song in {name}" bind:value={find} onkeydown={findKey} spellcheck="false" autocomplete="off" />{#if find}<button type="button" onclick={() => (find = '')} aria-label="Empty the field"><Icon name="x" size={13} /></button>{/if}</label>
      {/if}
    </div>
  </header>
  <div class="body" style:--far={far}>
    {#if album}
      {#if isList}
        <!-- a playlist: Spotify's own columns, # · Title (its cover, its artists) · Album · Date added · ⏱ -->
        <div class="songs table" class:dated class:counted role="table" aria-label="{name}, its songs">
          <div class="th" role="row">
            <span class="n" role="columnheader">#</span>
            <span role="columnheader">Title</span>
            <span class="alb" role="columnheader">Album</span>
            {#if dated}<span class="when" role="columnheader">Date added</span>{/if}
            {#if counted}<span class="pl" role="columnheader">Plays</span>{/if}
            <span class="d" role="columnheader" aria-label="Duration" title="Duration"><Icon name="clock" size={15} /></span>
          </div>
          <!-- (as tall as all its songs from the start, so the scrollbar doesn't shift as they're put in) -->
          <ol class="rows" bind:this={rows} style:min-height="{(found ?? album.songs).length * 56}px">
            {#each found ?? album.songs.slice(0, count) as song, i (i)}
              <li class:rise={!found && i < RISING} style:--i={i < RISING ? i : undefined}>
                <div role="button" tabindex="0" class="song" aria-current={song.uri === playingSong} onclick={() => play(song.uri)} onkeydown={(e) => rowKey(e, song.uri)} oncontextmenu={menu(song.uri)} title="Play from {song.name}">
                  {@render number(song)}
                  <span class="tt">
                    {#if song.coverUrl}<Cover src={song.coverUrl} title={song.name} />{:else}<span class="ph" aria-hidden="true"></span>{/if}
                    <span class="t"><span class="nm">{@render link(song.uri, song.name)}</span><small class="a">{@render artistLinks(song.artists)}</small></span>
                  </span>
                  <span class="alb">{#if song.album.uri}{@render link(song.album.uri, song.album.name)}{:else}{song.album.name}{/if}</span>
                  {#if dated}<span class="when">{song.addedAt ? addedWhen(song.addedAt) : ''}</span>{/if}
                  {#if counted}<span class="pl">{plays.get(song.uri)?.toLocaleString('en') ?? ''}</span>{/if}
                  <span class="d">{@render adder(song)}{clock(song.durationMs)}</span>
                </div>
              </li>
            {/each}
          </ol>
          {#if found && !found.length}<p class="calm" role="status">Nothing in here called “{find.trim()}”.</p>{/if}
        </div>
      {:else}
        <div class="songs" class:long={album.songs.length > LONG}>
          {#each discs as disc (disc.number)}
            <ol class="disc" aria-label={headed ? `Disc ${disc.number}` : undefined}>
              {#if headed}<li class="dh" aria-hidden="true">Disc {disc.number}</li>{/if}
              {#each disc.tracks as song, i (song.uri)}
                <li class:rise={i < RISING} style:--i={i < RISING ? i : undefined}>
                  <div role="button" tabindex="0" class="song" aria-current={song.uri === playingSong} onclick={() => play(song.uri)} onkeydown={(e) => rowKey(e, song.uri)} oncontextmenu={menu(song.uri)} title="Play from {song.name}">
                    {@render number(song)}
                    <span class="t">{@render link(song.uri, song.name)}{#if featured(song)}<small class="a">{@render artistLinks(featured(song)!)}</small>{/if}</span>
                    <span class="d">{@render adder(song)}{clock(song.durationMs)}</span>
                  </div>
                </li>
              {/each}
            </ol>
          {/each}
        </div>
      {/if}
    {:else if failed}
      <p class="calm">Couldn't read this {what} just now.</p>
    {:else}
      <!-- (where the songs will be, while Spotify is asked) -->
      <div class="wait" role="status" aria-label="Taking the record out…">
        {#each { length: 8 } as _, i (i)}<span class="bar" style:--i={i} style:width="{88 - ((i * 23) % 37)}%"></span>{/each}
      </div>
    {/if}
  </div>
</section>

<style>
  .drop {
    /* its own cover, blurred (lib/room.svelte.ts gives it, already blurred, so it costs nothing to draw), under the
       panel's colour: seen round the sleeve, gone where the songs are read */
    --wall: linear-gradient(90deg, color-mix(in srgb, var(--nib-panel) 55%, transparent) 0, color-mix(in srgb, var(--nib-panel) 78%, transparent) 180px, var(--nib-panel) 330px);
    position: relative;
    display: grid;
    grid-template: 'slv head' auto 'slv songs' minmax(0, 1fr) / 252px minmax(0, 1fr);
    column-gap: 72px;
    /* no taller than the view (src/twod/drop.ts works it out; less the margins): the songs shrink to fit and scroll
       inside, with their own scrollbar */
    max-height: calc(var(--nib-drop-max, 100000px) - 40px);
    margin: 18px 2px 22px;
    padding: 30px 32px 26px 30px;
    border-radius: 20px;
    background:
      var(--wall),
      var(--nib-page-cover, none) center / cover no-repeat,
      var(--nib-panel);
    color: var(--nib-ink);
    box-shadow:
      inset 0 0 0 1px var(--nib-line),
      0 34px 60px -30px color-mix(in srgb, var(--nib-shade) 85%, transparent);
    font: 14px/1.45 'Manrope', system-ui, sans-serif;
    text-align: left;
    animation: unfold 380ms cubic-bezier(0.16, 1, 0.3, 1);
    transform-origin: var(--nib-notch, 50%) top;
    box-sizing: border-box;
  }
  .drop *,
  .drop *::before {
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
    /* (only the half that stands out of the box) */
    clip-path: polygon(0 0, 100% 0, 0 100%);
    border-radius: 3px 0 0 0;
  }
  @keyframes unfold {
    from {
      opacity: 0;
      transform: translateY(-18px) scale(0.975);
    }
    /* (solid early on, so the covers sliding away under it don't show through) */
    30% {
      opacity: 1;
    }
  }
  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
  }
  .x {
    position: absolute;
    top: 16px;
    right: 16px;
    z-index: 2;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    border: 0;
    background: var(--nib-glass);
    color: var(--nib-ink);
    display: grid;
    place-items: center;
    cursor: pointer;
    transition: transform 0.3s cubic-bezier(0.3, 1.5, 0.5, 1);
  }
  .x:hover {
    background: var(--nib-glass2);
    transform: rotate(90deg);
  }
  .slv {
    grid-area: slv;
    align-self: start;
    --out: 0.2;
  }
  .drop:hover .slv {
    --out: 0.25;
  }
  header {
    grid-area: head;
    min-width: 0;
    margin-bottom: 20px;
    padding-right: 48px;
  }
  h3 {
    margin: 0;
    font: 500 clamp(28px, 3.2vw, 46px) / 1.05 'Fraunces', serif;
    letter-spacing: -0.02em;
    text-wrap: balance;
    overflow-wrap: anywhere;
    /* (a very long name: three lines at most) */
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    overflow: hidden;
    padding-bottom: 0.12em;
  }
  .by {
    margin: 6px 0 0;
    font-size: 17px;
    font-weight: 600;
  }
  .meta {
    margin: 4px 0 0;
    color: var(--nib-muted);
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }
  .acts {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 18px;
  }
  .acts button {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 42px;
    border: 0;
    border-radius: 999px;
    padding: 0 20px;
    font: 700 14px 'Manrope', sans-serif;
    cursor: pointer;
    transition: transform 0.2s cubic-bezier(0.3, 1.5, 0.5, 1);
  }
  .acts button:hover {
    transform: scale(1.04);
  }
  .acts button:active {
    transform: scale(0.97);
  }
  button:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
  .pri {
    background: var(--nib-brass);
    color: var(--nib-on-brass);
  }
  .find {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 0 1 260px;
    min-width: 170px;
    height: 42px;
    margin-left: auto;
    padding: 0 8px 0 14px;
    border-radius: 999px;
    background: var(--nib-glass);
    color: var(--nib-muted);
    cursor: text;
  }
  .find:focus-within {
    color: var(--nib-ink);
    box-shadow: inset 0 0 0 2px var(--nib-brass);
  }
  .find input {
    flex: 1;
    min-width: 0;
    padding: 0;
    border: 0;
    outline: none;
    background: none;
    color: var(--nib-ink);
    font: 500 14px 'Manrope', sans-serif;
  }
  .find input::placeholder {
    color: var(--nib-muted);
  }
  .acts .find button {
    display: grid;
    place-items: center;
    width: 26px;
    min-height: 26px;
    padding: 0;
    background: none;
    color: inherit;
  }
  .ghost {
    background: var(--nib-glass);
    color: var(--nib-ink);
  }
  .ghost:hover {
    background: var(--nib-glass2);
  }
  /* (the way to Spotify's own page: there, but quiet) */
  .acts .page {
    padding: 0 8px;
    background: none;
    color: var(--nib-muted);
    font-weight: 500;
    font-size: 13px;
  }
  .acts .page:hover {
    color: var(--nib-ink);
    text-decoration: underline;
    text-underline-offset: 0.2em;
    transform: none;
  }
  .body {
    grid-area: songs;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    container-type: inline-size;
  }
  /* the songs flow down in columns, iTunes-style; a disc never splits across a column where it can help it */
  /* (no overscroll-behavior: with nothing to scroll inside, it would swallow the wheel and the page wouldn't move) */
  .songs {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    columns: 2 300px;
    column-gap: 32px;
  }
  /* (a wide window: three, so a song's name and its length stay near each other) */
  @container (min-width: 1240px) {
    .songs {
      columns: 3 340px;
    }
  }
  /* a long list reads row by row (left to right, then down), so scrolling keeps its order */
  .songs.long {
    columns: auto;
  }
  .songs.long .disc {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(max(300px, 24%), 1fr));
    column-gap: 32px;
  }
  .songs.long .dh {
    grid-column: 1 / -1;
  }
  .rise {
    animation: rise 420ms cubic-bezier(0.16, 1, 0.3, 1) both;
    animation-delay: calc(60ms + var(--i) * 22ms);
  }
  .disc {
    margin: 0 0 10px;
    padding: 0;
    list-style: none;
  }
  .dh {
    break-after: avoid;
    margin: 2px 0 4px;
    padding: 0 12px;
    font: italic 400 15px 'Fraunces', serif;
    color: var(--nib-brass);
  }
  .song {
    position: relative;
    display: grid;
    grid-template-columns: 26px minmax(0, 1fr) auto;
    align-items: center;
    gap: 12px;
    width: 100%;
    min-height: 40px;
    padding: 4px 12px;
    border: 0;
    border-radius: 10px;
    background: none;
    color: var(--nib-ink);
    font: inherit;
    text-align: left;
    cursor: pointer;
    break-inside: avoid;
    overflow: hidden;
  }
  /* names that open their pages: plain until pointed at, underlined then, as Spotify's */
  .lnk {
    color: inherit;
    text-decoration: none;
    cursor: pointer;
  }
  .lnk:hover,
  .lnk:focus-visible {
    text-decoration: underline;
    text-underline-offset: 0.18em;
  }
  .by .lnk:hover {
    color: var(--nib-brass);
  }
  .song:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: -2px;
  }
  .song:hover {
    background: var(--nib-glass);
  }
  .song[aria-current='true'] {
    background: color-mix(in srgb, var(--nib-brass) 12%, transparent);
    color: var(--nib-brass);
    font-weight: 700;
  }
  /* how far the playing song is, along its row's foot */
  .song[aria-current='true']::after {
    content: '';
    position: absolute;
    inset: auto 0 0;
    height: 2px;
    background: var(--nib-brass);
    transform: scaleX(var(--far, 0));
    transform-origin: 0 50%;
    transition: transform 700ms linear;
  }
  .n {
    position: relative;
    text-align: right;
    color: var(--nib-muted);
    font-variant-numeric: tabular-nums;
  }
  /* the number gives way to ▶ */
  .song:is(:hover, :focus-visible) .n:not(.on) {
    color: transparent;
  }
  .song:is(:hover, :focus-visible) .n:not(.on)::after {
    content: '';
    position: absolute;
    right: 0;
    top: 50%;
    width: 11px;
    height: 13px;
    translate: 0 -50%;
    background: var(--nib-ink);
    clip-path: polygon(0 0, 100% 50%, 0 100%);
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
    font-size: 12.5px;
    font-variant-numeric: tabular-nums;
  }
  /* ＋, beside the length, under the hand */
  .song .d {
    display: inline-flex;
    align-items: center;
    justify-content: flex-end;
    gap: 6px;
  }
  .q {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--nib-muted);
    opacity: 0;
    cursor: pointer;
    transition:
      opacity 120ms,
      background 120ms;
  }
  .song:is(:hover, :focus-within) .q,
  .q.done {
    opacity: 1;
  }
  .q:hover {
    background: var(--nib-glass2);
    color: var(--nib-ink);
  }
  .q.done {
    color: var(--nib-brass);
  }
  /* a playlist, as Spotify lays one out: a row of headings that stays put, then one song to a row in columns.
     Narrow, Album and Date added step aside. */
  .songs.table {
    position: relative;
    columns: auto;
    container-type: inline-size;
    --cols: 34px minmax(0, 4fr) minmax(0, 3fr) 84px;
  }
  .songs.table.dated {
    --cols: 34px minmax(0, 4fr) minmax(0, 3fr) minmax(0, 1.7fr) 84px;
  }
  .songs.table.counted {
    --cols: 34px minmax(0, 4fr) minmax(0, 3fr) 64px 84px;
  }
  .songs.table.dated.counted {
    --cols: 34px minmax(0, 4fr) minmax(0, 3fr) minmax(0, 1.7fr) 64px 84px;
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
    padding: 6px 12px 10px;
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
  /* (only the songs in sight are laid out and drawn; the rest keep their place) */
  .rows li:not(.rise) {
    content-visibility: auto;
    contain-intrinsic-size: auto 84px;
  }
  .table .song {
    height: 56px;
    padding: 0 12px;
  }
  .tt {
    display: flex;
    align-items: center;
    gap: 14px;
    min-width: 0;
  }
  .tt :global(.cover),
  .tt .ph {
    flex: none;
    width: 42px;
    height: 42px;
    border-radius: 6px;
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
  .table .nm {
    font-weight: 600;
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
    height: 12px;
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
  .wait {
    display: grid;
    align-content: start;
    gap: 22px;
    padding: 12px;
  }
  .bar {
    height: 14px;
    border-radius: 7px;
    background: var(--nib-glass2);
    animation: breathe 0.9s ease-in-out infinite alternate;
    animation-delay: calc(var(--i) * 90ms);
  }
  @keyframes breathe {
    to {
      opacity: 0.35;
    }
  }
  /* the back of a record pulled out: the whole box, the sleeve and its name down the left, the songs the height of
     it on the right */
  .drop.sleeve {
    --wall: linear-gradient(90deg, color-mix(in srgb, var(--nib-panel) 48%, transparent) 0, color-mix(in srgb, var(--nib-panel) 76%, transparent) 22%, var(--nib-panel) 36%);
    grid-template: 'slv songs' auto 'head songs' minmax(0, 1fr) / minmax(260px, 30%) minmax(0, 1fr);
    column-gap: clamp(48px, 6%, 96px);
    height: 100%;
    max-height: none;
    margin: 0;
    padding: 48px 40px 32px 48px;
    border-radius: inherit;
    animation: none;
    box-shadow: inset 0 0 0 1px var(--nib-line);
  }
  .drop.sleeve::before {
    display: none;
  }
  .drop.sleeve header {
    margin: 32px 0 0;
    padding: 0;
    overflow-y: auto;
  }
  .drop.sleeve .body {
    padding-top: 12px;
  }
  .drop.sleeve .slv {
    /* (never so tall that its name has no room under it) */
    width: min(88%, 42vh);
  }
  /* an album's songs in one column here: there's the height for them */
  .drop.sleeve .songs:not(.table, .long) {
    columns: auto;
  }
  .drop.sleeve .songs:not(.table) .song {
    min-height: 48px;
    font-size: 15px;
  }
  @media (max-width: 900px) {
    .drop {
      grid-template-columns: 150px minmax(0, 1fr);
      column-gap: 40px;
    }
    .drop.sleeve {
      grid-template-columns: 200px minmax(0, 1fr);
      padding: 28px 24px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .drop,
    .rise,
    .bar,
    .eq i {
      animation: none;
    }
    .x,
    .acts button,
    .song[aria-current='true']::after {
      transition: none;
    }
  }
</style>
