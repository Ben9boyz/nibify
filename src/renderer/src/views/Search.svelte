<script lang="ts">
  // Search: all of Spotify, from the box in the top bar (Ctrl / Cmd K). The top result and a few songs side by side,
  // then artists, albums and mixes; the chips narrow it down. Anything already yours gets a brass tick. With the box
  // empty: your recent searches. A song played from here plays alone, then the queue carries on.
  import type { Album, Artist, Mix, Track } from '@shared/types'
  import Cover from '../parts/Cover.svelte'
  import Icon from '../parts/Icon.svelte'
  import SelectionBar from '../parts/SelectionBar.svelte'
  import { go } from '../lib/nav.svelte'
  import { library } from '../lib/library.svelte'
  import { isPlayingSong, player, playRecord } from '../lib/player.svelte'
  import { menuKey, openMenu, type MenuSong } from '../lib/menu.svelte'
  import { picker } from '../lib/picking.svelte'
  import { dragRecord } from '../lib/drag.svelte'
  import { clock } from '../lib/format'
  import { FILTERS, shown } from '../lib/search'
  import { clearRecent, rememberQuery, search, searchAgain, setFilter } from '../lib/search.svelte'

  /** how many songs sit beside the top result under All */
  const BESIDE_TOP = 4

  const typed = $derived(search.query.trim())
  const results = $derived(search.results)
  const view = $derived(results ? shown(results, search.filter, { albums: library.albums ?? [], mixes: library.mixes ?? [] }) : null)
  const overview = $derived(search.filter === 'all' || search.filter === 'mine')
  /** the songs on screen, in order (for picking several) */
  const songs = $derived(view ? (overview ? view.songs.slice(0, BESIDE_TOP) : view.songs) : [])
  const nothing = $derived(!!view && !view.top && !view.songs.length && !view.artists.length && !view.albums.length && !view.mixes.length)
  const what = $derived(FILTERS.find((f) => f.value === search.filter)?.label.toLowerCase() ?? '')

  const songOf = (t: Track): MenuSong => ({ uri: t.uri, name: t.name, artist: t.artist, artistId: t.artistId, ms: t.ms, image: t.image, albumUri: t.albumUri })
  const picks = picker({ list: () => songs, key: (t) => t.uri, song: songOf })
  const pickedSongs = $derived(picks.songs())

  /** A song from search plays on its own; the queue (if any) follows it. */
  function playSong(t: Track): void {
    rememberQuery()
    void playRecord(t.uri)
  }
  function open(to: { kind: 'album' | 'mix'; id: string } | { kind: 'artist'; id: string | null; name: string }): void {
    rememberQuery()
    go(to)
  }
  const openArtist = (a: Artist): void => open({ kind: 'artist', id: a.id, name: a.name })
  const openAlbum = (a: Album): void => open({ kind: 'album', id: a.id })
  const openMix = (m: Mix): void => open({ kind: 'mix', id: m.id })

  function onrowkey(e: KeyboardEvent, t: Track): void {
    if (menuKey(songOf(t), e)) return
    if (e.key === 'Enter') {
      e.preventDefault()
      playSong(t)
    } else if (e.key === ' ') {
      e.preventDefault()
      picks.click(t, e)
    }
  }
  const mixBy = (m: Mix): string => (library.mixes?.find((x) => x.uri === m.uri)?.editable ? 'Your mix' : m.owner ? `By ${m.owner}` : 'Mix')
</script>

