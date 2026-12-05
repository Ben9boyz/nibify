<script lang="ts">
  // One mix: the CD in its case, the name (yours: click it to rename), and Spotify's full columns: #, title,
  // album, date added, length. Double-click (or Enter on) a song plays the mix from there. In your own mixes,
  // drag a song by its grip to move it, and "Remove from this mix" is in its menu.
  import type { Mix, Track } from '@shared/types'
  import { tick } from 'svelte'
  import Icon from '../parts/Icon.svelte'
  import Cover from '../parts/Cover.svelte'
  import JewelCase from '../parts/JewelCase.svelte'
  import { go } from '../lib/nav.svelte'
  import { library, loadLibrary, mixById, moveInMix, removeFromMix, renameMix, tracksFor } from '../lib/library.svelte'
  import { isPlayingSong, player, playRecord, togglePlay } from '../lib/player.svelte'
  import { addToQueue } from '../lib/queue.svelte'
  import { menuKey, openMenu, openMenuForMany, songLink, type MenuExtra, type MenuSong } from '../lib/menu.svelte'
  import { picker } from '../lib/picking.svelte'
  import { endDrag, startDrag } from '../lib/drag.svelte'
  import SelectionBar from '../parts/SelectionBar.svelte'
  import { naming } from '../lib/mixes.svelte'
  import { say } from '../lib/toast.svelte'
  import { totalMs } from '../lib/sides'
  import { clock, dayAdded, runtime } from '../lib/format'

  let { id }: { id: string } = $props()

  const mix = $derived(mixById(id))
  let tracks = $state<Track[] | null>(null)
  let complete = $state(true)
  let problem = $state<string | null>(null)
  const picks = picker(() => tracks ?? [])

  async function load(): Promise<void> {
    problem = null
    const r = await tracksFor('playlist', id)
    if (r.ok) {
      tracks = r.value.tracks
      complete = r.value.complete
    } else problem = r.error
  }
  void load()

  // the mix changed somewhere else (a song added from a menu, a move Spotify refused): read its songs again
  let seenChange: number | undefined
  $effect(() => {
    const change = mix ? library.mixChanged[mix.uri] : undefined
    if (seenChange !== undefined && change !== seenChange) void load()
    seenChange = change ?? 0
  })

  const total = $derived(tracks ? totalMs(tracks) : 0)
  const isThis = $derived(!!mix && player.context === mix.uri)
  const spinning = $derived(isThis && !player.paused)

  function playAll(): void {
    if (!mix) return
    if (isThis) togglePlay()
    else void playRecord(mix.uri)
  }
  const playFrom = (t: Track): void => {
    if (mix) void playRecord(mix.uri, t.uri)
  }

  // ── renaming (your own mixes) ──
  let editing = $state(false)
  let draft = $state('')
  let field = $state<HTMLInputElement>()
  async function startRename(): Promise<void> {
    if (!mix?.editable) return
    draft = mix.name
    editing = true
    await tick()
    field?.select()
  }
  $effect(() => {
    // a mix just made opens with its name ready to type over
    if (mix && naming.uri === mix.uri) {
      naming.uri = null
      void startRename()
    }
  })
  async function finishRename(save: boolean): Promise<void> {
    if (!editing || !mix) return
    editing = false
    const name = draft.trim()
    if (!save || name === '' || name === mix.name) return
    const error = await renameMix(mix.uri, name)
    say(error ?? `Renamed to ${name}`)
  }

  // ── a song as the menu wants it; "Remove from this mix" in your own ──
  const songOf = (t: Track): MenuSong => ({ uri: t.uri, name: t.name, artist: t.artist, artistId: t.artistId, ms: t.ms, image: t.image, albumUri: t.albumUri })
  const extrasFor = (t: Track): MenuExtra[] => (mix?.editable ? [{ label: 'Remove from this mix', run: () => void takeOut(t) }] : [])

  async function takeOut(t: Track): Promise<void> {
    if (!mix || !tracks) return
    const m: Mix = mix // (what's needed after the wait: the library may have changed by then)
    const copies = tracks.filter((x) => x.uri === t.uri).length
    tracks = tracks.filter((x) => x.uri !== t.uri) // (Spotify takes out every copy of it)
    const error = await removeFromMix(m.uri, t.uri, copies)
    say(error ?? `${t.name} taken out of ${m.name}`)
  }

  // ── moving songs (your own mixes, fully loaded): by the grip, or Alt+↑/↓ ──
  // The page moves it at once; Spotify gets the moves one by one. If it refuses one, the mix is read again.
  const canMove = $derived(!!mix?.editable && complete)
  let gripped = $state<number | null>(null)
  let dragging = $state<number | null>(null)
  let over = $state<number | null>(null)

  function move(from: number, to: number): boolean {
    if (!mix || !tracks || !canMove || from === to || to < 0 || to >= tracks.length) return false
    const list = [...tracks]
    const [it] = list.splice(from, 1)
    list.splice(to, 0, it!)
    tracks = list
    const m: Mix = mix
    void moveInMix(m.uri, from, to).then((error) => {
      if (error) say(error)
    })
    return true
  }

  const pickedSongs = $derived(picks.items().map(songOf))

  /** right-click: the menu for everything picked, if this song is among several picked */
  function rowMenu(e: MouseEvent, t: Track, i: number): void {
    picks.press(i)
    if (picks.size > 1) openMenuForMany(pickedSongs, e)
    else openMenu(songOf(t), e, extrasFor(t))
  }

  /** A drag from the grip moves the song within the mix; from anywhere else it carries the song (or what's picked)
   *  to another mix. Either way it can be dropped on a mix in the sidebar. */
  function rowDrag(e: DragEvent, t: Track, i: number): void {
    if (canMove && gripped === i) dragging = i
    else picks.press(i)
    const songs = dragging === null && picks.size > 1 ? pickedSongs : [songOf(t)]
    startDrag(e, { label: songs.length > 1 ? `${songs.length} songs` : t.name, songs: async () => songs, links: songs.map(songLink) })
  }

  function onrowkey(e: KeyboardEvent, t: Track, i: number): void {
    if (menuKey(songOf(t), e, extrasFor(t))) return
    if (e.key === 'Enter') {
      e.preventDefault()
      playFrom(t)
    } else if (e.key === ' ') {
      e.preventDefault()
      picks.click(i, e)
    } else if (e.key === 'Escape' && picks.size) {
      picks.clear()
    } else if (canMove && e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault()
      const to = i + (e.key === 'ArrowUp' ? -1 : 1)
      if (move(i, to)) void tick().then(() => document.querySelectorAll<HTMLElement>('.track')[to]?.focus())
    }
  }

  function queueAll(): void {
    if (!tracks?.length) return
    addToQueue(tracks.map((t) => ({ uri: t.uri, name: t.name, artist: t.artist, ms: t.ms, image: t.image, albumUri: t.albumUri })))
    say(`Added ${tracks.length} songs to the queue`)
  }
