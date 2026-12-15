<!--
  nibify's own library list (the owner's ask, Reports 7–8), in place of Spotify's in every view its sort and view picker
  offers: list or grid, compact or default. Folders (when on) open here, with Back, in every view; with Folders off
  (#20), every playlist, by name. Spotify's sort is followed where nibify can (libraryView), its search box looks
  through every folder. A playlist opens Spotify's page; its play button plays it. While Spotify's library is collapsed,
  covers only.
-->
<script lang="ts">
  import { coversIn, folderSummary, libraryLevel, type LibraryView } from '../lib/libraryTree';
  import { settings } from '../lib/settings.svelte';
  import { pageOf } from '../lib/uri';
  import type { LibraryNode, SpotifyAdapter } from '../spotify/adapter';
  import Icon from './Icon.svelte';

  let { spotify, view }: { spotify: SpotifyAdapter; view: LibraryView & { collapsed?: boolean } } = $props();

  /** Spotify's own search box over the library */
  const SEARCH = '.x-filterBox-filterInput';

  let tree = $state.raw<LibraryNode[]>([]);
  let query = $state(document.querySelector<HTMLInputElement>(SEARCH)?.value ?? '');
  /** the folders opened, from the top: their addresses and names */
  let path = $state<{ uri: string; name: string }[]>([]);
  /** goes up to read the library again (it changes: Create, or elsewhere in Spotify) */
  let reloads = $state(0);

  $effect(() => {
    void reloads;
    let gone = false;
    spotify.libraryTree().then(
      (t) => !gone && (tree = t),
      () => {},
    );
    return () => void (gone = true);
  });
  $effect(() => {
    const timer = setInterval(() => reloads++, 30_000);
    return () => clearInterval(timer);
  });
  // what's typed in Spotify's search box (React may draw it afresh: heard on the document)
  $effect(() => {
    const typed = (e: Event) => {
      const t = e.target as Element | null;
      if (t instanceof HTMLInputElement && t.matches(SEARCH)) query = t.value;
    };
    document.addEventListener('input', typed, true);
    return () => document.removeEventListener('input', typed, true);
  });

  const inFolder = $derived(settings.folders && !query.trim() && path.length > 0);
  const shown = $derived(libraryLevel(tree, { folders: settings.folders, at: inFolder ? path.map((f) => f.uri) : [], sort: view.sort, query }));
  const grid = $derived(view.layout === 'grid');
  /** a compact list has no covers, a compact grid no names (as Spotify's); collapsed, covers only */
  const covers = $derived(!!view.collapsed || grid || !view.compact);
  const names = $derived(!view.collapsed && !(grid && view.compact));

  const open = (n: LibraryNode) => {
    if (n.kind === 'folder') {
      path = [...path, { uri: n.uri, name: n.name }];
      return;
    }
    const page = pageOf(n.uri);
    if (page) spotify.navigate(page);
  };
  const play = (e: MouseEvent, uri: string) => {
    e.stopPropagation();
    void spotify.playAlbum(uri);
  };
</script>

<div class="lib" class:grid class:list={!grid} class:compact={view.compact} class:collapsed={view.collapsed}>
  {#if inFolder}
    <div class="folder-head">
      <button type="button" class="back" aria-label="Back" title="Back" onclick={() => (path = path.slice(0, -1))}><Icon name="back" size={14} /></button>
      <h3>{path[path.length - 1]!.name}</h3>
    </div>
  {/if}
  <ul aria-label="Playlists">
    {#each shown as n (n.uri)}
      <li class="item">
        <button type="button" class="open" aria-label={n.name} title={n.name} onclick={() => open(n)}>
          {#if covers}
            {#if n.kind === 'folder'}
              {@const pics = coversIn(n)}
              {#if pics.length}
                <span class="cover mosaic" class:one={pics.length === 1}>
                  {#each pics as c, i (i)}<img src={c} alt="" />{/each}
                </span>
              {:else}
                <span class="cover empty" aria-hidden="true"><Icon name="crate" size={grid && !view.compact ? 28 : 16} /></span>
              {/if}
            {:else if n.imageUrl}
              <img class="cover" src={n.imageUrl} alt="" />
            {:else}
              <span class="cover empty" aria-hidden="true"><Icon name="queue" size={grid && !view.compact ? 28 : 16} /></span>
            {/if}
          {/if}
          {#if names}
            <span class="text">
              <span class="name">{n.name}</span>
              <span class="sub">{n.kind === 'folder' ? folderSummary(n) : `Playlist · ${n.owner}`}</span>
            </span>
          {/if}
          {#if n.kind === 'folder' && !grid && !view.collapsed}<span class="chev" aria-hidden="true"><Icon name="forward" size={12} /></span>{/if}
        </button>
        {#if n.kind === 'playlist' && covers && !view.compact && !view.collapsed}
          <button type="button" class="play" aria-label={`Play ${n.name}`} title="Play" onclick={(e) => play(e, n.uri)}><Icon name="play" size={grid ? 14 : 12} /></button>
        {/if}
        {#if n.pinned}<span class="pin" title="Pinned"><Icon name="pin" size={10} /></span>{/if}
      </li>
    {/each}
  </ul>
</div>

<style>
  .lib {
    padding: 4px 8px 12px;
    color: var(--nib-ink);
    --cover: 40px;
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
    white-space: nowrap;
    font: 700 14px 'Manrope', sans-serif;
  }
  .back {
    flex: none;
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    padding: 0;
    border: 1px solid var(--nib-line);
    border-radius: 999px;
    background: var(--nib-glass);
    color: var(--nib-ink);
    cursor: pointer;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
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
    gap: 10px;
    width: 100%;
    padding: 6px 8px;
    border: 0;
    border-radius: 8px;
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
    background: var(--nib-glass);
  }
  .cover {
    display: block;
    flex: none;
    width: var(--cover);
    height: var(--cover);
    border-radius: 4px;
    object-fit: cover;
  }
  .grid .cover {
    width: 100%;
    height: auto;
    aspect-ratio: 1;
    margin-bottom: 4px;
  }
  .grid.compact .cover {
    margin-bottom: 0;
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
  .play {
    position: absolute;
    display: grid;
    place-items: center;
    padding: 0;
    border: 0;
    border-radius: 999px;
    background: var(--nib-brass);
    color: var(--nib-bg);
    opacity: 0;
    transition: opacity 120ms ease;
    cursor: pointer;
  }
  /* on the cover: its lower right in the grid, its middle in the list */
  .grid .play {
    right: 12px;
    top: calc(100% - 48px - 36px);
    width: 32px;
    height: 32px;
  }
  .list .play {
    left: 16px;
    top: 14px;
    width: 24px;
    height: 24px;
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
    border-radius: 999px;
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
</style>