{#snippet tick(on: boolean)}
  {#if on}<i class="own" title="In your library" aria-label="In your library"></i>{/if}
{/snippet}

{#snippet songList(list: Track[])}
  <div class="ptable" role="listbox" aria-label="Songs" aria-multiselectable="true">
    {#each list as t, i (t.uri)}
      {@const now = isPlayingSong(t.uri)}
      <div
        class="trk"
        class:cur={now}
        class:sel={picks.has(t)}
        role="option"
        aria-selected={picks.has(t)}
        aria-current={now ? 'true' : undefined}
        tabindex="0"
        draggable="true"
        onclick={(e) => picks.click(t, e)}
        ondblclick={() => playSong(t)}
        onkeydown={(e) => onrowkey(e, t)}
        oncontextmenu={(e) => picks.menu(e, t)}
        ondragstart={(e) => picks.drag(e, t)}
      >
        <span class="no">
          {#if now}<span class="dot vinyl" class:spin={!player.paused} aria-hidden="true"></span>{:else}<b class="nn">{i + 1}</b>{/if}
          <button class="rp" tabindex="-1" aria-label="Play {t.name}" title="Play this song" onclick={(e) => (e.stopPropagation(), playSong(t))} ondblclick={(e) => e.stopPropagation()}>
            <Icon name="play" size={14} />
          </button>
        </span>
        <span class="tc">
          <Cover src={t.image} title={t.album ?? t.name} class="cv" />
          <span>
            <span class="t1">{t.name}</span>
            <small>{t.artist}</small>
          </span>
        </span>
        <span class="du">{clock(t.ms)}</span>
        <button class="dots" tabindex="-1" aria-label="More options for {t.name}" onclick={(e) => openMenu(songOf(t), e, [], e.currentTarget.closest('[role=option]'))} ondblclick={(e) => e.stopPropagation()}>⋯</button>
      </div>
    {/each}
  </div>
{/snippet}

{#snippet artistCards(list: Artist[], grid: boolean)}
  <div class="hrow" class:grid>
    {#each list as a (a.id)}
      <button class="card" onclick={() => openArtist(a)}>
        <span class="pt"><Cover src={a.image} title={a.name} class="art" /></span>
        <b>{a.name}</b>
        <small>Artist</small>
      </button>
    {/each}
  </div>
{/snippet}

{#snippet albumCards(list: Album[], grid: boolean)}
  <div class="hrow" class:grid>
    {#each list as a (a.uri)}
      <button class="card" draggable="true" ondragstart={(e) => dragRecord(e, a)} onclick={() => openAlbum(a)} aria-label="{a.name} by {a.artist}{view?.owns(a) ? ', in your library' : ''}">
        <span class="cw"><Cover src={a.image ?? a.thumb} title={a.name} class="cv" />{@render tick(!!view?.owns(a))}</span>
        <b>{a.name}</b>
        <small>{a.year ? `${a.year} · ` : ''}{a.artist}</small>
      </button>
    {/each}
  </div>
{/snippet}

{#snippet mixCards(list: Mix[], grid: boolean)}
  <div class="hrow" class:grid>
    {#each list as m (m.uri)}
      <button class="card" onclick={() => openMix(m)} aria-label="{m.name}, mix{view?.owns(m) ? ', in your library' : ''}">
        <span class="cw"><Cover src={m.image ?? m.thumb} title={m.name} class="cv" />{@render tick(!!view?.owns(m))}</span>
        <b>{m.name}</b>
        <small>{mixBy(m)}</small>
      </button>
    {/each}
  </div>
{/snippet}

<section class="searchpage" aria-busy={search.busy}>
  {#if [...typed].length < 2}
    <div class="vh">
      <h1>Search</h1>
      <span>All of Spotify. Anything already yours gets a brass tick.</span>
    </div>
    <h2 class="sec-h">Recent searches</h2>
    {#if search.recent.length}
      <div class="lchips recent">
        {#each search.recent as r (r)}
          <button onclick={() => searchAgain(r)}>{r}</button>
        {/each}
        <button class="qlink" onclick={clearRecent}>Clear</button>
      </div>
    {:else}
      <p class="empty">What you search for shows up here, to find again in one click.</p>
    {/if}
  {:else}
    <div class="lchips fchips" role="group" aria-label="Show">
      {#each FILTERS as f (f.value)}
        <button aria-pressed={search.filter === f.value} onclick={() => setFilter(f.value)}>{f.label}</button>
      {/each}
    </div>

    {#if search.error}
      <div class="note" role="alert"><p>{search.error}</p></div>
    {:else if !view}
      <p class="empty" aria-live="polite">Searching…</p>
    {:else if nothing}
      <p class="empty">
        {#if search.filter === 'all'}
          Nothing on Spotify matches “{results?.query}”. Check the spelling, or try fewer words.
        {:else if search.filter === 'mine'}
          Nothing in your library matches “{results?.query}”.
        {:else}
          No {what} match “{results?.query}”.
        {/if}
      </p>
    {:else if overview && view}
      <div class="sgrid">
        <div>
          <h2 class="sec-h first">Top result</h2>
          {#if view.top?.kind === 'artist'}
            {@const a = view.top.artist}
            <button class="topres" onclick={() => openArtist(a)}>
              <span class="pt"><Cover src={a.image} title={a.name} class="art" /></span>
              <h3>{a.name}</h3>
              <small><span class="kind">Artist</span></small>
            </button>
          {:else if view.top?.kind === 'album'}
            {@const a = view.top.album}
            <button class="topres" draggable="true" ondragstart={(e) => dragRecord(e, a)} onclick={() => openAlbum(a)}>
              <span class="cw"><Cover src={a.image ?? a.thumb} title={a.name} class="cv" />{@render tick(view.owns(a))}</span>
              <h3>{a.name}</h3>
              <small><span class="kind">Album</span> · {a.artist}</small>
            </button>
          {:else if view.top?.kind === 'song'}
            {@const t = view.top.song}
            <button class="topres" onclick={() => playSong(t)} title="Play this song">
              <span class="cw"><Cover src={t.image} title={t.album ?? t.name} class="cv" /></span>
              <h3>{t.name}</h3>
              <small><span class="kind">Song</span> · {t.artist}</small>
            </button>
          {/if}
        </div>
        <div>
          <h2 class="sec-h first">Songs</h2>
          {#if songs.length}{@render songList(songs)}{:else}<p class="empty">No songs match “{results?.query}”.</p>{/if}
        </div>
      </div>
      {#if view.artists.length}<h2 class="sec-h">Artists</h2>{@render artistCards(view.artists, false)}{/if}
      {#if view.albums.length}<h2 class="sec-h">Albums</h2>{@render albumCards(view.albums, false)}{/if}
      {#if view.mixes.length}<h2 class="sec-h">Mixes</h2>{@render mixCards(view.mixes, false)}{/if}
    {:else if search.filter === 'songs'}
      {@render songList(songs)}
    {:else if search.filter === 'artists'}
      {@render artistCards(view.artists, true)}
    {:else if search.filter === 'albums'}
      {@render albumCards(view.albums, true)}
    {:else}
      {@render mixCards(view.mixes, true)}
    {/if}
  {/if}
</section>
<SelectionBar songs={pickedSongs} onclear={picks.clear} />

<style>
  /* the draft's tokens, with this app's own as fallbacks until they arrive (#20) */
  .searchpage {
    --s-muted: var(--muted, var(--ink-3));
    --s-glass: var(--glass, #ffffff0d);
    --s-glass2: var(--glass2, #ffffff1f);
    --s-cream: var(--cream, var(--paper));
    padding-top: 14px;
  }
  .searchpage[aria-busy='true'] .sgrid,
  .searchpage[aria-busy='true'] .hrow,
  .searchpage[aria-busy='true'] > .ptable {
    opacity: 0.7;
    transition: opacity 0.2s 0.15s;
  }
  .vh {
    display: flex;
    align-items: baseline;
    gap: 12px;
    margin: 6px 0 4px;
    flex-wrap: wrap;
  }
  .vh h1 {
    font: 500 clamp(30px, 3.4vw, 42px) / 1.05 var(--serif);
    letter-spacing: -0.02em;
    margin: 0;
  }
  .vh span {
    color: var(--s-muted);
    font-size: 15px;
  }
  .sec-h {
    font: 500 24px/1.1 var(--serif);
    margin: 28px 0 12px;
  }
  .sec-h.first {
    margin-top: 0;
  }
  .empty {
    color: var(--s-muted);
    padding: 30px 0;
    margin: 0;
  }
  .note {
    margin: 0 0 16px;
    padding: 16px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--card);
  }
  .note p {
    margin: 0;
  }

  /* chips */
  .lchips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .lchips button {
    border: 0;
    background: var(--s-glass);
    color: var(--ink);
    border-radius: 999px;
    padding: 6px 12px;
    font: 600 13px var(--sans);
    white-space: nowrap;
    cursor: pointer;
  }
  .lchips button:hover {
    background: var(--s-glass2);
  }
  .lchips button[aria-pressed='true'] {
    background: var(--s-cream);
    color: #1a1512;
  }
  .fchips {
    padding: 0 0 16px;
  }
  .lchips .qlink {
    background: none;
    color: var(--s-muted);
    text-decoration: underline;
  }
  .lchips .qlink:hover {
    background: none;
    color: var(--ink);
  }

  /* top result + songs */
  .sgrid {
    display: grid;
    grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.3fr);
    gap: 24px;
    align-items: start;
  }
  @container (max-width: 640px) {
    .sgrid {
      grid-template-columns: 1fr;
    }
  }
  .topres {
    display: flex;
    flex-direction: column;
    gap: 12px;
    align-items: flex-start;
    border: 0;
    background: var(--s-glass);
    color: var(--ink);
    border-radius: 16px;
    padding: 20px;
    text-align: left;
    width: 100%;
    transition: background 0.2s;
    cursor: pointer;
  }
  .topres:hover {
    background: var(--s-glass2);
  }
  .topres .cw,
  .topres .pt {
    width: 104px;
  }
  .topres h3 {
    font: 500 30px/1.05 var(--serif);
    margin: 6px 0 0;
    overflow-wrap: anywhere;
  }
  .topres small {
    color: var(--s-muted);
    font-size: 14px;
  }
  .kind {
    display: inline-block;
    background: rgba(0, 0, 0, 0.35);
    border-radius: 999px;
    padding: 3px 10px;
    font: 700 12px var(--sans);
    color: var(--ink);
  }

  /* covers: square with the brass tick, artists round */
  .cw {
    position: relative;
    display: block;
  }
  .cw :global(.cv),
  .pt :global(.art) {
    width: 100%;
    aspect-ratio: 1;
    object-fit: cover;
    font-size: 40px;
  }
  .cw :global(.cv) {
    border-radius: 6px;
    box-shadow: 0 10px 24px -10px rgba(0, 0, 0, 0.7);
  }
  .pt {
    display: block;
    aspect-ratio: 1;
    border-radius: 50%;
    overflow: hidden;
    background: #222;
    box-shadow: 0 10px 24px -10px rgba(0, 0, 0, 0.7);
  }
  .own {
    position: absolute;
    right: 6px;
    top: 6px;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: var(--brass)
      url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M5 12.5l4.5 4.5L19 7.5' fill='none' stroke='%231a1512' stroke-width='3.4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")
      center/13px no-repeat;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
  }

  /* song rows */
  .ptable {
    display: flex;
    flex-direction: column;
  }
  .trk {
    display: grid;
    grid-template-columns: 36px minmax(0, 1fr) auto 32px;
    gap: 12px;
    align-items: center;
    width: 100%;
    padding: 6px 8px;
    border-radius: 8px;
    font: 15px var(--sans);
    color: var(--ink);
    cursor: default;
    user-select: none;
  }
  .trk:hover {
    background: var(--s-glass);
  }
  .trk.sel {
    background: var(--s-glass2);
  }
  .trk.cur .t1 {
    color: var(--brass);
  }
  .no {
    position: relative;
    display: grid;
    place-items: center;
    color: var(--s-muted);
    font-size: 14px;
    font-variant-numeric: tabular-nums;
  }
  .nn {
    font-weight: 400;
  }
  .dot {
    width: 16px;
    height: 16px;
  }
  .rp {
    position: absolute;
    inset: 0;
    display: none;
    place-items: center;
    border: 0;
    background: none;
    color: var(--ink);
    cursor: pointer;
  }
  .trk:hover .rp,
  .trk:focus-visible .rp {
    display: grid;
  }
  .trk:hover .no > :not(.rp),
  .trk:focus-visible .no > :not(.rp) {
    visibility: hidden;
  }
  .tc {
    display: flex;
    gap: 12px;
    align-items: center;
    min-width: 0;
  }
  .tc :global(.cv) {
    width: 42px;
    height: 42px;
    flex: none;
    border-radius: 4px;
    object-fit: cover;
    font-size: 18px;
  }
  .tc > span {
    display: grid;
    min-width: 0;
  }
  .t1,
  .tc small {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .tc small {
    color: var(--s-muted);
    font-size: 13px;
  }
  .du {
    color: var(--s-muted);
    font-size: 14px;
    font-variant-numeric: tabular-nums;
  }
  .dots {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    border: 0;
    background: none;
    color: var(--ink-2);
    font-size: 18px;
    line-height: 1;
    cursor: pointer;
    opacity: 0;
  }
  .trk:hover .dots,
  .trk:focus-visible .dots,
  .trk.sel .dots {
    opacity: 1;
  }
  .dots:hover {
    color: var(--ink);
    background: var(--s-glass2);
  }

  /* cards: a row that scrolls sideways, or (under one chip) a grid */
  .hrow {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(140px, 168px);
    gap: 8px;
    overflow-x: auto;
    padding-bottom: 6px;
    scrollbar-width: thin;
  }
  .hrow.grid {
    grid-auto-flow: row;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    overflow: visible;
  }
  .card {
    border: 0;
    background: none;
    color: var(--ink);
    padding: 10px;
    border-radius: 12px;
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 8px;
    cursor: pointer;
  }
  .card:hover {
    background: var(--s-glass);
  }
  .card b {
    font: 600 15px/1.25 var(--sans);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .card small {
    font-size: 13px;
    color: var(--s-muted);
    margin-top: -6px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