</script>

<!-- letting go anywhere ends a press on a grip -->
<svelte:window onpointerup={() => (gripped = null)} />

{#if !library.mixes && library.error}
  <div class="note" role="alert">
    <p>{library.error}</p>
    <button class="pill" onclick={loadLibrary}>Try again</button>
  </div>
{:else if library.mixes && !mix}
  <div class="gone">
    <h1>Not among your mixes</h1>
    <p>This mix isn't in your library anymore.</p>
    <button class="pill" onclick={() => go({ kind: 'mixes' })}>Back to Mixes</button>
  </div>
{:else if mix}
  <article>
    <header>
      <div class="case"><JewelCase image={mix.image ?? mix.thumb} title={mix.name} out={isThis} {spinning} /></div>
      <div class="words">
        <p class="kind">Mix{mix.editable ? '' : ` · by ${mix.owner}`}</p>
        {#if editing}
          <input
            class="rename"
            bind:this={field}
            bind:value={draft}
            maxlength="100"
            aria-label="Mix name"
            onkeydown={(e) => {
              if (e.key === 'Enter') void finishRename(true)
              else if (e.key === 'Escape') {
                e.preventDefault()
                void finishRename(false)
              }
            }}
            onblur={() => finishRename(true)}
          />
        {:else if mix.editable}
          <h1><button class="name" onclick={startRename} title="Rename">{mix.name}</button></h1>
        {:else}
          <h1>{mix.name}</h1>
        {/if}
        <p class="by">{tracks ? `${tracks.length} songs · ${runtime(total)}` : `${mix.count} songs`}</p>
        <div class="actions">
          <button class="play" onclick={playAll} disabled={!tracks?.length}>
            <Icon name={spinning ? 'pause' : 'play'} size={16} />
            {spinning ? 'Pause' : 'Play'}
          </button>
          <button class="ghost" onclick={queueAll} disabled={!tracks?.length}>Add to queue</button>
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
    {:else if tracks.length === 0}
      <p class="quiet">Nothing on this mix yet. Add songs from any song's menu: <b>Add to mix ▸ {mix.name}</b>.</p>
    {:else}
      {#if !complete}
        <div class="note" role="status">
          <p>Spotify only sent some of this mix's songs.</p>
          <button class="pill" onclick={load}>Try again</button>
        </div>
      {/if}
      <div class="table">
        <div class="head" aria-hidden="true">
          <span class="c-n">#</span><span>Title</span><span class="c-album">Album</span><span class="c-added">Date added</span><span class="c-len">⏱</span><span></span>
        </div>
        <ol role="listbox" aria-label="{mix.name}: songs">
          {#each tracks as t, i (`${t.uri}-${i}`)}
            {@const now = isPlayingSong(t.uri) && isThis}
            <li
              class="track"
              class:now
              class:sel={picks.has(i)}
              class:lifted={dragging === i}
              class:over={over === i && dragging !== i}
              role="option"
              aria-selected={picks.has(i)}
              aria-current={now ? 'true' : undefined}
              tabindex="0"
              draggable="true"
              onclick={(e) => picks.click(i, e)}
              ondblclick={() => playFrom(t)}
              onkeydown={(e) => onrowkey(e, t, i)}
              oncontextmenu={(e) => rowMenu(e, t, i)}
              ondragstart={(e) => rowDrag(e, t, i)}
              ondragover={(e) => {
                if (dragging === null) return
                e.preventDefault()
                over = i
              }}
              ondrop={(e) => {
                e.preventDefault()
                if (dragging !== null) move(dragging, i)
                dragging = over = gripped = null
                endDrag()
              }}
              ondragend={() => {
                dragging = over = gripped = null
                endDrag()
              }}
            >
              <span class="c-n">
                {#if canMove}<span class="grip" aria-hidden="true" onpointerdown={() => (gripped = i)}>⋮⋮</span>{/if}
                {#if now}<span class="dot vinyl" class:spin={!player.paused} aria-hidden="true"></span>{:else}<span class="num">{i + 1}</span>{/if}
              </span>
              <span class="title">
                <Cover src={t.image} title={t.name} class="pic" />
                <span class="t"><span class="name">{t.name}</span><span class="by">{t.artist}</span></span>
              </span>
              <span class="c-album">{t.album ?? ''}</span>
              <span class="c-added">{t.added ? dayAdded(t.added) : ''}</span>
              <span class="c-len">{clock(t.ms)}</span>
              <button
                class="more"
                tabindex="-1"
                aria-hidden="true"
                onclick={(e) => openMenu(songOf(t), e, extrasFor(t), e.currentTarget.closest('li'))}
                ondblclick={(e) => e.stopPropagation()}>⋯</button
              >
            </li>
          {/each}
        </ol>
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
    gap: 34px;
    padding: 24px 0 28px;
  }
  .case {
    flex: none;
    width: clamp(150px, 24cqi, 220px);
    margin-right: calc(clamp(150px, 24cqi, 220px) * 0.22);
  }
  .kind {
    margin: 0;
    color: var(--ink-2);
    font-size: 14px;
  }
  h1 {
    margin: 4px 0 6px;
    font: italic 600 clamp(32px, 6cqi, 60px)/1.04 var(--serif);
    letter-spacing: -0.01em;
    overflow-wrap: anywhere;
  }
  .name {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    text-align: left;
    cursor: text;
  }
  .name:hover {
    text-decoration: underline dotted #ffffff55;
  }
  .rename {
    width: 100%;
    margin: 4px 0 6px;
    padding: 2px 8px;
    border: 1px solid var(--brass);
    border-radius: 6px;
    background: var(--bg-2);
    color: var(--ink);
    font: italic 600 clamp(28px, 5cqi, 52px)/1.1 var(--serif);
  }
  .by {
    margin: 0;
    color: var(--ink-2);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 18px;
  }
  .play,
  .ghost {
    display: flex;
    align-items: center;
    gap: 8px;
    border: 0;
    border-radius: 999px;
    padding: 10px 20px;
    font-weight: 650;
    cursor: pointer;
  }
  .play {
    background: var(--paper);
    color: var(--paper-ink);
  }
  .ghost {
    background: #ffffff14;
  }
  .play:disabled,
  .ghost:disabled {
    opacity: 0.5;
  }
  /* Spotify's columns: # · title · album · date added · length · ⋯ */
  .head,
  .track {
    display: grid;
    grid-template-columns: 52px minmax(0, 2fr) minmax(0, 1.3fr) 120px 56px 30px;
    align-items: center;
    gap: 12px;
    padding: 6px 10px;
  }
  .head {
    padding-bottom: 8px;
    border-bottom: 1px solid var(--line);
    font-size: 13px;
    color: var(--ink-3);
  }
  ol {
    list-style: none;
    margin: 6px 0 0;
    padding: 0;
  }
  .track {
    border-radius: 6px;
    cursor: default;
    user-select: none;
  }
  .track:hover {
    background: #ffffff0a;
  }
  .track.sel {
    background: #ffffff16;
  }
  .track.lifted {
    opacity: 0.4;
  }
  .track.over {
    box-shadow: inset 0 2px 0 var(--brass);
  }
  .c-n {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 6px;
    color: var(--ink-3);
    font-variant-numeric: tabular-nums;
  }
  .grip {
    color: var(--ink-3);
    font-size: 11px;
    letter-spacing: -2px;
    cursor: grab;
    opacity: 0;
  }
  .track:hover .grip,
  .track:focus-visible .grip {
    opacity: 1;
  }
  .dot {
    width: 16px;
    height: 16px;
  }
  .title {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }
  .title :global(.pic) {
    flex: none;
    width: 40px;
    height: 40px;
    border-radius: 3px;
    font-size: 16px;
  }
  .t {
    display: grid;
    min-width: 0;
  }
  .name,
  .by,
  .c-album {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .t .name {
    font-weight: 600;
  }
  .track.now .t .name {
    color: var(--brass);
  }
  .by,
  .c-album,
  .c-added,
  .c-len {
    font-size: 14px;
    color: var(--ink-3);
  }
  .c-len {
    text-align: right;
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
  .track:hover .more,
  .track:focus-visible .more,
  .track.sel .more {
    opacity: 1;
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
  /* narrower: the date goes first, then the album */
  @container (max-width: 640px) {
    .head,
    .track {
      grid-template-columns: 44px minmax(0, 2fr) minmax(0, 1.2fr) 50px 30px;
    }
    .c-added {
      display: none;
    }
  }
  @container (max-width: 520px) {
    .head,
    .track {
      grid-template-columns: 40px minmax(0, 1fr) 50px 30px;
    }
    .c-album {
      display: none;
    }
  }
  @container (max-width: 560px) {
    header {
      flex-direction: column;
      align-items: flex-start;
    }
  }
</style>
