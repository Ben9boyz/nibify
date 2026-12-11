<!--
  #9: the iTunes drop-down, opened under an album card in the 2D view (src/twod/drop.ts places it). iTunes 11's
  album view in nibify's room: the album's sleeve on the left with its record peeking out (turning while this album
  plays), its songs flowing in columns on the right, by disc for a double album (lib/byDisc.ts, ported), the playing
  one marked. Play album, play from a song, open the album's page, ×. A notch points up at the card it came from.
-->
<script lang="ts">
  import { onDestroy, tick } from 'svelte';
  import { byDisc, discHeadings } from '../lib/byDisc';
  import { clock } from '../lib/format';
  import { createPlayer } from '../lib/player.svelte';
  import { pageOf } from '../lib/uri';
  import type { Album, SpotifyAdapter } from '../spotify/adapter';
  import Icon from './Icon.svelte';
  import Sleeve from './Sleeve.svelte';

  let { spotify, uri, onclose, onready }: { spotify: SpotifyAdapter; uri: string; onclose: () => void; onready?: () => void } = $props();

  // svelte-ignore state_referenced_locally (fixed for the drop-down's life)
  const player = createPlayer(spotify, 700);
  onDestroy(() => player.stop());

  let album = $state.raw<Album | null>(null);
  let failed = $state(false);
  $effect(() => {
    let current = true;
    spotify.album(uri).then(
      (a) => {
        if (!current) return;
        album = a;
        void tick().then(() => onready?.());
      },
      () => current && (failed = true),
    );
    return () => {
      current = false;
    };
  });

  const discs = $derived(album ? byDisc(album.songs) : []);
  const headed = $derived(discHeadings(discs));
  const playingHere = $derived(player.now.contextUri === uri || player.now.track?.album.uri === uri);
  const playingSong = $derived(player.now.track?.uri ?? null);
  const total = $derived(discs.reduce((sum, d) => sum + d.ms, 0));

  const play = (from?: string) => void spotify.playAlbum(uri, from).then(player.refresh, () => {});
  const openPage = () => {
    const page = pageOf(uri);
    if (page) spotify.navigate(page);
    onclose();
  };
</script>

