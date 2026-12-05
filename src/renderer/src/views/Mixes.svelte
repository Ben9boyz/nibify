<script lang="ts">
  // Mixes: your Spotify playlists as mix CDs. Yours first (they can be changed), then the ones you follow.
  import JewelCase from '../parts/JewelCase.svelte'
  import Icon from '../parts/Icon.svelte'
  import { go } from '../lib/nav.svelte'
  import { library, loadLibrary } from '../lib/library.svelte'
  import { player, playRecord } from '../lib/player.svelte'
  import { newMix } from '../lib/mixes.svelte'
  import { drag, mixDropTarget } from '../lib/drag.svelte'

  let making = $state(false)
  async function make(): Promise<void> {
    making = true
    await newMix()
    making = false
  }
</script>

<section>
  <header>
    <h1>Mixes</h1>
    <button class="btn" onclick={make} disabled={making}><Icon name="plus" size={16} /> {making ? 'Making…' : 'New mix'}</button>
  </header>

  {#if library.error && !library.mixes}
    <div class="note" role="alert">
      <p>{library.error}</p>
      <button class="btn sm" onclick={loadLibrary}>Try again</button>
    </div>
  {:else if !library.mixes}
    <p class="quiet" aria-live="polite">Loading your mixes…</p>
  {:else if library.mixes.length === 0}
    <p class="quiet">No mixes yet. Make one, or add songs to a new mix from any song's menu.</p>
  {:else}
    <ul class="grid">
      {#each library.mixes as m (m.id)}
        {@const on = player.context === m.uri}
        <li class:over={drag.over === m.uri} {...mixDropTarget(m)}>
          <button class="mix" onclick={() => go({ kind: 'mix', id: m.id })} aria-label="{m.name}, {m.count} songs{m.editable ? '' : `, by ${m.owner}`}">
            <JewelCase image={m.image ?? m.thumb} title={m.name} out={on} spinning={on && !player.paused} />
            <span class="name">{m.name}</span>
            <span class="meta">{m.count} songs · {m.editable ? 'yours' : `by ${m.owner}`}</span>
          </button>
          <button class="drop" onclick={() => playRecord(m.uri)} aria-label="Play {m.name}" title="Play"><Icon name="play" size={18} /></button>
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  header {
    display: flex;
    align-items: center;
    gap: 18px;
    padding: 18px 0 22px;
  }
  h1 {
    margin: 0;
    font: 500 44px/1.05 'Fraunces', serif;
  }
  .grid {
    list-style: none;
    margin: 0;
    padding: 0 0 0 4px;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 168px), 1fr));
    gap: 30px 34px;
  }
  li {
    position: relative;
    border-radius: 8px;
  }
  li.over {
    outline: 2px solid var(--brass);
    outline-offset: 6px;
  }
  .mix {
    width: 100%;
    display: grid;
    gap: 4px;
    padding: 0;
    border: 0;
    background: none;
    text-align: left;
    cursor: pointer;
  }
  .mix :global(.jewel) {
    width: 82%;
    margin-bottom: 8px;
  }
  .mix:hover :global(.disc),
  .mix:focus-visible :global(.disc) {
    translate: 22% 0;
  }
  .name {
    font: 600 16px/1.25 'Manrope', sans-serif;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .meta {
    font-size: 13px;
    color: var(--muted);
  }
  .drop {
    position: absolute;
    left: calc(82% - 50px);
    top: calc(82% - 50px);
    width: 40px;
    height: 40px;
    border-radius: 50%;
    border: 0;
    display: grid;
    place-items: center;
    padding-left: 3px;
    background: var(--brass);
    color: #1a1512;
    box-shadow: 0 6px 14px -4px #000c;
    cursor: pointer;
    opacity: 0;
    transition: opacity 160ms;
  }
  li:hover .drop,
  li:focus-within .drop {
    opacity: 1;
  }
  .quiet {
    color: var(--muted);
  }
  .note p {
    margin: 0 0 10px;
  }
</style>
