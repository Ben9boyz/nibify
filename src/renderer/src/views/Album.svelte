<script lang="ts">
  // One album: the jacket with the record sliding out of it, then its songs laid out as the record's sides.
  // Each side is a list box: click or Space selects a song, double-click or Enter plays the album from it.
  import type { Album, Track } from '@shared/types'
  import Icon from '../parts/Icon.svelte'
  import Cover from '../parts/Cover.svelte'
  import { go } from '../lib/nav.svelte'
  import { albumById, library, loadLibrary, setAlbumSaved, tracksFor } from '../lib/library.svelte'
  import { say } from '../lib/toast.svelte'
  import { isPlayingSong, player, playRecord, togglePlay } from '../lib/player.svelte'
  import { toSides, totalMs } from '../lib/sides'
  import { addToQueue, toQueueItem } from '../lib/queue.svelte'
  import { menuKey, openMenu, openMenuForMany, songLink, type MenuSong } from '../lib/menu.svelte'
  import { picker } from '../lib/picking.svelte'
  import { endDrag, startDrag } from '../lib/drag.svelte'
  import SelectionBar from '../parts/SelectionBar.svelte'
  import { clock, runtime } from '../lib/format'

  let { id }: { id: string } = $props()

  // the album as last seen in the library: if it's removed while you're on it, the page stays (to save it again)
  let seen = $state<Album | undefined>()
  $effect(() => {
    const now = albumById(id)
    if (now) seen = now
  })
  const album = $derived(albumById(id) ?? seen)
  const removed = $derived(!!library.albums && !albumById(id) && !!seen)
  let saving = $state(false)
  async function saveAgain(): Promise<void> {
    if (!seen) return
    saving = true
    const note = await setAlbumSaved(seen.uri, true)
    saving = false
    say(note ?? `${seen.name} is back in your library`)
  }
  let tracks = $state<Track[] | null>(null)
  let complete = $state(true)
  let problem = $state<string | null>(null)

  async function load(): Promise<void> {
    problem = null
    const r = await tracksFor('album', id)
    if (r.ok) {
      tracks = r.value.tracks
      complete = r.value.complete
    } else problem = r.error
  }
  void load()

  const sides = $derived(tracks ? toSides(tracks) : [])
  const total = $derived(tracks ? totalMs(tracks) : 0)
  const isThis = $derived(!!album && player.track?.albumUri === album.uri)
  const spinning = $derived(isThis && !player.paused)

  function playAll(): void {
    if (!album) return
    if (isThis) togglePlay()
    else void playRecord(album.uri)
  }

  let queuedNote = $state<string | null>(null)
  let noteTimer: ReturnType<typeof setTimeout> | undefined
  function queueAll(): void {
    if (!album || !tracks) return
    const a = album
    addToQueue(tracks.map((t) => toQueueItem(t, a)))
    queuedNote = `Added ${tracks.length} songs to the queue`
    clearTimeout(noteTimer)
    noteTimer = setTimeout(() => (queuedNote = null), 3000)
  }
  $effect(() => () => clearTimeout(noteTimer))

  function playFrom(t: Track): void {
    if (album) void playRecord(album.uri, t.uri)
  }

  const songOf = (t: Track): MenuSong => ({
    uri: t.uri,
    name: t.name,
    artist: t.artist,
    artistId: t.artistId ?? album?.artistId ?? null,
    ms: t.ms,
    image: album?.thumb ?? album?.image ?? null,
    albumUri: album?.uri ?? null,
  })

  // the songs in play order (side by side), for picking several and dragging them
  const ordered = $derived(sides.flatMap((x) => x.tracks))
  const picks = picker(() => ordered)
  const placeOf = (t: Track): number => ordered.indexOf(t)
  const pickedSongs = $derived(picks.items().map(songOf))

  function onrowkey(e: KeyboardEvent, t: Track): void {
    if (menuKey(songOf(t), e)) return
    if (e.key === 'Enter') {
      e.preventDefault()
      playFrom(t)
    } else if (e.key === ' ') {
      e.preventDefault()
      picks.click(placeOf(t), e)
    } else if (e.key === 'Escape' && picks.size) {
      picks.clear()
    }
  }

  /** right-click: the menu for everything picked, if this song is among several picked */
  function rowMenu(e: MouseEvent, t: Track): void {
    picks.press(placeOf(t))
    if (picks.size > 1) openMenuForMany(pickedSongs, e)
    else openMenu(songOf(t), e)
  }

  function rowDrag(e: DragEvent, t: Track): void {
    picks.press(placeOf(t))
    const songs = picks.size > 1 ? pickedSongs : [songOf(t)]
    startDrag(e, { label: songs.length > 1 ? `${songs.length} songs` : t.name, songs: async () => songs, links: songs.map(songLink) })
  }
