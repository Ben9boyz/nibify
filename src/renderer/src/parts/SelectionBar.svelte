<script lang="ts">
  // Several songs picked (Ctrl / Cmd- or Shift-click): what can be done with them all, in a bar over the page.
  import Icon from './Icon.svelte'
  import { openMenuForMany, type MenuSong } from '../lib/menu.svelte'
  import { addToQueue, playNext } from '../lib/queue.svelte'
  import { say } from '../lib/toast.svelte'
  import { songsLabel } from '../lib/format'

  let { songs, onclear }: { songs: MenuSong[]; onclear: () => void } = $props()
</script>

{#if songs.length > 1}
  <div class="bar" role="toolbar" aria-label="{songs.length} songs picked">
    <span class="count">{songs.length} picked</span>
    <button onclick={() => (playNext(songs), say(`${songsLabel(songs)} will play next`))}>Play next</button>
    <button onclick={() => (addToQueue(songs), say(`${songsLabel(songs)} added to the queue`))}>Add to queue</button>
    <button onclick={(e) => openMenuForMany(songs, e, 'mixes')}>Add to mix ▸</button>
    <button class="x" onclick={onclear} aria-label="Clear the selection" title="Clear (Esc)"><Icon name="plus" size={16} /></button>
  </div>
{/if}

<style>
  .bar {
    position: fixed;
    left: 50%;
    bottom: 108px;
    z-index: 25;
    translate: -50% 0;
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 6px 6px 6px 16px;
    border-radius: 999px;
    background: var(--paper);
    color: var(--paper-ink);
    box-shadow: 0 18px 40px -14px #000;
    animation: up 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .count {
    margin-right: 8px;
    font: italic 600 16px var(--serif);
  }
  button {
    border: 0;
    border-radius: 999px;
    padding: 7px 12px;
    background: none;
    color: inherit;
    font-weight: 600;
    font-size: 14px;
    cursor: pointer;
  }
  button:hover {
    background: #2a1d1014;
  }
  .x {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    padding: 0;
    rotate: 45deg;
  }
  @keyframes up {
    from {
      translate: -50% 14px;
      opacity: 0;
    }
  }
</style>
