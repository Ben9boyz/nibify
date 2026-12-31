<!--
  One of an artist's records, in their discography (parts/ArtistShelf.svelte) and among their top albums
  (parts/ArtistTop.svelte): pressed it opens, ▶ plays it, dragged it goes where covers go, right-click is Spotify's menu.
-->
<script lang="ts" module>
  export const KINDS: { kind: Release['kind']; many: string; one: string }[] = [
    { kind: 'album', many: 'Albums', one: 'Album' },
    { kind: 'ep', many: 'EPs', one: 'EP' },
    { kind: 'single', many: 'Singles', one: 'Single' },
    { kind: 'compilation', many: 'Compilations', one: 'Compilation' },
  ];
</script>

<script lang="ts">
  import { tryTo } from '../lib/say';
  import { spotifyMenu } from '../lib/menu';
  import { pointedAt, pointedAway } from '../lib/pointed';
  import { readRecord } from '../lib/records';
  import type { Release, SpotifyAdapter } from '../spotify/adapter';
  import Cover from './Cover.svelte';
  import Icon from './Icon.svelte';

  let { spotify, r, playing, onopen }: { spotify: SpotifyAdapter; r: Release; /** the album playing: it wears the room's accent */ playing: string | null; onopen: () => void } = $props();

  const about = $derived([r.date.slice(0, 4), KINDS.find((k) => k.kind === r.kind)!.one].filter(Boolean).join(' · '));
  const play = (e: MouseEvent) => {
    e.stopPropagation();
    void tryTo(`play ${r.name}`, spotify.playAlbum(r.uri));
  };
  // pointed at for a moment: its songs read ahead
  const ahead = () => pointedAt(() => void readRecord(spotify, r.uri).catch(() => {}));
  $effect(() => pointedAway);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions (as the 2D view's own cards) -->
<div class="card" class:playing={r.uri === playing} draggable="true" ondragstart={(e) => spotify.dragLibraryItem(e, r.uri, r.name)} onpointerenter={ahead} onpointerleave={pointedAway} oncontextmenu={(e) => spotifyMenu(r.uri, e)}>
  <button class="open" type="button" onclick={onopen} data-record={r.uri} title={r.name}>
    <span class="pic"><Cover src={r.coverUrl} title={r.name} /></span>
    <span class="nm">{r.name}</span>
    <small>{about}</small>
  </button>
  <button class="play" type="button" onclick={play} aria-label="Play {r.name}"><Icon name="play" size={16} /></button>
</div>

<style>
  *,
  * :global(*) {
    box-sizing: border-box;
  }
  /* (inside its edge, as each place draws nothing outside itself, and over the cover, which grows under the hand) */
  .playing .pic {
    position: relative;
  }
  .playing .pic::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    box-shadow: inset 0 0 0 3px var(--nib-brass);
  }
  .playing .nm {
    font-weight: 700;
  }
  button {
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  button:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
  .card {
    position: relative;
  }
  .open {
    display: block;
    width: 100%;
    padding: 0;
    border-radius: var(--sk-cover-r, 8px);
    text-align: left;
  }
  .pic {
    display: block;
    aspect-ratio: 1;
    border-radius: var(--sk-cover-r, 8px);
    overflow: hidden;
    background: var(--nib-glass);
    box-shadow: 0 8px 20px -12px color-mix(in srgb, var(--nib-shadow) 80%, transparent);
  }
  .pic :global(.cover) {
    width: 100%;
    height: 100%;
    transition: transform 0.45s cubic-bezier(0.16, 1, 0.3, 1);
  }
  .card:hover .pic :global(.cover) {
    transform: scale(1.035);
  }
  .nm {
    display: block;
    margin-top: 9px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
  }
  small {
    color: var(--nib-muted);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }
  /* (its place: the cover's bottom corner, whatever the width, the cover being square) */
  .play {
    position: absolute;
    top: 0;
    right: 8px;
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    margin-top: calc(100% - 46px);
    border-radius: var(--sk-play-r, 50%);
    corner-shape: var(--sk-play-c, round);
    background: var(--sk-play, var(--nib-brass));
    color: var(--sk-play-ink, var(--nib-on-brass));
    box-shadow: var(--sk-play-edge, none);
    opacity: 0;
    transform: translateY(6px);
    transition:
      opacity 0.18s,
      transform 0.25s cubic-bezier(0.3, 1.5, 0.5, 1);
  }
  /* (as on Home's covers, theme/nibify.css) */
  .play:not(:focus-visible) {
    outline: 1px solid color-mix(in srgb, currentColor 34%, transparent);
    outline-offset: -1px;
  }
  .card:hover .play,
  .play:focus-visible {
    opacity: 1;
    transform: none;
  }
  @media (prefers-reduced-motion: reduce) {
    .pic :global(.cover),
    .play {
      transition: none;
    }
  }
</style>
