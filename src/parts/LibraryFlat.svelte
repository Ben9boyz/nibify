<!--
  The library with Folders off (#20): every playlist in one list by its own name, pinned ones first, under Spotify's
  own search and in place of Spotify's list (nibify.css). Spotify's search box looks through it, wherever a playlist's
  folder; a click opens Spotify's playlist page.
-->
<script lang="ts">
  import { flatPlaylists } from '../lib/libraryTree';
  import { pageOf } from '../lib/uri';
  import type { LibraryPlaylist, SpotifyAdapter } from '../spotify/adapter';
  import Icon from './Icon.svelte';

  let { spotify }: { spotify: SpotifyAdapter } = $props();

  /** Spotify's own search box over the library */
  const SEARCH = '.x-filterBox-filterInput';

  let playlists = $state.raw<LibraryPlaylist[]>([]);
  let query = $state(document.querySelector<HTMLInputElement>(SEARCH)?.value ?? '');
  /** goes up to read the library again (it changes: Create, or elsewhere in Spotify) */
  let reloads = $state(0);

  $effect(() => {
    void reloads;
    let gone = false;
    spotify.libraryTree().then(
      (tree) => !gone && (playlists = flatPlaylists(tree)),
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

  const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const shown = $derived.by(() => {
    const words = fold(query).split(/\s+/).filter(Boolean);
    return words.length ? playlists.filter((p) => words.every((w) => fold(p.name).includes(w))) : playlists;
  });

  const open = (uri: string) => {
    const page = pageOf(uri);
    if (page) spotify.navigate(page);
  };
</script>

<ul class="flat" aria-label="All playlists">
  {#each shown as p (p.uri)}
    <li>
      <button type="button" class="row" aria-label={p.name} onclick={() => open(p.uri)}>
        {#if p.imageUrl}<img src={p.imageUrl} alt="" />{:else}<span class="ic" aria-hidden="true"><Icon name="queue" size={14} /></span>{/if}
        <span class="name">{p.name}</span>
        {#if p.pinned}<span class="pin" title="Pinned"><Icon name="pin" size={12} /></span>{/if}
      </button>
    </li>
  {/each}
</ul>

<style>
  .flat {
    list-style: none;
    margin: 0;
    padding: 4px 8px;
    color: var(--nib-ink);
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
  .name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  img,
  .ic {
    flex: none;
    width: 40px;
    height: 40px;
    border-radius: 4px;
    object-fit: cover;
  }
  .ic {
    display: grid;
    place-items: center;
    background: var(--nib-glass2);
    color: var(--nib-muted);
  }
  .pin {
    margin-left: auto;
    color: var(--nib-brass);
  }
</style>
