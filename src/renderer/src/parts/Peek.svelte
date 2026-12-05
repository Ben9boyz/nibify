<script lang="ts">
  // The player while you browse: a small card in the corner. A sleeve with the record peeking out of it
  // (turning while it plays), the song, and the buttons. Clicking the song opens its album.
  import Icon from './Icon.svelte'
  import Cover from './Cover.svelte'
  import { go } from '../lib/nav.svelte'
  import { albumByUri } from '../lib/library.svelte'
  import { player, positionNow, previousTrack, togglePlay } from '../lib/player.svelte'
  import { queue, toggleQueue } from '../lib/queue.svelte'
  import { skipNext } from '../lib/ending.svelte'
  import { menuKey, openMenu, playingSong } from '../lib/menu.svelte'

  // the clock runs on between Spotify's reports
  let now = $state(performance.now())
  $effect(() => {
    if (player.paused || !player.track) return
    const timer = setInterval(() => (now = performance.now()), 500)
    return () => clearInterval(timer)
  })
  const progress = $derived(player.clock.durationMs > 0 ? positionNow(now) / player.clock.durationMs : 0)
  const album = $derived(player.track ? albumByUri(player.track.albumUri) : undefined)
</script>

{#snippet queueButton()}
<button class="cb" class:lit={queue.open} onclick={() => toggleQueue()} aria-label="Queue" aria-expanded={queue.open} title="Queue">
        <Icon name="queue" size={18} />
        {#if queue.items.length}<span class="count" aria-hidden="true">{queue.items.length}</span>{/if}
      </button>
{/snippet}

<aside class="peek" class:idle={!player.track} aria-label="Player">
  {#if player.track}
    <button class="sleeve" onclick={() => go({ kind: 'now' })} aria-label="Open the turntable" title="Open the turntable">
      <span class="disc vinyl" class:spin={!player.paused} aria-hidden="true"></span>
      <Cover src={player.track.image} title={player.track.album} class="pic" />
    </button>
    <span class="text" role="presentation" oncontextmenu={(e) => player.track && openMenu(playingSong(player.track), e)}>
      {#if album}
        <button
          class="name link"
          onclick={() => go({ kind: 'album', id: album.id })}
          onkeydown={(e) => player.track && menuKey(playingSong(player.track), e)}
          title="Open {album.name}">{player.track.name}</button
        >
      {:else}
        <span class="name">{player.track.name}</span>
      {/if}
      <span class="by">{player.track.artist}</span>
    </span>
    <span class="buttons">
      <button class="cb" onclick={previousTrack} aria-label="Previous"><Icon name="prev" /></button>
      <button class="cb big" onclick={togglePlay} aria-label={player.paused ? 'Play' : 'Pause'}><Icon name={player.paused ? 'play' : 'pause'} /></button>
      <button class="cb" onclick={skipNext} aria-label="Next"><Icon name="next" /></button>
      {@render queueButton()}
    </span>
    <span class="bar" aria-hidden="true"><span style:width="{progress * 100}%"></span></span>
  {:else}
    <span class="status" class:bad={player.status === 'error'}>
      {#if player.status === 'ready'}Ready. Pick a record.
      {:else if player.status === 'error'}{player.error}
      {:else}Warming up the record player…{/if}
    </span>
    {@render queueButton()}
  {/if}
  {#if player.error && player.status !== 'error'}<span class="status bad" role="alert">{player.error}</span>{/if}
</aside>

<style>
  .peek {
    position: fixed;
    right: 16px;
    bottom: 16px;
    z-index: 20;
    width: min(470px, calc(100vw - 32px));
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px 14px;
    padding: 10px 14px 12px 10px;
    background: color-mix(in srgb, #241b14 94%, transparent);
    backdrop-filter: blur(14px);
    border: 1px solid #ffffff12;
    border-radius: 14px;
    box-shadow: 0 24px 50px -20px #000;
    overflow: hidden;
  }
  .peek.idle {
    width: auto;
    padding: 12px 16px;
  }
  .sleeve {
    position: relative;
    flex: none;
    width: 64px;
    height: 64px;
    margin-right: 30px;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
  }
  /* the record slides a little further out: it wants to be played */
  .sleeve:hover .disc,
  .sleeve:focus-visible .disc {
    translate: 40px 0;
  }
  .disc {
    transition: translate 300ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .sleeve :global(.pic) {
    position: relative;
    width: 64px;
    height: 64px;
    border-radius: 3px;
    object-fit: cover;
    box-shadow: 0 6px 14px -6px #000;
  }
  .disc {
    position: absolute;
    inset: 3px;
    translate: 32px 0;
  }
  .text {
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
    text-align: left;
  }
  .link {
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
  }
  .link:hover {
    text-decoration: underline;
  }
  .by {
    font: italic 15px 'Fraunces', serif;
    color: var(--muted);
  }
  .buttons {
    display: flex;
    align-items: center;
    gap: 4px;
  }
  /* the draft's round control buttons (app.css), a size smaller in the card */
  .cb {
    width: 38px;
    height: 38px;
  }
  .cb.big {
    width: 46px;
    height: 46px;
  }
  .cb.lit {
    color: var(--brass);
  }
  .count {
    position: absolute;
    top: 1px;
    right: 0;
    min-width: 15px;
    height: 15px;
    padding: 0 3px;
    border-radius: 8px;
    background: var(--brass);
    color: #1a1512;
    font: 700 10px/15px 'Manrope', sans-serif;
  }
  .bar {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 3px;
    background: #ffffff10;
  }
  .bar span {
    display: block;
    height: 100%;
    background: var(--brass);
    transition: width 500ms linear;
  }
  .status {
    color: var(--muted);
    font-size: 14px;
  }
  .status.bad {
    color: var(--danger);
    flex-basis: 100%;
  }
  @media (max-width: 720px) {
    .peek {
      left: 8px;
      right: 8px;
      bottom: 8px;
      width: auto;
    }
    .sleeve {
      width: 48px;
      height: 48px;
      margin-right: 18px;
    }
    .sleeve :global(.pic) {
      width: 48px;
      height: 48px;
    }
    .disc {
      translate: 22px 0;
    }
    /* small card: play/pause, next and the queue stay; previous goes */
    .buttons .cb:first-child {
      display: none;
    }
  }
</style>
