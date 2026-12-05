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
    <button class="btn sm" onclick={() => (playNext(songs), say(`${songsLabel(songs)} will play next`))}>Play next</button>
    <button class="btn sm" onclick={() => (addToQueue(songs), say(`${songsLabel(songs)} added to the queue`))}>Add to queue</button>
    <button class="btn sm" onclick={(e) => openMenuForMany(songs, e, 'mixes')}>Add to mix ▸</button>
    <button class="x" onclick={onclear} aria-label="Clear the selection" title="Clear (Esc)"><Icon name="x" size={16} /></button>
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
    gap: 8px;
    padding: 6px 6px 6px 18px;
    border-radius: 999px;
    background: var(--cream);
    color: #1a1512;
    box-shadow: 0 14px 30px -8px rgba(0, 0, 0, 0.7);
    animation: up 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .count {
    margin-right: 8px;
    font: 700 14px 'Manrope', sans-serif;
  }
  /* the draft's .selbar: dark buttons on the cream bar */
  .btn {
    background: #1a1512;
    color: var(--cream);
  }
  .x {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    color: inherit;
  }
  .x:hover {
    background: rgba(26, 21, 18, 0.1);
  }
  @keyframes up {
    from {
      translate: -50% 14px;
      opacity: 0;
    }
  }
</style>