<section class="drop" aria-label={album ? `${album.name}, its songs` : 'Album'}>
  <button class="x" type="button" onclick={onclose} aria-label="Close" title="Close (Esc)"><Icon name="x" size={17} /></button>
  <div class="slv">
    <Sleeve image={album?.coverUrl} title={album?.name ?? ''} record spinning={playingHere && !player.now.paused} label={album ? `${album.artists[0]?.name ?? ''} ★ ${album.name} ★` : ''} />
  </div>
  <div class="body">
    {#if album}
      <header>
        <h3>{album.name}</h3>
        <p class="by">{album.artists.map((a) => a.name).join(', ')} · {album.songs.length} songs · {clock(total)}</p>
        <div class="acts">
          <button class="pri" type="button" onclick={() => play()}><Icon name="play" size={14} /> Play album</button>
          <button class="ghost" type="button" onclick={openPage}>Open album page</button>
        </div>
      </header>
      <div class="songs">
        {#each discs as disc (disc.number)}
          <ol class="disc" aria-label={headed ? `Disc ${disc.number}` : undefined}>
            {#if headed}<li class="dh" aria-hidden="true">Disc {disc.number}</li>{/if}
            {#each disc.tracks as song (song.uri)}
              <li>
                <button type="button" class="song" aria-current={song.uri === playingSong} onclick={() => play(song.uri)} title="Play from {song.name}">
                  <span class="n">{#if song.uri === playingSong}<span class="eq" class:still={player.now.paused}><i></i><i></i><i></i></span>{:else}{song.n}{/if}</span>
                  <span class="t">{song.name}</span>
                  <span class="d">{clock(song.durationMs)}</span>
                </button>
              </li>
            {/each}
          </ol>
        {/each}
      </div>
    {:else if failed}
      <p class="calm">Couldn't read this album just now. <button class="ghost" type="button" onclick={openPage}>Open its page</button></p>
    {:else}
      <p class="calm">Taking the record out…</p>
    {/if}
  </div>
</section>

<style>
  .drop {
    position: relative;
    display: grid;
    grid-template-columns: 180px minmax(0, 1fr);
    gap: 28px;
    margin: 14px 2px 18px;
    padding: 24px 28px 22px 24px;
    border-radius: 14px;
    background: var(--nib-panel);
    color: var(--nib-ink);
    box-shadow:
      inset 0 0 0 1px var(--nib-line),
      0 24px 50px -24px color-mix(in srgb, var(--nib-shade) 70%, transparent);
    font: 14px/1.45 'Manrope', system-ui, sans-serif;
    animation: unfold 260ms cubic-bezier(0.2, 0.8, 0.2, 1);
    transform-origin: var(--nib-notch, 50%) top;
    box-sizing: border-box;
  }
  /* the notch, pointing up at the card */
  .drop::before {
    content: '';
    position: absolute;
    top: -9px;
    left: calc(var(--nib-notch, 50%) - 10px);
    width: 20px;
    height: 20px;
    background: var(--nib-panel);
    box-shadow: inset 1px 1px 0 var(--nib-line);
    transform: rotate(45deg);
    border-radius: 3px 0 0 0;
  }
  @keyframes unfold {
    from {
      opacity: 0;
      transform: scaleY(0.92) translateY(-6px);
    }
  }
  .x {
    position: absolute;
    top: 10px;
    right: 10px;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    border: 0;
    background: var(--nib-glass);
    color: var(--nib-ink);
    display: grid;
    place-items: center;
    cursor: pointer;
  }
  .x:hover {
    background: var(--nib-glass2);
  }
  .slv {
    width: 150px;
    align-self: start;
    --out: 0.22;
  }
  .drop:hover .slv {
    --out: 0.3;
  }
  /* no taller than the view (src/twod/drop.ts works it out; less the margins and padding): the song list shrinks
     to fit and scrolls inside, with its own scrollbar */
  .body {
    min-width: 0;
    min-height: 0;
    max-height: calc(var(--nib-drop-max, 100000px) - 32px - 46px);
    display: flex;
    flex-direction: column;
  }
  header {
    flex: none;
    margin-bottom: 14px;
    padding-right: 36px;
  }
  h3 {
    margin: 0;
    font: 500 26px/1.1 'Fraunces', serif;
  }
  .by {
    margin: 4px 0 12px;
    color: var(--nib-muted);
    font-size: 13px;
  }
  .acts {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .acts button,
  .calm button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    border: 0;
    border-radius: 999px;
    padding: 8px 16px;
    font: 700 13px 'Manrope', sans-serif;
    cursor: pointer;
  }
  .pri {
    background: var(--nib-brass);
    color: var(--nib-on-brass);
  }
  .ghost {
    background: var(--nib-glass);
    color: var(--nib-ink);
  }
  .ghost:hover {
    background: var(--nib-glass2);
  }
  /* the songs flow down in columns, iTunes-style; a disc never splits across a column where it can help it */
  /* (no overscroll-behavior: with nothing to scroll inside, it would swallow the wheel and the page wouldn't move) */
  .songs {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    columns: 2 260px;
    column-gap: 28px;
    column-rule: 1px solid var(--nib-line);
  }
  .disc {
    margin: 0 0 10px;
    padding: 0;
    list-style: none;
  }
  .dh {
    break-after: avoid;
    margin: 2px 0 4px;
    padding: 0 8px;
    font: italic 400 14px 'Fraunces', serif;
    color: var(--nib-brass);
  }
  .song {
    display: grid;
    grid-template-columns: 26px minmax(0, 1fr) auto;
    align-items: baseline;
    gap: 6px;
    width: 100%;
    padding: 5px 8px;
    border: 0;
    border-radius: 6px;
    background: none;
    color: var(--nib-ink);
    font: inherit;
    text-align: left;
    cursor: pointer;
    break-inside: avoid;
  }
  .song:hover {
    background: var(--nib-glass);
  }
  .song[aria-current='true'] {
    background: color-mix(in srgb, var(--nib-brass) 16%, transparent);
    color: var(--nib-brass);
    font-weight: 700;
  }
  .n {
    color: var(--nib-muted);
    font-variant-numeric: tabular-nums;
    text-align: right;
    padding-right: 4px;
  }
  .t {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .d {
    color: var(--nib-muted);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }
  /* the playing song's little equaliser (still when paused) */
  .eq {
    display: inline-flex;
    align-items: flex-end;
    gap: 2px;
    height: 11px;
  }
  .eq i {
    width: 3px;
    height: 100%;
    background: var(--nib-brass);
    transform-origin: bottom;
    animation: eq 0.9s ease-in-out infinite alternate;
  }
  .eq i:nth-child(2) {
    animation-delay: -0.3s;
  }
  .eq i:nth-child(3) {
    animation-delay: -0.6s;
  }
  .eq.still i {
    animation-play-state: paused;
  }
  @keyframes eq {
    from {
      transform: scaleY(0.25);
    }
  }
  .calm {
    color: var(--nib-muted);
    font: italic 400 15px 'Fraunces', serif;
  }
  @media (max-width: 640px) {
    .drop {
      grid-template-columns: 1fr;
    }
    .slv {
      width: 120px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .drop,
    .eq i {
      animation: none;
    }
  }
</style>
