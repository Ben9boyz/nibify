<script lang="ts">
  // One album: the jacket with the record sliding out of it, then its songs laid out as the record's sides.
  // Each side is a list box: click or Space selects a song, double-click or Enter plays the album from it.
  import type { Album, Track } from '@shared/types'
  import Icon from '../parts/Icon.svelte'
  import Cover from '../parts/Cover.svelte'
  import { go } from '../lib/nav.svelte'
  import { albumById, foundAlbum, library, loadLibrary, setAlbumSaved, tracksFor } from '../lib/library.svelte'
  import { say } from '../lib/toast.svelte'
  import { isPlayingSong, player, playRecord, togglePlay } from '../lib/player.svelte'
  import { toSides, totalMs } from '../lib/sides'
  import { addToQueue, toQueueItem } from '../lib/queue.svelte'
  import { albumSong, menuKey, openMenu } from '../lib/menu.svelte'
  import { picker } from '../lib/picking.svelte'
  import SelectionBar from '../parts/SelectionBar.svelte'
  import { clock, runtime } from '../lib/format'

  let { id }: { id: string } = $props()

  // the album as last seen in the library: if it's removed while you're on it, the page stays (to save it again).
  // An album search found opens too, with Save to library.
  let seen = $state<Album | undefined>()
  $effect(() => {
    const now = albumById(id)
    if (now) seen = now
  })
  const found = $derived(foundAlbum(id))
  const album = $derived(albumById(id) ?? seen ?? found)
  const removed = $derived(!!library.albums && !albumById(id) && !!seen)
  const notSaved = $derived(!!library.albums && !albumById(id) && !seen && !!found)
  let saving = $state(false)
  async function save(): Promise<void> {
    const a = album // (the page may have moved on by the time Spotify answers)
    if (!a) return
    const again = removed
    saving = true
    const note = await setAlbumSaved(a.uri, true)
    saving = false
    say(note ?? (again ? `${a.name} is back in your library` : `${a.name} saved. It's in Records, marked new.`))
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

  const songOf = (t: Track) => albumSong(t, album)

  // the songs in play order (side by side), for picking several and dragging them
  const ordered = $derived(sides.flatMap((x) => x.tracks))
  const picks = picker({ list: () => ordered, key: (t) => t.uri, song: songOf })
  const pickedSongs = $derived(picks.songs())

  function onrowkey(e: KeyboardEvent, t: Track): void {
    if (menuKey(songOf(t), e)) return
    if (e.key === 'Enter') {
      e.preventDefault()
      playFrom(t)
    } else if (e.key === ' ') {
      e.preventDefault()
      picks.click(t, e)
    }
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
            <button class="link" onclick={save} disabled={saving}>{saving ? 'Saving…' : 'Save it again'}</button>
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
          {#if notSaved}
            <button class="ghost save" onclick={save} disabled={saving}><Icon name="plus" size={16} /> {saving ? 'Saving…' : 'Save to library'}</button>
          {/if}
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
                  class:sel={picks.has(t)}
                  role="option"
                  aria-selected={picks.has(t)}
                  aria-current={now ? 'true' : undefined}
                  tabindex="0"
                  onclick={(e) => picks.click(t, e)}
                  ondblclick={() => playFrom(t)}
                  onkeydown={(e) => onrowkey(e, t)}
                  oncontextmenu={(e) => picks.menu(e, t)}
                  draggable="true"
                  ondragstart={(e) => picks.drag(e, t)}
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
  .ghost.save {
    display: inline-flex;
    align-items: center;
    gap: 8px;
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
