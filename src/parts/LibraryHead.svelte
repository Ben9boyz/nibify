<!--
  The top of Spotify's library on the left, iTunes-style (#15): Liked Songs (with its own switch), Albums (the 2D view's
  My albums) and Artists (Spotify's own artists), then a Playlists header with search and Create. Spotify's own
  list of playlists follows, under it. Searching, the playlists found show here instead (body.nib-library-searching
  hides Spotify's list), wherever their folder. With Folders off (#20), every playlist shows here in one list by its
  own name, pinned ones first (body.nib-library-flat hides Spotify's list).
-->
<script lang="ts">
  import { flatPlaylists } from '../lib/libraryTree';
  import { settings } from '../lib/settings.svelte';
  import { pageOf } from '../lib/uri';
  import { openTwoDOn } from '../lib/views';
  import type { LibraryPlaylist, SpotifyAdapter } from '../spotify/adapter';
  import Icon from './Icon.svelte';
  import Menu, { type MenuEntry } from './Menu.svelte';

  let { spotify }: { spotify: SpotifyAdapter } = $props();

  let query = $state('');
  let all = $state.raw<LibraryPlaylist[] | null>(null);
  const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const found = $derived.by(() => {
    const words = fold(query).split(/\s+/).filter(Boolean);
    if (!words.length || !all) return [];
    return all.filter((p) => words.every((w) => fold(p.name).includes(w)));
  });
  const searching = $derived(query.trim() !== '');
  const flat = $derived(!settings.folders);
  /** read the library again (it changes: Create, or Spotify) */
  let fresh = $state(0);

  // the library, read as a search starts or the flat list shows, and again as it changes
  $effect(() => {
    void fresh;
    if (!searching && !flat) return void (all = null);
    let gone = false;
    spotify.libraryTree().then(
      (tree) => !gone && (all = flatPlaylists(tree)),
      () => !gone && (all = all ?? []),
    );
    return () => void (gone = true);
  });
  // (the flat list kept up with Spotify's library now and then)
  $effect(() => {
    if (!flat) return;
    const timer = setInterval(() => fresh++, 30_000);
    return () => clearInterval(timer);
  });
  $effect(() => {
    document.body.classList.toggle('nib-library-searching', searching);
    document.body.classList.toggle('nib-library-flat', flat);
    return () => document.body.classList.remove('nib-library-searching', 'nib-library-flat');
  });

  const open = (uri: string) => {
    const page = pageOf(uri);
    if (page) spotify.navigate(page);
  };

  let createButton = $state<HTMLElement>();
  let menu = $state<MenuEntry[] | null>(null);
  const make = (kind: 'playlist' | 'folder') => async () => {
    const uri = await spotify.createInLibrary(kind, kind === 'playlist' ? 'New playlist' : 'New folder').catch(() => null);
    fresh++;
    if (uri && kind === 'playlist') open(uri);
  };
  const openCreate = () =>
    (menu = menu
      ? null
      : [
          { label: 'Playlist', icon: 'plus', run: make('playlist') },
          { label: 'Folder', icon: 'crate', run: make('folder') },
        ]);
</script>

<div class="nib-library-head">
  <nav aria-label="Library">
    {#if settings.likedSongs}
      <button type="button" class="row" onclick={() => spotify.navigate('/collection/tracks')}><span class="ic liked" aria-hidden="true"><Icon name="hearted" size={16} /></span>Liked Songs</button>
    {/if}
    <button type="button" class="row" onclick={() => openTwoDOn(spotify, 'albums')}><span class="ic" aria-hidden="true"><Icon name="cdic" size={16} /></span>Albums</button>
    <button type="button" class="row" onclick={() => spotify.navigate('/collection/artists')}><span class="ic" aria-hidden="true"><Icon name="person" size={16} /></span>Artists</button>
  </nav>

  <div class="head">
    <h2>Playlists</h2>
    <button type="button" class="create" class:open={!!menu} bind:this={createButton} aria-label="Create" aria-haspopup="menu" title="Create a playlist or a folder" onclick={openCreate}><Icon name="plus" size={16} /></button>
  </div>
  <label class="search">
    <Icon name="search" size={14} />
    <input type="search" aria-label="Search playlists" placeholder="Search playlists" bind:value={query} onkeydown={(e) => e.key === 'Escape' && (query = '')} />
  </label>

  {#if searching}
    <ul class="found" aria-label="Playlists found">
      {#each found as p (p.uri)}
        <li>
          <button type="button" class="row" aria-label={p.name} onclick={() => open(p.uri)}>
            {#if p.imageUrl}<img src={p.imageUrl} alt="" />{:else}<span class="ic" aria-hidden="true"><Icon name="queue" size={14} /></span>{/if}
            {p.name}
          </button>
        </li>
      {/each}
    </ul>
    {#if all && !found.length}<p class="none">No playlist called that.</p>{/if}
  {:else if flat && all}
    <ul class="found" aria-label="All playlists">
      {#each all as p (p.uri)}
        <li>
          <button type="button" class="row" aria-label={p.name} onclick={() => open(p.uri)}>
            {#if p.imageUrl}<img src={p.imageUrl} alt="" />{:else}<span class="ic" aria-hidden="true"><Icon name="queue" size={14} /></span>{/if}
            {p.name}
            {#if p.pinned}<span class="pin" title="Pinned"><Icon name="pin" size={12} /></span>{/if}
          </button>
        </li>
      {/each}
    </ul>
  {/if}

  {#if menu}
    <Menu title="Create" entries={menu} anchor={createButton ?? null} onclose={() => (menu = null)} />
  {/if}
</div>

<style>
  .nib-library-head {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 8px 8px 4px;
    color: var(--nib-ink);
    font: 14px 'Manrope', sans-serif;
  }
  nav {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding-bottom: 8px;
    border-bottom: 1px solid var(--nib-line);
  }
  .row {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 6px 8px;
    border: 0;
    border-radius: 8px;
    background: none;
    color: inherit;
    font: 600 14px 'Manrope', sans-serif;
    text-align: left;
    cursor: pointer;
  }
  .row:hover {
    background: var(--nib-glass);
  }
  .ic {
    display: grid;
    place-items: center;
    flex: none;
    width: 28px;
    height: 28px;
    border-radius: 6px;
    background: var(--nib-glass2);
    color: var(--nib-muted);
  }
  .ic.liked {
    color: var(--nib-brass);
  }
  .found img {
    flex: none;
    width: 28px;
    height: 28px;
    border-radius: 4px;
    object-fit: cover;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 8px 4px;
  }
  h2 {
    margin: 0;
    color: var(--nib-muted);
    font: 700 11px 'Manrope', sans-serif;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }
  .create {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--nib-muted);
    cursor: pointer;
  }
  .create:hover,
  .create.open {
    color: var(--nib-ink);
    background: var(--nib-glass);
  }
  .search {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 2px 4px 4px;
    padding: 5px 10px;
    border: 1px solid var(--nib-line);
    border-radius: 999px;
    color: var(--nib-muted);
  }
  .search input {
    flex: 1;
    min-width: 0;
    border: 0;
    background: none;
    color: var(--nib-ink);
    font: 13px 'Manrope', sans-serif;
    outline: none;
  }
  .found {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .pin {
    margin-left: auto;
    color: var(--nib-brass);
  }
  .none {
    margin: 4px 8px;
    color: var(--nib-muted);
    font: italic 13px 'Fraunces', serif;
  }
</style>
