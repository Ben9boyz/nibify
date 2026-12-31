<!--
  nibify's own library list (the owner's ask, Reports 7–8), in place of Spotify's in every view its sort and view picker
  offers: list or grid, compact or default. Folders (when on) open here, with Back, in every view; with Folders off
  (#20), every playlist, by name. Spotify's sort is followed where nibify can (libraryView), its search box looks
  through every folder. A playlist opens Spotify's page; its play button plays it. While Spotify's library is collapsed,
  covers only. Songs and albums dragged from Spotify's pages (or nibify's queue) onto a playlist are added to it; a row
  dragged onto a folder moves into it. Right-click opens Spotify's own menu, and a row dragged out is Spotify's own drag.
-->
<script lang="ts">
  import { every } from '../lib/beat';
  import { timed } from '../lib/lag';
  import { playRecord } from '../lib/playRecord';
  import { canTake, dropped } from '../lib/drop';
  import { coversIn, folderSummary, libraryLevel, type LibraryView } from '../lib/libraryTree';
  import { coverSizes } from '../lib/imageUrl';
  import { settings } from '../lib/settings.svelte';
  import { intoPlaylist } from '../lib/intoPlaylist';
  import { offer } from '../lib/undo';
  import { pageOf } from '../lib/uri';
  import { tick } from 'svelte';
  import type { LibraryNode, SpotifyAdapter } from '../spotify/adapter';
  import { openInNibify } from '../lib/links';
  import Icon from './Icon.svelte';

  let { spotify, view }: { spotify: SpotifyAdapter; view: LibraryView & { collapsed?: boolean } } = $props();

  /** Spotify's own search box over the library (a playlist's page has one of the same name) */
  const SEARCH = '#Desktop_LeftSidebar_Id .x-filterBox-filterInput';

  let tree = $state.raw<LibraryNode[]>([]);
  let query = $state(document.querySelector<HTMLInputElement>(SEARCH)?.value ?? '');
  /** the folders opened, from the top: their addresses and names */
  let path = $state<{ uri: string; name: string }[]>([]);
  /** goes up to read the library again (it changes: Create, or elsewhere in Spotify) */
  let reloads = $state(0);

  /** the library as last read: read again and found the same (nearly always), nothing is drawn again */
  let readLast = '';
  $effect(() => {
    void reloads;
    let gone = false;
    spotify.libraryTree().then(
      (t) => {
        const now = JSON.stringify(t);
        if (gone || now === readLast) return;
        readLast = now;
        tree = t;
      },
      () => {},
    );
    return () => void (gone = true);
  });
  $effect(() => {
    return every(timed('library: reading it again', () => void (document.hidden || reloads++)), 30_000);
  });
  // what's typed in Spotify's search box (React may draw it afresh: heard on the document)
  $effect(() => {
    const typed = (e: Event) => {
      const t = e.target as Element | null;
      if (t instanceof HTMLInputElement && t.matches(SEARCH) && t.value !== query) {
        query = t.value;
        upto = FIRST;
      }
    };
    document.addEventListener('input', typed, true);
    return () => document.removeEventListener('input', typed, true);
  });

  const inFolder = $derived(settings.folders && !query.trim() && path.length > 0);
  const shown = $derived(libraryLevel(tree, { folders: settings.folders, at: inFolder ? path.map((f) => f.uri) : [], sort: view.sort, query }));
  /** so many rows at once, the rest a few at a time right after: a library of a thousand opened with a pause */
  const FIRST = 80;
  let upto = $state(FIRST);
  const drawn = $derived(shown.length > upto ? shown.slice(0, upto) : shown);
  $effect(() => {
    if (shown.length <= upto) return;
    const timer = setTimeout(() => (upto += FIRST), 16);
    return () => clearTimeout(timer);
  });
  const grid = $derived(view.layout === 'grid');
  /** a compact list has no covers, a compact grid no names (as Spotify's); collapsed, covers only */
  const covers = $derived(!!view.collapsed || grid || !view.compact);
  const names = $derived(!view.collapsed && !(grid && view.compact));
  /** the grid's tiles are the 2D view's own (the owner's ask): its markup, so cards.ts tilts and marks them as its own
   *  and nibify.css's one set of rules dresses both; a tile shows its name only, as the 2D view's do */
  const tiled = $derived(grid && !view.collapsed);

  let root: HTMLElement;
  /** what the library scrolls in (Spotify's own) */
  const scroller = () => {
    let el = root.parentElement;
    while (el && !/auto|scroll/.test(getComputedStyle(el).overflowY)) el = el.parentElement;
    return el;
  };
  /** where each folder's list above was left: how far down, and how many rows reach there */
  let left: { top: number; rows: number }[] = [];
  /** goes to the level at `to`, `top` down, the keyboard on `sel` (it was on a row that goes) */
  const show = async (to: typeof path, top: number, rows: number, sel: string) => {
    const on = document.activeElement;
    const had = on instanceof HTMLElement && root.contains(on);
    // (let go first: a row taken out with the keyboard still on it has the browser style the whole list again, halfway)
    if (had) on.blur();
    path = to;
    upto = Math.max(FIRST, rows);
    await tick();
    const box = scroller();
    if (box) box.scrollTop = top;
    if (had) root.querySelector<HTMLElement>(sel)?.focus({ preventScroll: true });
  };
  /** the keys twod/arrows.ts leaves to this: Down from the search box to the first row, and in a list, → into a folder
   *  and ← out of the one that's open */
  $effect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.defaultPrevented || !(e.target instanceof HTMLElement)) return;
      const row = root.contains(e.target) ? e.target.closest('li') : null;
      const on = row && e.target.matches('.open') ? shown.find((n) => n.uri === row.dataset.uri) : undefined;
      if (e.key === 'ArrowDown' && (e.target.matches(SEARCH) || (e.target.matches('.back') && root.contains(e.target)))) root.querySelector<HTMLElement>('.open')?.focus();
      else if (!grid && e.key === 'ArrowRight' && on?.kind === 'folder') open(on);
      else if (!grid && e.key === 'ArrowLeft' && on && inFolder) back();
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    document.addEventListener('keydown', keys, true);
    return () => document.removeEventListener('keydown', keys, true);
  });
  const back = () => {
    const from = path[path.length - 1]!;
    const { top, rows } = left.pop() ?? { top: 0, rows: 0 };
    void show(path.slice(0, -1), top, rows, `[data-uri="${CSS.escape(from.uri)}"] .open`);
  };
  const open = (n: LibraryNode) => {
    if (n.kind === 'folder') {
      const box = scroller();
      const list = root.querySelector('ul')!.scrollHeight;
      const top = box?.scrollTop ?? 0;
      left.push({ top, rows: box && list ? Math.ceil(((top + box.clientHeight) / list) * drawn.length) : 0 });
      void show([...path, { uri: n.uri, name: n.name }], 0, 0, '.back');
      return;
    }
    const page = pageOf(n.uri);
    if (page && !openInNibify(spotify, n.uri, root.querySelector(`[data-uri="${CSS.escape(n.uri)}"] img`))) spotify.navigate(page);
  };
  /** the playlist a drag is over, and what the last drop came to */
  let over = $state<string | null>(null);
  let said = $state('');
  let quiet: ReturnType<typeof setTimeout> | undefined;
  const say = (text: string) => {
    said = text;
    clearTimeout(quiet);
    quiet = setTimeout(() => (said = ''), 4000);
  };
  $effect(() => () => clearTimeout(quiet));

  /** the row of nibify's own being dragged, while it is */
  let lifted = $state<LibraryNode | null>(null);
  /** whether `inside` is `n` or lies in it */
  const within = (n: LibraryNode, inside: string): boolean => n.uri === inside || (n.kind === 'folder' && n.items.some((c) => within(c, inside)));

  const dragStart = (e: DragEvent, n: LibraryNode) => {
    lifted = n;
    spotify.dragLibraryItem(e, n.uri, n.name);
  };
  const menu = (e: MouseEvent, n: LibraryNode) => {
    if (spotify.libraryMenu({ uri: n.uri, kind: n.kind, name: n.name }, { x: e.clientX, y: e.clientY })) e.preventDefault();
  };

  const dragOver = (e: DragEvent, n: LibraryNode) => {
    if (lifted) {
      // (a row of the library: into a folder, not into itself or a folder of its own)
      if (n.kind !== 'folder' || within(lifted, n.uri)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      over = n.uri;
      return;
    }
    if (n.kind !== 'playlist' || !canTake(e.dataTransfer?.types ?? [])) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    over = n.uri;
  };
  const dragLeave = (e: DragEvent, n: LibraryNode) => {
    if (over === n.uri && !(e.currentTarget as Element).contains(e.relatedTarget as Node | null)) over = null;
  };
  const drop = async (e: DragEvent, n: LibraryNode) => {
    over = null;
    if (lifted) {
      const moving = lifted;
      lifted = null;
      if (n.kind !== 'folder' || within(moving, n.uri)) return;
      e.preventDefault();
      try {
        const back = await spotify.rememberPlaces([moving.uri]).catch(() => null);
        await spotify.moveToFolder(moving.uri, n.uri);
        reloads++;
        const text = `Moved ${moving.name} to ${n.name}`;
        if (!back) return say(text);
        offer({ what: 'a library move', text, undone: 'Back where it was', sorry: "Couldn't move it back", back: () => back().finally(() => reloads++) });
      } catch {
        say(`Couldn't move ${moving.name}`);
      }
      return;
    }
    if (n.kind !== 'playlist' || !e.dataTransfer) return;
    e.preventDefault();
    const { songs, albums } = dropped(e.dataTransfer);
    if (!songs.length && !albums.length) return;
    try {
      // (an album's songs, disc by disc, in order)
      const fromAlbums = (await Promise.all(albums.map((a) => spotify.album(a)))).flatMap((a) => [...a.songs].sort((x, y) => x.disc - y.disc || x.n - y.n).map((t) => t.uri));
      await intoPlaylist(spotify, n, [...songs, ...fromAlbums], say);
    } catch {
      say(`Couldn't add to ${n.name}`);
    }
  };

  /** what's playing, and whether it's going: its row says so, and its ▶ is a ⏸; so do the folders it's in */
  let from = $state<string | null>(null);
  let going = $state(false);
  $effect(() => {
    const look = () => {
      const now = spotify.nowPlaying();
      from = now.contextUri;
      going = !!now.track && !now.paused;
    };
    look();
    const stops = [spotify.onSongChange(look), spotify.onPlayPause(look)];
    return () => stops.forEach((s) => s());
  });
  const playing = (n: LibraryNode) => !!from && n.kind === 'playlist' && n.uri === from;
  const holds = (n: LibraryNode) => !!from && n.kind === 'folder' && within(n, from);

  const play = (e: MouseEvent, uri: string) => {
    e.stopPropagation();
    if (uri === from && going) return spotify.togglePlay();
    void playRecord(spotify, uri);
  };
</script>

<!-- (only those in view are loaded, each in Spotify's smallest copy that's sharp here; as Cover.svelte's) -->
{#snippet picture(src: string, cls: string)}
  {@const sizes = coverSizes(src)}
  <img
    class={cls}
    loading="lazy"
    decoding="async"
    sizes={sizes ? (grid ? 'auto, 200px' : 'auto, 64px') : undefined}
    srcset={sizes ?? undefined}
    {src}
    alt=""
    onerror={(e) => (e.currentTarget as Element).removeAttribute('srcset')} />
{/snippet}

{#snippet coverOf(n: LibraryNode)}
  {#if n.kind === 'folder'}
    {@const pics = coversIn(n)}
    {#if pics.length}
      <span class="cover mosaic" class:one={pics.length === 1}>
        {#each pics as c, i (i)}{@render picture(c, '')}{/each}
      </span>
    {:else}
      <span class="cover empty" aria-hidden="true"><Icon name="crate" size={grid && !view.compact ? 28 : 16} /></span>
    {/if}
  {:else if n.imageUrl}
    {@render picture(n.imageUrl, 'cover')}
  {:else}
    <span class="cover empty" aria-hidden="true"><Icon name="queue" size={grid && !view.compact ? 28 : 16} /></span>
  {/if}
{/snippet}

<div class="lib" bind:this={root} class:grid class:list={!grid} class:compact={view.compact} class:collapsed={view.collapsed}>
  {#if inFolder}
    <div class="folder-head">
      <button type="button" class="back" aria-label="Back" title="Back" onclick={back}><Icon name="back" size={14} /></button>
      <h3>{path[path.length - 1]!.name}</h3>
    </div>
  {/if}
  <!-- (another folder: a list of its own, so the one left goes in one piece, not a thousand rows one by one) -->
  {#key inFolder ? path[path.length - 1]!.uri : ''}
    <ul aria-label="Playlists" class:acc-tiles={tiled}>
      {#each drawn as n (n.uri)}
        <li
          class="item"
          class:playing={playing(n)}
          class:holds={holds(n)}
          class:acc-tile={tiled}
          data-uri={n.uri}
          class:drop={over === n.uri}
          draggable="true"
          ondragstart={(e) => dragStart(e, n)}
          ondragend={() => ((lifted = null), (over = null))}
          oncontextmenu={(e) => menu(e, n)}
          ondragover={(e) => dragOver(e, n)} ondragleave={(e) => dragLeave(e, n)} ondrop={(e) => drop(e, n)}>
          <button type="button" class="open" aria-label={n.name} aria-current={playing(n) ? 'true' : undefined} title={n.name} onclick={() => open(n)}>
            {#if covers}
              {#if tiled}<span class="acc-tile-img">{@render coverOf(n)}</span>{:else}{@render coverOf(n)}{/if}
            {/if}
            {#if names}
              <span class="text">
                <span class="name" class:acc-tile-name={tiled}>{n.name}</span>
                {#if n.kind === 'folder'}
                  <span class="sub" class:gone={tiled}>{folderSummary(n)}</span>
                {:else if !(view.compact && !grid)}
                  <!-- (a compact list leaves it out: the name gets the row, the owner's ask) -->
                  <span class="sub" class:gone={tiled}>{#if n.pinned && !grid}<span class="pin in" title="Pinned"><Icon name="pin" size={10} /></span>{/if}Playlist · {n.owner}</span>
                {/if}
              </span>
            {/if}
            {#if (playing(n) || holds(n)) && !grid && !view.collapsed}<span class="now" aria-hidden="true"><i></i><i></i><i></i></span>{/if}
            {#if n.kind === 'folder' && !grid && !view.collapsed}<span class="chev" aria-hidden="true"><Icon name="forward" size={12} /></span>{/if}
          </button>
          {#if n.kind === 'playlist' && covers && !view.compact && !view.collapsed}
            <button type="button" class="play" class:acc-tile-play={tiled} aria-label={!tiled && going && playing(n) ? `Pause ${n.name}` : `Play ${n.name}`} title={!tiled && going && playing(n) ? 'Pause' : 'Play'} onclick={(e) => play(e, n.uri)}><Icon name={!tiled && going && playing(n) ? 'pause' : 'play'} size={grid ? 14 : 12} /></button>
          {/if}
          {#if n.pinned && (grid || view.compact || n.kind === 'folder')}<span class="pin" title="Pinned"><Icon name="pin" size={10} /></span>{/if}
        </li>
      {/each}
    </ul>
  {/key}
  {#if query.trim() && tree.length && !shown.length}<p class="none">No playlist called “{query.trim()}”</p>{/if}
  {#if said}<p class="said" role="status">{said}</p>{/if}
</div>

<style>
  .lib {
    padding: 4px 8px 12px;
    color: var(--nib-ink);
    --cover: 44px;
  }
  .folder-head {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 4px 8px;
  }
  .folder-head h3 {
    margin: 0;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
    white-space: nowrap;
    font: var(--sk-weight, 500) 18px/1.3 var(--nib-display, 'Fraunces'), serif;
    letter-spacing: var(--sk-track, 0);
  }
  .back {
    flex: none;
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    padding: 0;
    border: 0;
    border-radius: var(--sk-btn-r, 50%);
    corner-shape: var(--sk-btn-c, round);
    background: var(--sk-btn, var(--nib-glass2));
    box-shadow: var(--sk-btn-edge, none);
    color: var(--nib-ink);
    cursor: pointer;
  }
  .back:hover {
    background: var(--sk-btn-on, var(--nib-raised));
    color: var(--sk-btn-ink, var(--nib-ink));
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    animation: come 0.16s ease-out;
  }
  /* (another folder's list: it only fades in, nothing moves) */
  @keyframes come {
    from {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    ul {
      animation: none;
    }
  }
  .grid ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(var(--tile, 128px), 1fr));
    gap: 8px;
  }
  .grid.compact ul {
    --tile: 64px;
    gap: 6px;
  }
  .item {
    position: relative;
  }
  .open {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 6px 8px;
    border: 0;
    border-radius: var(--sk-row-r, 10px);
    background: none;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }
  .list.compact .open {
    padding: 4px 8px;
  }
  .grid .open {
    flex-direction: column;
    align-items: stretch;
    gap: 2px;
    padding: 6px;
  }
  .grid.compact .open {
    padding: 3px;
  }
  .open:hover,
  .open:focus-visible {
    background: var(--sk-row, var(--nib-glass));
  }
  /* the one playing: its name in the room's colour, on a quiet row of its own */
  .list .playing .open {
    background: var(--sk-row, var(--nib-glass));
    box-shadow: var(--sk-btn-edge, none);
  }
  .list .playing .name {
    color: color-mix(in srgb, var(--nib-brass) 72%, var(--nib-ink));
  }
  /* three still bars, as Spotify marks it; a folder it's in has them too */
  .now {
    flex: none;
    display: flex;
    align-items: flex-end;
    gap: 2px;
    height: 12px;
    margin-left: auto;
    color: var(--nib-brass);
  }
  .now i {
    width: 3px;
    height: 60%;
    border-radius: 1px;
    background: currentColor;
  }
  .now i:nth-child(2) {
    height: 100%;
  }
  .now i:nth-child(3) {
    height: 40%;
  }
  .now + .chev {
    margin-left: 0;
  }
  .open:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: -2px;
  }
  /* (a tile, as the 2D view's: no box under the hand, it straightens and lifts instead) */
  .acc-tile .open:hover,
  .acc-tile .open:focus-visible {
    background: none;
  }
  .cover {
    display: block;
    flex: none;
    width: var(--cover);
    height: var(--cover);
    border-radius: var(--sk-cover-r, 6px);
    object-fit: cover;
    box-shadow: 0 2px 6px -2px color-mix(in srgb, var(--nib-shadow) 60%, transparent);
  }
  .grid .cover {
    width: 100%;
    height: 100%;
    margin: 0;
    border-radius: 0;
    box-shadow: none;
  }
  .gone {
    display: none;
  }
  .mosaic {
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-template-rows: 1fr 1fr;
    overflow: hidden;
    background: var(--nib-glass2);
  }
  .mosaic.one {
    grid-template-columns: 1fr;
    grid-template-rows: 1fr;
  }
  .mosaic img {
    width: 100%;
    height: 100%;
    min-width: 0;
    min-height: 0;
    object-fit: cover;
  }
  /* (two: side by side, the whole height; three: the first the whole height. Never a quarter left empty) */
  .mosaic img:first-child:is(:nth-last-child(2), :nth-last-child(3)),
  .mosaic img:first-child:nth-last-child(2) + img {
    grid-row: span 2;
  }
  .empty {
    display: grid;
    place-items: center;
    background: var(--nib-glass2);
    color: var(--nib-muted);
  }
  .text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .list.compact .text {
    flex-direction: row;
    align-items: baseline;
    gap: 6px;
  }
  .name,
  .sub {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
    white-space: nowrap;
  }
  .name {
    font: 600 14px 'Manrope', sans-serif;
  }
  .grid .name {
    font-size: 13px;
  }
  .sub {
    font: 500 12px 'Manrope', sans-serif;
    color: var(--nib-muted);
  }
  .grid .sub {
    font-size: 11px;
  }
  .chev {
    margin-left: auto;
    color: var(--nib-muted);
  }
  /* a playlist a drag is over */
  .drop .open {
    background: var(--nib-glass2);
    outline: 2px solid var(--nib-brass);
    outline-offset: -2px;
  }
  .said {
    position: sticky;
    bottom: 8px;
    margin: 8px 0 0;
    padding: 8px 10px;
    border: 1px solid var(--nib-line);
    border-radius: var(--sk-row-r, 8px);
    background: var(--nib-panel);
    color: var(--nib-ink);
    font: 600 12px 'Manrope', sans-serif;
  }
  .collapsed .said {
    display: none;
  }
  .play {
    position: absolute;
    display: grid;
    place-items: center;
    padding: 0;
    border: 0;
    border-radius: var(--sk-play-r, 50%);
    corner-shape: var(--sk-play-c, round);
    background: var(--sk-play, var(--nib-brass));
    color: var(--sk-play-ink, var(--nib-on-brass));
    box-shadow: var(--sk-play-edge, none);
    opacity: 0;
    transition: opacity 120ms ease;
    cursor: pointer;
  }
  /* on the cover: its lower right in the grid (the tile's width less its padding is the cover's height), its middle
     in the list */
  .grid .item {
    container-type: inline-size;
  }
  .grid .play {
    right: 12px;
    top: calc(100cqw - 44px);
    width: 32px;
    height: 32px;
  }
  .list .play {
    left: 16px;
    top: 14px;
    width: 28px;
    height: 28px;
  }
  .list .item:hover .cover {
    filter: brightness(0.6);
  }
  .item:hover .play,
  .play:focus-visible {
    opacity: 1;
  }
  .pin {
    position: absolute;
    display: grid;
    place-items: center;
    width: 16px;
    height: 16px;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    background: var(--nib-panel);
    color: var(--nib-brass);
  }
  .grid .pin {
    top: 10px;
    left: 10px;
  }
  .list .pin {
    right: 10px;
    top: 50%;
    translate: 0 -50%;
  }
  /* (beside what it is, under the name: over the name it hid its end) */
  .pin.in {
    position: static;
    display: inline-grid;
    width: 12px;
    height: 12px;
    margin-right: 4px;
    vertical-align: -2px;
    translate: none;
    background: none;
  }
  .none {
    margin: 0;
    padding: 24px 12px;
    color: var(--nib-muted);
    font: 500 13px/1.5 'Manrope', sans-serif;
    text-align: center;
    overflow-wrap: anywhere;
  }
  /* (only covers: the one playing has a line round it) */
  .collapsed :is(.playing, .holds) :is(.cover, .folder) {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
  .collapsed .none {
    display: none;
  }

  /* Spotify's library collapsed (pressing Albums does it, or Spotify's own button): covers only, one under another */
  .collapsed.lib {
    padding: 4px;
  }
  .collapsed ul {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .collapsed .open {
    flex-direction: row;
    justify-content: center;
    padding: 4px;
  }
  .collapsed .cover {
    width: var(--cover);
    height: var(--cover);
    margin: 0;
  }
  .collapsed .pin,
  .collapsed .folder-head h3 {
    display: none;
  }
  /* Back, as the head's icons are (the owner's ask): a 28px chip, centred, close under Create */
  .collapsed .folder-head {
    justify-content: center;
    padding: 0 0 4px;
  }
  .collapsed .back {
    border-radius: var(--sk-btn-r, 8px);
    corner-shape: var(--sk-btn-c, round);
  }
</style>
