<script lang="ts">
  // The queue drawer, a side panel sliding in from the right: what played (above), what's playing, your queue, and
  // what comes after it from the album that's on. Drag queued songs to reorder them (or Alt+↑/↓ on one), × or
  // Delete removes one, double-click or Enter plays one now. Changes are read out to screen readers.
  import type { Track } from '@shared/types'
  import Cover from './Cover.svelte'
  import Icon from './Icon.svelte'
  import Eq from './Eq.svelte'
  import { player } from '../lib/player.svelte'
  import { albumByUri, mixByUri, tracksFor } from '../lib/library.svelte'
  import { clearQueue, jumpTo, moveInQueue, queue, removeFromQueue, removeQueued, toggleQueue, waitingItems } from '../lib/queue.svelte'
  import { burn, burning } from '../lib/mixes.svelte'
  import { clock } from '../lib/format'
  import { menuKey, openMenu, type MenuSong } from '../lib/menu.svelte'
  import type { NowPlaying } from '../lib/player.svelte'
  import type { QueueEntry } from '../lib/queue'

  const fromItem = (i: QueueEntry): MenuSong => ({ uri: i.uri, name: i.name, artist: i.artist, artistId: null, ms: i.ms, image: i.image, albumUri: i.albumUri })
  const fromPlaying = (p: NowPlaying): MenuSong => ({ uri: p.uri, name: p.name, artist: p.artist, artistId: null, ms: p.ms, image: p.image, albumUri: p.albumUri })
  // (a song from "Next from": its album is the one playing, if that is an album at all)
  const fromTrack = (t: Track): MenuSong => {
    const albumUri = contextUri?.startsWith('spotify:album:') ? contextUri : null
    const a = albumUri ? albumByUri(albumUri) : undefined
    return { uri: t.uri, name: t.name, artist: t.artist, artistId: t.artistId, ms: t.ms, image: a?.thumb ?? a?.image ?? null, albumUri }
  }
  // (by entry: the queue may move on while the menu is open)
  const removeExtra = (key: string) => [{ label: 'Remove from queue', run: () => removeQueued(key) }]

  let panel = $state<HTMLElement>()
  let opener: Element | null = null

  // focus moves into the drawer when it opens, and back to what opened it when it closes
  $effect(() => {
    if (queue.open) {
      opener = document.activeElement
      panel?.focus()
    } else if (opener instanceof HTMLElement) {
      opener.focus()
      opener = null
    }
  })

  // "Next from": the rest of the album that is playing, after the current song
  let albumTracks = $state<{ uri: string; list: Track[] } | null>(null)
  const contextUri = $derived(player.context ?? player.track?.albumUri ?? null)
  $effect(() => {
    const uri = contextUri
    const [, kind, id] = uri?.split(':') ?? []
    const source = kind === 'album' ? 'album' : kind === 'playlist' ? 'playlist' : null
    if (!uri || !id || !source || albumTracks?.uri === uri) return
    void tracksFor(source, id).then((r) => {
      if (r.ok && contextUri === uri) albumTracks = { uri, list: r.value.tracks }
    })
  })
  // (while a queued song plays, it isn't on the album: then go from Spotify's next song that is)
  const nextFrom = $derived.by(() => {
    const t = player.track
    if (!t || !albumTracks || albumTracks.uri !== contextUri) return []
    const list = albumTracks.list
    const at = list.findIndex((x) => x.uri === t.uri || x.uri === t.listedUri)
    if (at >= 0) return list.slice(at + 1, at + 9)
    const upcoming = player.nextUris.map((u) => list.findIndex((x) => x.uri === u)).find((i) => i >= 0)
    return upcoming === undefined ? [] : list.slice(upcoming, upcoming + 8)
  })
  const contextName = $derived(contextUri ? (albumByUri(contextUri)?.name ?? mixByUri(contextUri)?.name ?? player.track?.album ?? '') : '')

  // dragging: which row is lifted, and where it would land
  let dragging = $state<number | null>(null)
  let over = $state<number | null>(null)
  /** the row whose grip is held: only that row may be dragged (so clicks on × or a song stay clicks) */
  let gripped = $state<string | null>(null)

  function drop(to: number): void {
    if (dragging !== null && dragging !== to) moveInQueue(dragging, to)
    dragging = null
    over = null
  }

  function onrowkey(e: KeyboardEvent, i: number): void {
    const item = queue.items[i]
    if (item && menuKey(fromItem(item), e, i < queue.fixed ? [] : removeExtra(item.key))) return
    if (e.altKey && e.key === 'ArrowUp') {
      e.preventDefault()
      moveInQueue(i, i - 1)
      focusRow(i - 1)
    } else if (e.altKey && e.key === 'ArrowDown') {
      e.preventDefault()
      moveInQueue(i, i + 1)
      focusRow(i + 1)
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      removeFromQueue(i)
      focusRow(Math.min(i, queue.items.length - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      void jumpTo(i)
    }
  }

  function focusRow(i: number): void {
    queueMicrotask(() => panel?.querySelectorAll<HTMLElement>('.queued .song')[i]?.focus())
  }

  // Esc closes the open drawer wherever the focus is (a removed button can leave it on the page)
  function onkeydown(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || !queue.open || e.defaultPrevented) return // (an open menu takes its own Esc)
    e.preventDefault() // (so a selection on the page behind stays)
    toggleQueue(false)
  }
</script>

<svelte:window {onkeydown} />

<!-- a song that is only shown (played, playing, coming from the album): its menu by right-click or the menu key -->
{#snippet song(s: MenuSong, n?: number, playing?: boolean)}
  <button class="song" oncontextmenu={(e) => openMenu(s, e)} onkeydown={(e) => menuKey(s, e)} aria-label="{s.name}, {s.artist}">
    {#if n !== undefined}<span class="n">{n}</span>{:else}<Cover src={s.image} title={s.name} class="pic" />{/if}
    <span class="t"><span class="name">{s.name}</span><span class="by">{s.artist}</span></span>
    {#if n !== undefined}<span class="len">{clock(s.ms)}</span>{/if}
    {#if playing !== undefined}<span class="eqw"><Eq {playing} /></span>{/if}
  </button>
{/snippet}

<aside class="drawer" class:open={queue.open} aria-label="Queue" inert={!queue.open} bind:this={panel} tabindex="-1">
  <p class="visually-hidden" id="queue-keys">Enter plays it now. Alt and the arrow keys move it. Delete removes it.</p>
  <p class="visually-hidden" aria-live="polite">{queue.said}</p>
  <header>
    <h2>Queue</h2>
    <button class="x" onclick={() => toggleQueue(false)} aria-label="Close the queue"><Icon name="x" size={18} /></button>
  </header>

  <div class="scroll">
    {#if queue.played.length}
      <section class="played">
        <h3>Recently played</h3>
        <ol>
          {#each [...queue.played].reverse() as p, i (i)}
            <li class="row past">{@render song(fromPlaying(p))}</li>
          {/each}
        </ol>
      </section>
    {/if}

    <section>
      <h3>Now playing</h3>
      {#if player.track}
        <div class="row now">{@render song(fromPlaying(player.track), undefined, !player.paused)}</div>
      {:else}
        <p class="quiet">Nothing yet.</p>
      {/if}
    </section>

    <section class="queued">
      <div class="head">
        <h3>Next in queue</h3>
        <span class="tools">
          <!-- (both leave the song on its way alone: Spotify has it already) -->
          {#if queue.items.length > queue.fixed}
            <button class="tool" onclick={async () => {
                if (await burn(waitingItems())) toggleQueue(false) // (the new mix is there to be named)
              }} disabled={burning.active} title="Make the songs waiting in the queue into a mix"
              >Burn to CD</button
            >
            <button class="tool" onclick={clearQueue}>Clear</button>
          {/if}
        </span>
      </div>
      {#if burning.active}
        <div class="burn" role="status" aria-live="polite">
          <span class="cd disc" style:--done="{burning.of ? (burning.done / burning.of) * 360 : 0}deg" aria-hidden="true"></span>
          <span>Burning {burning.done} of {burning.of}…</span>
        </div>
      {/if}
      {#if queue.items.length === 0}
        <p class="quiet">Your queue is empty. Add songs with <b>Add to queue</b> on an album.</p>
      {:else}
        <ol aria-label="Next in queue">
          {#each queue.items as item, i (item.key)}
            {@const fixed = i < queue.fixed}
            <li
              class="row"
              class:fixed
              class:lifted={dragging === i}
              class:over={over === i && dragging !== i}
              draggable={!fixed && gripped === item.key}
              ondragstart={(e) => {
                dragging = i
                e.dataTransfer?.setData('text/plain', item.uri)
              }}
              ondragover={(e) => {
                if (dragging === null || i < queue.fixed) return
                e.preventDefault()
                over = i
              }}
              ondragleave={() => (over = over === i ? null : over)}
              ondrop={(e) => {
                e.preventDefault()
                drop(i)
              }}
              ondragend={() => {
                dragging = null
                over = null
                gripped = null
              }}
              oncontextmenu={(e) => openMenu(fromItem(item), e, fixed ? [] : removeExtra(item.key))}
            >
              {#if !fixed}
                <span class="grip" aria-hidden="true" onpointerdown={() => (gripped = item.key)} onpointerup={() => (gripped = null)}>⋮⋮</span>
              {:else}<span class="grip on" aria-hidden="true">●</span>{/if}
              <button
                class="song"
                ondblclick={() => jumpTo(i)}
                onkeydown={(e) => onrowkey(e, i)}
                aria-label="{item.name}, {item.artist}{fixed ? ', starting next' : ''}"
                aria-describedby={fixed ? undefined : 'queue-keys'}
              >
                <Cover src={item.image} title={item.name} class="pic" />
                <span class="t">
                  <span class="name">{item.name}</span>
                  <span class="by">{fixed ? 'Starting next' : item.artist}</span>
                </span>
                <span class="len">{clock(item.ms)}</span>
              </button>
              <button class="rm" onclick={(e) => openMenu(fromItem(item), e, fixed ? [] : removeExtra(item.key))} aria-label="More options for {item.name}"><Icon name="dots" size={16} /></button>
              {#if !fixed}
                <button class="rm" onclick={() => removeFromQueue(i)} aria-label="Remove {item.name} from the queue"><Icon name="x" size={15} /></button>
              {/if}
            </li>
          {/each}
        </ol>
      {/if}
      {#if queue.error}<p class="err" role="alert">{queue.error}</p>{/if}
    </section>

    {#if nextFrom.length}
      <section>
        <h3>Next from: {contextName}</h3>
        <ol>
          {#each nextFrom as t (t.uri)}
            <li class="row later">{@render song(fromTrack(t), t.n)}</li>
          {/each}
        </ol>
      </section>
    {/if}
  </div>
</aside>

<style>
  .drawer {
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    z-index: 30;
    width: min(400px, 100vw);
    display: flex;
    flex-direction: column;
    background: linear-gradient(180deg, #241b14, #1b140f);
    border-left: 1px solid #ffffff12;
    box-shadow: -30px 0 60px -30px #000;
    translate: 100% 0;
    transition: translate 320ms cubic-bezier(0.2, 0.8, 0.2, 1);
    outline: none;
  }
  .drawer.open {
    translate: 0 0;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 18px 18px 8px 22px;
  }
  h2 {
    margin: 0;
    font: 500 24px 'Fraunces', serif;
  }
  .x {
    width: 34px;
    height: 34px;
    border-radius: 50%;
    border: 0;
    display: grid;
    place-items: center;
    background: var(--glass);
    color: var(--ink);
  }
  .x:hover {
    background: var(--glass2);
  }
  .scroll {
    flex: 1;
    overflow: auto;
    padding: 0 12px 24px;
  }
  section {
    margin-top: 14px;
  }
  h3 {
    margin: 0 10px 6px;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--muted);
  }
  .head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
  }
  .tool {
    padding: 2px 10px;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: none;
    font-size: 13px;
    color: var(--muted);
    cursor: pointer;
  }
  .tool:hover:not(:disabled) {
    color: var(--ink);
  }
  .tool:disabled {
    opacity: 0.5;
  }
  .tools {
    display: flex;
    gap: 6px;
    margin-right: 10px;
  }
  /* burning: the disc spins fast, and a laser-red ring fills as the songs go on */
  .burn {
    display: flex;
    align-items: center;
    gap: 14px;
    margin: 4px 10px 10px;
    padding: 10px 12px;
    border-radius: 10px;
    background: #ffffff0a;
    font: italic 15px 'Fraunces', serif;
  }
  .burn .disc {
    position: relative;
    flex: none;
    width: 46px;
    height: 46px;
    animation: spin 0.6s linear infinite;
  }
  .burn .disc::after {
    content: '';
    position: absolute;
    inset: -3px;
    border-radius: 50%;
    background: conic-gradient(#ff5a4e var(--done), transparent var(--done));
    -webkit-mask: radial-gradient(circle, transparent 0 60%, #000 61%);
    mask: radial-gradient(circle, transparent 0 60%, #000 61%);
    opacity: 0.85;
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .row {
    position: relative;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px 10px;
    border-radius: 8px;
  }
  .queued .row {
    padding-right: 4px;
  }
  .queued .grip {
    cursor: grab;
    align-self: stretch;
    display: grid;
    place-items: center;
  }
  .queued .row:hover,
  .queued .row:focus-within {
    background: #ffffff0b;
  }
  .song {
    flex: 1;
    color: inherit;
    cursor: default;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0;
    border: 0;
    background: none;
    text-align: left;
    cursor: inherit;
  }
  .past .song,
  .now .song,
  .later .song {
    cursor: default;
  }
  .song:focus-visible {
    outline-offset: 4px;
    border-radius: 4px;
  }
  .row.lifted {
    opacity: 0.4;
  }
  .row.over {
    box-shadow: inset 0 2px 0 var(--brass);
  }
  .row.fixed {
    cursor: default;
    background: color-mix(in srgb, var(--brass) 8%, transparent);
  }
  .row.now {
    background: #ffffff0f;
  }
  .row.past {
    opacity: 0.55;
  }
  .row :global(.pic) {
    flex: none;
    width: 40px;
    height: 40px;
    border-radius: 3px;
    font-size: 16px;
  }
  .grip {
    width: 12px;
    color: var(--muted);
    font-size: 11px;
    letter-spacing: -2px;
  }
  .grip.on {
    color: var(--brass);
    font-size: 9px;
    letter-spacing: 0;
  }
  .n {
    width: 22px;
    text-align: right;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .t {
    flex: 1;
    display: grid;
    min-width: 0;
  }
  .name,
  .by {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .name {
    font-weight: 600;
    font-size: 14px;
  }
  .now .name {
    color: var(--brass);
  }
  .eqw {
    margin-left: auto;
    padding-right: 6px;
    color: var(--brass);
  }
  .by {
    font-size: 13px;
    color: var(--muted);
  }
  .fixed .by {
    color: var(--brass);
  }
  .len {
    font-size: 13px;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .rm {
    width: 26px;
    height: 26px;
    border-radius: 50%;
    border: 0;
    background: none;
    display: grid;
    place-items: center;
    padding: 0;
    color: var(--muted);
    opacity: 0;
  }
  .row:hover .rm,
  .row:focus-within .rm {
    opacity: 1;
  }
  .rm:hover {
    color: var(--ink);
    background: var(--glass2);
  }
  .quiet {
    margin: 0 10px;
    color: var(--muted);
    font-size: 14px;
  }
  .err {
    margin: 8px 10px 0;
    color: var(--danger);
    font-size: 14px;
  }
  @media (prefers-reduced-motion: reduce) {
    .drawer {
      transition: none;
    }
  }
</style>
