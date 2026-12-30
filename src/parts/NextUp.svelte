<!--
  Next in queue, as Spotify's Now playing panel has it: just the next song (queued, else what the album or playlist
  plays next; a click plays it), and Open queue for the whole queue (parts/Queue.svelte), there to drag, take out and
  jump in, until Close queue.
-->
<script lang="ts">
  import type { LiveQueue } from '../lib/queue.svelte';
  import type { SpotifyAdapter } from '../spotify/adapter';
  import Cover from './Cover.svelte';
  import { tryTo } from '../lib/say';
  import Queue from './Queue.svelte';

  let { spotify, queue, from = '' }: { spotify: SpotifyAdapter; queue: LiveQueue; from?: string } = $props();

  let open = $state(false);
  const next = $derived(queue.now.queued[0] ?? queue.now.nextFrom[0] ?? null);
  const jump = () => next && void tryTo('play that song', spotify.jumpTo(next.uid), queue.refresh);
</script>

<section class="card" aria-label="Next in queue">
  <div class="h">
    <h3>Next in queue</h3>
    <button class="qlink" type="button" aria-expanded={open} onclick={() => (open = !open)}>{open ? 'Close queue' : 'Open queue'}</button>
  </div>
  {#if open}
    <Queue {spotify} {queue} {from} bare />
  {:else if next}
    <button class="next" type="button" onclick={jump} aria-label="{next.track.name}, {next.track.artists.map((a) => a.name).join(', ')}" title="Play it now">
      <Cover src={next.track.coverUrl} title={next.track.name} class="pic" />
      <span class="t"><b>{next.track.name}</b><small>{next.track.artists.map((a) => a.name).join(', ')}</small></span>
    </button>
  {:else}
    <p class="none">Nothing after this one.</p>
  {/if}
</section>

<style>
  .card {
    padding: 14px 16px;
    border-radius: var(--sk-row-r, 14px);
    background: color-mix(in srgb, var(--nib-shade) 15%, transparent);
  }
  .h {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 8px;
  }
  h3 {
    margin: 0;
    font: var(--sk-weight, 500) 17px var(--nib-display, 'Fraunces'), serif;
  }
  .qlink {
    padding: 0;
    border: 0;
    background: none;
    color: var(--nib-muted);
    font: 700 13px 'Manrope', sans-serif;
    cursor: pointer;
  }
  .qlink:hover {
    color: var(--nib-ink);
    text-decoration: underline;
  }
  .next {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 6px;
    margin: 0 -6px;
    border: 0;
    border-radius: var(--sk-row-r, 8px);
    background: none;
    color: var(--nib-ink);
    text-align: left;
    cursor: pointer;
  }
  .next:hover {
    background: var(--nib-glass);
  }
  .next :global(.pic) {
    width: 44px;
    height: 44px;
    border-radius: 4px;
    flex: none;
  }
  .t {
    display: grid;
    min-width: 0;
  }
  .t b,
  .t small {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
  }
  .t b {
    font: 600 14px 'Manrope', sans-serif;
  }
  .t small {
    color: var(--nib-muted);
    font: 500 13px/1.4 'Manrope', sans-serif;
  }
  .none {
    margin: 0;
    color: var(--nib-muted);
    font-size: 14px;
  }
</style>
