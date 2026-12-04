<script lang="ts">
  import type { Account, Album } from '@shared/types'
  import { onDestroy } from 'svelte'
  import { nextTrack, playRecord, player, startPlayer, stopPlayer, togglePlay } from './lib/player.svelte'

  let { account, onlogout }: { account: Account; onlogout: () => void } = $props()

  let albums = $state<Album[] | null>(null)
  let problem = $state<string | null>(null)
  let notConnected = $state(false)

  async function load(): Promise<void> {
    problem = null
    const r = await window.nibify.albums()
    if (r.ok) albums = r.value
    else {
      problem = r.error
      notConnected = r.code === 'spotify_not_connected'
    }
  }

  async function logout(): Promise<void> {
    stopPlayer()
    await window.nibify.logout()
    onlogout()
  }

  void load()
  void startPlayer()
  onDestroy(stopPlayer)

  const playing = (a: Album): boolean => player.context === a.uri || player.track?.albumUri === a.uri
</script>

<div class="room">
  <header>
    <h1>Your library</h1>
    <span class="who">{account.username}</span>
    <button class="ghost" onclick={logout}>Log out</button>
  </header>

  {#if problem}
    <div class="note" role="alert">
      <p>{problem}</p>
      {#if notConnected}
        <a href="https://niben.no/#/lytte" target="_blank" rel="noreferrer">Open niben.no</a>
      {:else}
        <button class="ghost" onclick={load}>Try again</button>
      {/if}
    </div>
  {:else if albums === null}
    <p class="quiet" aria-live="polite">Pulling the records out…</p>
  {:else if albums.length === 0}
    <p class="quiet">No saved albums yet. Save some in Spotify and they'll show up here.</p>
  {:else}
    <p class="count">{albums.length} records, A–Z</p>
    <ul class="crate">
      {#each albums as a (a.id)}
        <li>
          <button class="row" class:on={playing(a)} onclick={() => playRecord(a.uri)} aria-label="Play {a.name} by {a.artist}">
            <span class="sleeve">
              <span class="disc vinyl" class:spin={playing(a) && !player.paused} aria-hidden="true"></span>
              {#if a.thumb || a.image}
                <img src={a.thumb ?? a.image} alt="" loading="lazy" />
              {:else}
                <span class="blank" aria-hidden="true">{a.name.slice(0, 1)}</span>
              {/if}
            </span>
            <span class="text">
              <span class="name">{a.name}</span>
              <span class="meta">{a.artist}{a.year ? ` · ${a.year}` : ''}</span>
            </span>
          </button>
        </li>
      {/each}
    </ul>
  {/if}

  <aside class="peek" aria-label="Player">
    {#if player.track}
      <span class="mini-sleeve">
        <span class="disc vinyl" class:spin={!player.paused} aria-hidden="true"></span>
        {#if player.track.image}<img src={player.track.image} alt="" />{/if}
      </span>
      <span class="text">
        <span class="name">{player.track.name}</span>
        <span class="meta">{player.track.artist}</span>
      </span>
      <button class="round" onclick={togglePlay} aria-label={player.paused ? 'Play' : 'Pause'}>{player.paused ? '▶' : '❚❚'}</button>
      <button class="round" onclick={nextTrack} aria-label="Next">⏭</button>
    {:else}
      <span class="status" class:bad={player.status === 'error'}>
        {#if player.status === 'ready'}Ready. Pick a record.
        {:else if player.status === 'error'}{player.error}
        {:else}Warming up the record player…{/if}
      </span>
    {/if}
    {#if player.error && player.status !== 'error'}<span class="status bad" role="alert">{player.error}</span>{/if}
  </aside>
</div>

<style>
  .room {
    max-width: 880px;
    margin: 0 auto;
    padding: 28px 16px 140px;
  }
  header {
    display: flex;
    align-items: baseline;
    gap: 14px;
    border-bottom: 1px solid var(--line);
    padding-bottom: 14px;
  }
  h1 {
    margin: 0;
    margin-right: auto;
    font: 600 30px/1.1 var(--serif);
  }
  .who {
    color: var(--ink-3);
  }
  .ghost {
    background: none;
    border: 1px solid var(--line);
    border-radius: 999px;
    padding: 6px 14px;
    cursor: pointer;
    color: var(--ink-2);
  }
  .ghost:hover {
    color: var(--ink);
    border-color: var(--ink-3);
  }
  .quiet,
  .count {
    color: var(--ink-3);
  }
  .count {
    font-size: 12px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    margin: 18px 0 6px;
  }
  .note {
    margin-top: 24px;
    padding: 16px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--card);
  }
  .note p {
    margin: 0 0 10px;
  }
  .note a {
    color: var(--brass);
  }
  .crate {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .row {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 16px;
    padding: 8px 10px;
    background: none;
    border: 0;
    border-radius: 8px;
    text-align: left;
    cursor: pointer;
  }
  .row:hover {
    background: #ffffff08;
  }
  .row.on .name {
    color: var(--brass);
  }
  /* the sleeve, with the record that slides out of it */
  .sleeve {
    position: relative;
    flex: none;
    width: 52px;
    height: 52px;
  }
  .sleeve img,
  .blank {
    position: relative;
    width: 52px;
    height: 52px;
    border-radius: 3px;
    object-fit: cover;
    display: grid;
    place-items: center;
    background: var(--card);
    color: var(--ink-3);
    font: italic 22px var(--serif);
    box-shadow: 0 2px 8px #0008;
  }
  .disc {
    position: absolute;
    inset: 2px;
    transition: transform 380ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .row:hover .disc {
    transform: translateX(16px);
  }
  .row.on .disc {
    transform: translateX(30px);
  }
  .text {
    display: grid;
    min-width: 0;
    padding-left: 22px;
  }
  .name,
  .meta {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .name {
    font-weight: 600;
  }
  .meta {
    color: var(--ink-2);
    font-size: 14px;
  }
  .spin {
    animation: spin 1.8s linear infinite;
  }
  /* the little player in the corner (the "peek" from the design) */
  .peek {
    position: fixed;
    right: 16px;
    bottom: 16px;
    width: min(340px, calc(100vw - 32px));
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    padding: 12px 14px;
    background: color-mix(in srgb, var(--card) 92%, transparent);
    backdrop-filter: blur(10px);
    border: 1px solid var(--line);
    border-radius: 10px;
    box-shadow: 0 20px 40px -20px #000d;
  }
  .peek .text {
    flex: 1;
    padding-left: 26px;
  }
  .mini-sleeve {
    position: relative;
    width: 44px;
    height: 44px;
  }
  .mini-sleeve img {
    position: relative;
    width: 44px;
    height: 44px;
    border-radius: 3px;
    object-fit: cover;
  }
  .mini-sleeve .disc {
    transform: translateX(24px);
  }
  .round {
    width: 34px;
    height: 34px;
    border-radius: 50%;
    border: 1px solid var(--line);
    background: var(--bg-2);
    cursor: pointer;
    font-size: 12px;
  }
  .round:hover {
    border-color: var(--brass);
  }
  .status {
    color: var(--ink-2);
    font-size: 14px;
  }
  .status.bad {
    color: var(--danger);
    flex-basis: 100%;
  }
  @keyframes spin {
    to {
      rotate: 1turn;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .spin {
      animation: none;
    }
  }
</style>
