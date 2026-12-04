<script lang="ts">
  // One record, pulled out of the crate: the sleeve with the disc sliding out of it, then its songs laid out
  // as the record's sides. Double-click (or Enter on) a song to play the album from there.
  import type { Track } from '@shared/types'
  import Icon from '../parts/Icon.svelte'
  import { go } from '../lib/nav.svelte'
  import { albumById, library, tracksFor } from '../lib/library.svelte'
  import { player, playRecord, togglePlay } from '../lib/player.svelte'
  import { toSides } from '../lib/sides'
  import { clock, runtime } from '../lib/format'

  let { id }: { id: string } = $props()

  const album = $derived(albumById(id))
  let tracks = $state<Track[] | null>(null)
  let problem = $state<string | null>(null)
  let selected = $state<string | null>(null)

  async function load(): Promise<void> {
    problem = null
    const r = await tracksFor(id)
    if (r.ok) tracks = r.value
    else problem = r.error
  }
  void load()

  const sides = $derived(tracks ? toSides(tracks) : [])
  const total = $derived(tracks?.reduce((sum, t) => sum + t.ms, 0) ?? 0)
  const isThis = $derived(!!album && player.track?.albumUri === album.uri)
  const spinning = $derived(isThis && !player.paused)

  function playAll(): void {
    if (!album) return
    if (isThis) togglePlay()
    else void playRecord(album.uri)
  }

  function playFrom(t: Track): void {
    if (album) void playRecord(album.uri, t.uri)
  }

  function onrowkey(e: KeyboardEvent, t: Track): void {
    if (e.key === 'Enter') {
      e.preventDefault()
      playFrom(t)
    }
  }
</script>

{#if library.albums && !album}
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
        {#if album.image}
          <img src={album.image} alt="" />
        {:else}
          <span class="nocover art" aria-hidden="true">{album.name.charAt(0)}</span>
        {/if}
      </div>
      <div class="words">
        <p class="kind">Album{album.year ? ` · ${album.year}` : ''}</p>
        <h1>{album.name}</h1>
        <p class="by">
          <em>{album.artist}</em>
          {#if tracks}<span> · {tracks.length} songs · {runtime(total)}</span>{/if}
        </p>
        <div class="actions">
          <button class="play" onclick={playAll}>
            <Icon name={isThis && !player.paused ? 'pause' : 'play'} size={16} />
            {isThis && !player.paused ? 'Pause' : 'Play'}
          </button>
        </div>
      </div>
    </header>

    {#if problem}
      <div class="note" role="alert">
        <p>{problem}</p>
        <button class="pill" onclick={load}>Try again</button>
      </div>
    {:else if !tracks}
      <p class="quiet" aria-live="polite">Sliding the record out of its sleeve…</p>
    {:else}
      <div class="sides">
        {#each sides as side (side.label)}
          <section class="side" aria-label="Side {side.label}">
            <h2>Side {side.label} <span>{runtime(side.ms)}</span></h2>
            <ol>
              {#each side.tracks as t (t.uri)}
                {@const now = player.track?.uri === t.uri}
                <li>
                  <div
                    class="song"
                    class:now
                    class:sel={selected === t.uri}
                    role="button"
                    tabindex="0"
                    aria-label="{t.name}, {clock(t.ms)}. Double-click to play"
                    onclick={() => (selected = t.uri)}
                    ondblclick={() => playFrom(t)}
                    onkeydown={(e) => onrowkey(e, t)}
                  >
                    <span class="n">
                      {#if now}<span class="dot vinyl" class:spin={!player.paused} aria-hidden="true"></span>{:else}{t.n}{/if}
                    </span>
                    <span class="t">
                      <span class="name">{t.name}</span>
                      {#if t.artist && t.artist !== album.artist}<span class="feat">{t.artist}</span>{/if}
                    </span>
                    <span class="len">{clock(t.ms)}</span>
                  </div>
                </li>
              {/each}
            </ol>
          </section>
        {/each}
      </div>
    {/if}
  </article>
{:else}
  <p class="quiet" aria-live="polite">Pulling the records out…</p>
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
  .jacket img {
    display: block;
  }
  .jacket img,
  .art {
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
    grid-template-columns: 28px minmax(0, 1fr) auto;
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
  .quiet {
    color: var(--ink-3);
  }
  .note {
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