</script>

{#if !library.albums && library.error}
  <div class="note" role="alert">
    <p>{library.error}</p>
    <button class="pill" onclick={loadLibrary}>Try again</button>
  </div>
{:else if library.albums && !album}
  <div class="gone">
    <h1>Not in your library</h1>
    <p>This record isn't among your saved albums anymore.</p>
    <button class="pill" onclick={() => go({ kind: 'records' })}>Back to Records</button>
  </div>
{:else if album}
  <article class="album">
    <header>
      <div class="jacket" class:out={isThis}>
        <span class="disc vinyl" class:spin={spinning} aria-hidden="true"></span>
        <Cover src={album.image} title={album.name} class="art" />
      </div>
      <div class="words">
        <p class="kind">Album{album.year ? ` · ${album.year}` : ''}</p>
        {#if removed}
          <p class="removed" role="status">
            Not in your library anymore.
            <button class="link" onclick={saveAgain} disabled={saving}>{saving ? 'Saving…' : 'Save it again'}</button>
          </p>
        {/if}
        <h1>{album.name}</h1>
        <p class="by">
          <em>{album.artist}</em>
          {#if tracks}<span> · {tracks.length} songs · {runtime(total)}</span>{/if}
        </p>
        <div class="actions">
          <button class="play" onclick={playAll}>
            <Icon name={spinning ? 'pause' : 'play'} size={16} />
            {spinning ? 'Pause' : 'Play'}
          </button>
          <button class="ghost" onclick={queueAll} disabled={!tracks}>Add to queue</button>
          {#if queuedNote}<span class="queued" role="status">{queuedNote}</span>{/if}
        </div>
      </div>
    </header>

    {#if problem}
      <div class="note" role="alert">
        <p>{problem}</p>
        <button class="pill" onclick={load}>Try again</button>
      </div>
    {:else if !tracks}
      <p class="quiet" aria-live="polite">Loading songs…</p>
    {:else}
      {#if !complete}
        <div class="note" role="status">
          <p>Spotify only sent some of this album's songs.</p>
          <button class="pill" onclick={load}>Try again</button>
        </div>
      {/if}
      <div class="sides">
        {#each sides as side (side.label)}
          <section class="side" aria-label="Side {side.label}">
            <h2>Side {side.label} <span>{runtime(side.ms)}</span></h2>
            <ol role="listbox" aria-label="Side {side.label}">
              {#each side.tracks as t (t.uri)}
                {@const now = isPlayingSong(t.uri)}
                <li
                  class="song"
                  class:now
                  class:sel={picks.has(placeOf(t))}
                  role="option"
                  aria-selected={picks.has(placeOf(t))}
                  aria-current={now ? 'true' : undefined}
                  tabindex="0"
                  onclick={(e) => picks.click(placeOf(t), e)}
                  ondblclick={() => playFrom(t)}
                  onkeydown={(e) => onrowkey(e, t)}
                  oncontextmenu={(e) => rowMenu(e, t)}
                  draggable="true"
                  ondragstart={(e) => rowDrag(e, t)}
                  ondragend={endDrag}
                >
                    <span class="n">
                      {#if now}<span class="dot vinyl" class:spin={!player.paused} aria-hidden="true"></span>{:else}{t.n}{/if}
                    </span>
                    <span class="t">
                      <span class="name">{t.name}</span>
                      {#if t.artist && t.artist !== album.artist}<span class="feat">{t.artist}</span>{/if}
                    </span>
                    <span class="len">{clock(t.ms)}</span>
                    <!-- (for the mouse; the keyboard has the menu key / Shift+F10 on the song) -->
                    <button
                      class="more"
                      tabindex="-1"
                      aria-hidden="true"
                      onclick={(e) => openMenu(songOf(t), e, [], e.currentTarget.closest('li'))}
                      ondblclick={(e) => e.stopPropagation()}>⋯</button
                    >
                </li>
              {/each}
            </ol>
          </section>
        {/each}
      </div>
    {/if}
  </article>
  <SelectionBar songs={pickedSongs} onclear={picks.clear} />
{:else}
  <p class="quiet" aria-live="polite">Loading…</p>
{/if}

<style>
  header {
    display: flex;
    align-items: flex-end;
    gap: 32px;
    padding: 24px 0 30px;
  }
  /* the jacket, with the record sliding out of its right side (further when it's the one playing) */
  .jacket {
    --size: clamp(150px, 26cqi, 236px);
    position: relative;
    flex: none;
    width: var(--size);
    height: var(--size);
    margin-right: calc(var(--size) * 0.42);
  }
  .jacket :global(.art) {
    position: relative;
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 3px;
    box-shadow: 0 24px 50px -20px #000e;
    font-size: calc(var(--size) * 0.4);
  }
  .disc {
    position: absolute;
    inset: 4%;
    translate: 26% 0;
    transition: translate 700ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .jacket.out .disc {
    translate: 42% 0;
  }
  .removed {
    margin: 6px 0 0;
    color: var(--brass);
    font-size: 14px;
  }
  .link {
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink);
    text-decoration: underline;
    cursor: pointer;
  }
  .kind {
    margin: 0;
    color: var(--ink-2);
    font-size: 14px;
  }
  h1 {
    margin: 4px 0 6px;
    font: 600 clamp(32px, 6cqi, 60px)/1.02 var(--serif);
    letter-spacing: -0.015em;
    overflow-wrap: anywhere;
  }
  .by {
    margin: 0;
    color: var(--ink-2);
  }
  .by em {
    font: italic 600 18px var(--serif);
    color: var(--ink);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 18px;
  }
  .play {
    display: flex;
    align-items: center;
    gap: 8px;
    border: 0;
    border-radius: 999px;
    padding: 10px 20px;
    background: var(--paper);
    color: var(--paper-ink);
    font-weight: 650;
    cursor: pointer;
  }
  .play:hover {
    background: #fff6e4;
  }
  .ghost {
    border: 0;
    border-radius: 999px;
    padding: 10px 18px;
    background: #ffffff14;
    font-weight: 600;
    cursor: pointer;
  }
  .ghost:hover:not(:disabled) {
    background: #ffffff22;
  }
  .ghost:disabled {
    opacity: 0.5;
  }
  .queued {
    align-self: center;
    font-size: 14px;
    color: var(--brass);
  }
  .sides {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
    gap: 10px 48px;
  }
  h2 {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin: 0 0 6px;
    padding: 0 12px 8px;
    border-bottom: 1px solid var(--line);
    font: italic 500 20px var(--serif);
    color: var(--ink-2);
  }
  h2 span {
    font: 13px var(--sans);
    color: var(--ink-3);
  }
  ol {
    list-style: none;
    margin: 0 0 24px;
    padding: 0;
  }
  .song {
    display: grid;
    grid-template-columns: 28px minmax(0, 1fr) auto 28px;
    align-items: center;
    gap: 12px;
    padding: 9px 12px;
    border-radius: 6px;
    cursor: default;
    user-select: none;
  }
  .song:hover {
    background: #ffffff0a;
  }
  .song.sel {
    background: #ffffff16;
  }
  .n {
    color: var(--ink-3);
    text-align: right;
    font-variant-numeric: tabular-nums;
    display: grid;
    justify-items: end;
  }
  .dot {
    width: 16px;
    height: 16px;
  }
  .t {
    display: grid;
    min-width: 0;
  }
  .name,
  .feat {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .feat {
    font-size: 13px;
    color: var(--ink-3);
  }
  .song.now .name {
    color: var(--brass);
  }
  .len {
    color: var(--ink-3);
    font-variant-numeric: tabular-nums;
  }
  .more {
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
  .song:hover .more,
  .song:focus-visible .more,
  .song.sel .more {
    opacity: 1;
  }
  .more:hover {
    color: var(--ink);
    background: #ffffff14;
  }
  .quiet {
    color: var(--ink-3);
  }
  .note {
    margin-bottom: 16px;
    padding: 16px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--card);
  }
  .note p {
    margin: 0 0 10px;
  }
  .pill {
    background: none;
    border: 1px solid var(--line);
    border-radius: 999px;
    padding: 6px 14px;
    cursor: pointer;
  }
  .gone {
    padding: 60px 0;
  }
  .gone h1 {
    font-size: 36px;
  }
  .gone p {
    color: var(--ink-2);
  }
  @container (max-width: 560px) {
    header {
      flex-direction: column;
      align-items: flex-start;
      gap: 20px;
    }
  }
</style>
