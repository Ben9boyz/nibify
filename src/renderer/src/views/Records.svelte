<script lang="ts">
  // Records: every saved album standing in one crate, filed A–Z by artist behind paper dividers, like the
  // bins in a record shop. Hover to flip through; click a sleeve to pull it out (open it); the brass
  // button on it plays it.
  import type { Album } from '@shared/types'
  import Icon from '../parts/Icon.svelte'
  import { go } from '../lib/nav.svelte'
  import { library, loadLibrary } from '../lib/library.svelte'
  import { player, playRecord } from '../lib/player.svelte'
  import { crateLetter, shortYear } from '../lib/format'

  const bins = $derived.by(() => {
    const out: { letter: string; albums: Album[] }[] = []
    for (const a of library.albums ?? []) {
      const letter = crateLetter(a.artist)
      const last = out.at(-1)
      if (last?.letter === letter) last.albums.push(a)
      else out.push({ letter, albums: [a] })
    }
    return out
  })

  // what the crate's front label reads: the record your finger is on
  let looking = $state<Album | null>(null)
  const playingUri = $derived(player.track?.albumUri ?? player.context)
</script>

<section class="records">
  <header>
    <h1>Records</h1>
    {#if library.albums}
      <p>{library.albums.length} saved albums, A–Z by artist. Flip through, pull one out to open it.</p>
    {/if}
  </header>

  {#if library.error}
    <div class="note" role="alert">
      <p>{library.error}</p>
      {#if library.code === 'spotify_not_connected'}
        <a href="https://niben.no/#/lytte" target="_blank" rel="noreferrer">Open niben.no</a>
      {:else}
        <button onclick={loadLibrary}>Try again</button>
      {/if}
    </div>
  {:else if library.albums === null}
    <p class="quiet" aria-live="polite">Pulling the records out…</p>
  {:else if library.albums.length === 0}
    <p class="quiet">No saved albums yet. Save some in Spotify and they'll be filed in here.</p>
  {:else}
    <div class="crate">
      <div class="inside">
        {#each bins as bin (bin.letter)}
          <div class="bin" role="group" aria-label={bin.letter}>
            <span class="divider" aria-hidden="true"><span>{bin.letter}</span></span>
            {#each bin.albums as a (a.id)}
              <div class="sleeve" class:playing={playingUri === a.uri} onmouseenter={() => (looking = a)} onfocusin={() => (looking = a)} role="presentation">
                <button class="pull" onclick={() => go({ kind: 'album', id: a.id })} aria-label="{a.name} by {a.artist}{a.year ? `, ${a.year}` : ''}">
                  {#if a.image || a.thumb}
                    <img src={a.image ?? a.thumb} alt="" loading="lazy" draggable="false" />
                  {:else}
                    <span class="nocover art" aria-hidden="true">{a.name.charAt(0)}</span>
                  {/if}
                  {#if a.year}<span class="year" aria-hidden="true">{shortYear(a.year)}</span>{/if}
                </button>
                <button class="drop" onclick={() => playRecord(a.uri)} aria-label="Play {a.name}" title="Play"><Icon name="play" size={18} /></button>
              </div>
            {/each}
          </div>
        {/each}
      </div>
      <div class="front" aria-live="polite">
        {#if looking}
          <span class="label"><b>{looking.name}</b> · {looking.artist}{looking.year ? `, ${looking.year}` : ''}</span>
        {:else}
          <span class="label quiet-label">A–Z</span>
        {/if}
      </div>
    </div>
  {/if}
</section>

<style>
  header {
    padding: 18px 0 18px;
  }
  h1 {
    margin: 0;
    font: 600 44px/1.05 var(--serif);
    letter-spacing: -0.01em;
  }
  header p {
    margin: 6px 0 0;
    color: var(--ink-2);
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
  .note a {
    color: var(--brass);
  }
  .note button {
    background: none;
    border: 1px solid var(--line);
    border-radius: 999px;
    padding: 6px 14px;
    cursor: pointer;
  }

  /* the crate: a wooden box; the records stand inside, the front board carries a paper label */
  .crate {
    --sleeve: clamp(96px, 13cqi, 148px);
    border-radius: 6px;
    background: linear-gradient(180deg, #2a1c10, #20160d);
    box-shadow:
      inset 0 0 0 1px #6b4a2c55,
      inset 0 18px 40px -20px #000c,
      0 30px 50px -30px #000;
    overflow: hidden;
  }
  .inside {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 34px 26px;
    padding: 34px 26px 18px calc(26px + var(--sleeve) * 0.42);
    background:
      repeating-linear-gradient(180deg, transparent 0 calc(var(--sleeve) + 33px), #00000055 calc(var(--sleeve) + 33px) calc(var(--sleeve) + 34px)),
      radial-gradient(120% 80% at 50% 0%, #3a281855, transparent);
  }
  .bin {
    display: flex;
    align-items: flex-end;
  }
  /* a record-shop divider: a paper card, taller than the sleeves, with its letter on a tab */
  .divider {
    position: relative;
    flex: none;
    width: calc(var(--sleeve) * 0.5);
    height: calc(var(--sleeve) + 14px);
    margin-right: calc(var(--sleeve) * -0.3);
    margin-left: calc(var(--sleeve) * -0.42);
    background: linear-gradient(90deg, #d9ccb4, var(--paper));
    border-radius: 3px 3px 2px 2px;
    box-shadow: 2px 0 6px #0006;
    z-index: 0;
  }
  .divider span {
    position: absolute;
    top: -20px;
    left: 4px;
    min-width: 30px;
    padding: 3px 8px 4px;
    border-radius: 5px 5px 0 0;
    background: var(--paper);
    color: var(--paper-ink);
    font: 700 16px/1 var(--serif);
    text-align: center;
  }
  /* each sleeve stands leaning on the one behind; hovering flips it forward and spreads the row */
  .sleeve {
    position: relative;
    flex: none;
    width: var(--sleeve);
    height: var(--sleeve);
    margin-right: calc(var(--sleeve) * -0.58);
    transform-origin: 50% 100%;
    transition:
      translate 260ms cubic-bezier(0.2, 0.8, 0.2, 1),
      margin 260ms cubic-bezier(0.2, 0.8, 0.2, 1),
      rotate 260ms cubic-bezier(0.2, 0.8, 0.2, 1);
    rotate: -2deg;
  }
  .sleeve:last-child {
    margin-right: 0;
  }
  .pull {
    display: block;
    width: 100%;
    height: 100%;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
  }
  /* the needle-drop button: hidden until you're on the sleeve */
  .drop {
    position: absolute;
    right: 8px;
    bottom: 8px;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    border: 0;
    display: grid;
    place-items: center;
    padding-left: 3px;
    background: var(--brass);
    color: var(--brass-ink);
    box-shadow: 0 6px 14px -4px #000c;
    cursor: pointer;
    opacity: 0;
    translate: 0 6px;
    transition:
      opacity 160ms,
      translate 160ms;
  }
  .sleeve:hover .drop,
  .sleeve:focus-within .drop {
    opacity: 1;
    translate: 0 0;
  }
  .drop:hover {
    scale: 1.06;
  }
  .sleeve img {
    display: block;
  }
  .sleeve img,
  .art {
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 2px;
    box-shadow:
      -6px 0 12px -4px #000c,
      inset 0 0 0 1px #ffffff14;
    font-size: calc(var(--sleeve) * 0.4);
  }
  .sleeve:hover,
  .sleeve:focus-within {
    translate: 0 -16px;
    rotate: 0deg;
    margin-right: calc(var(--sleeve) * -0.1);
    z-index: 2;
  }
  .pull:focus-visible {
    outline-offset: 4px;
  }
  .year {
    position: absolute;
    top: 7px;
    left: 7px;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--brass);
    color: var(--brass-ink);
    font: 600 12px/1 var(--serif);
    box-shadow: 0 2px 6px #0007;
  }
  /* the record that's playing: lifted a little, with a brass edge */
  .sleeve.playing img,
  .sleeve.playing .art {
    box-shadow:
      -6px 0 12px -4px #000c,
      0 0 0 2px var(--brass);
  }
  .front {
    display: flex;
    justify-content: center;
    padding: 14px 16px;
    background:
      repeating-linear-gradient(90deg, #ffffff06 0 2px, transparent 2px 9px),
      linear-gradient(180deg, var(--wood), var(--wood-2));
    border-top: 1px solid #8a643f66;
  }
  .label {
    max-width: 100%;
    padding: 5px 14px;
    border-radius: 3px;
    background: var(--paper);
    color: var(--paper-ink);
    font-size: 14px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    box-shadow: 0 2px 4px #0006;
  }
  .quiet-label {
    font: 600 14px var(--serif);
    letter-spacing: 0.2em;
  }
</style>
