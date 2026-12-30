<!--
  Under an open album's songs, as on Spotify's own album pages: the other records of its artist, those listened to the
  most first, and the artists their listeners like too. A record opens over this one, an artist's name their discography.
  Read a moment after the album has opened: one only passed by asks nothing of Spotify.
-->
<script lang="ts">
  import { readDiscography, warmDiscography } from '../lib/discography';
  import { pointedAt, pointedAway } from '../lib/pointed';
  import { spotifyMenu } from '../lib/menu';
  import type { Artist, Discography, Release, SpotifyAdapter } from '../spotify/adapter';
  import Cover from './Cover.svelte';
  import Icon from './Icon.svelte';
  import ReleaseCard from './ReleaseCard.svelte';

  let {
    spotify,
    artist,
    not,
    onartist,
    onrecord,
  }: {
    spotify: SpotifyAdapter;
    artist: Artist;
    /** the album they're under */
    not: string;
    onartist: (uri: string, name: string) => void;
    onrecord: (uri: string, shown: { name: string; coverUrl: string | null }, among: readonly Release[]) => void;
  } = $props();

  const WAIT_MS = 700;
  /** a card's least width, and what's between two */
  const CARD = 150;
  const GAP = 20;
  let shelf = $state.raw<Discography | null>(null);
  let failed = $state(false);
  $effect(() => {
    const { uri } = artist;
    let current = true;
    const soon = setTimeout(() => {
      readDiscography(spotify, uri).then(
        (d) => current && (shelf = d),
        () => current && (failed = true),
      );
    }, WAIT_MS);
    return () => ((current = false), clearTimeout(soon));
  });

  /** as many as stand in one row */
  let wide = $state(0);
  const fit = $derived(wide ? Math.max(2, Math.floor((wide + GAP) / (CARD + GAP))) : 6);

  const KIND = { album: 0, ep: 1, single: 2, compilation: 3 } as const;
  const others = $derived.by(() => {
    if (!shelf) return [];
    const top = shelf.topAlbums ?? [];
    const place = (r: Release) => (top.includes(r.uri) ? top.indexOf(r.uri) - top.length : KIND[r.kind]);
    const was = shelf.releases.find((r) => r.uri === not)?.name;
    // (each name once, and not this one's: Spotify has some albums twice)
    const names = new Set([was]);
    return shelf.releases
      .filter((r) => r.uri !== not)
      .sort((a, b) => place(a) - place(b))
      .filter((r) => !names.has(r.name) && names.add(r.name));
  });
  const shown = $derived(others.slice(0, fit));
  const fans = $derived((shelf?.related ?? []).slice(0, fit));

  const onNow = () => spotify.nowPlaying().track?.album.uri ?? null;
  let playing = $state(onNow());
  $effect(() => spotify.onSongChange(() => (playing = onNow())));
  $effect(() => pointedAway);
</script>

<div class="besides" bind:clientWidth={wide} style:--fit={fit}>
  <h4><button type="button" onclick={() => onartist(artist.uri, artist.name)} title="Everything {artist.name} has put out"><span>More by {artist.name}</span><Icon name="forward" size={14} /></button></h4>
  {#if shelf && !others.length}
    <p>Nothing else of theirs is on Spotify.</p>
  {:else if failed}
    <p>Couldn't read their other records just now.</p>
  {:else}
    <div class="row" aria-busy={!shelf}>
      {#each shown as r (r.uri)}<div class="in"><ReleaseCard {spotify} {r} {playing} onopen={() => onrecord(r.uri, { name: r.name, coverUrl: r.coverUrl }, others)} /></div>{/each}
      {#if !shelf}{#each { length: fit } as _, i (i)}<div class="wait"><span></span><i></i></div>{/each}{/if}
    </div>
  {/if}
  {#if fans.length}
    <h4 class="still">Fans also like</h4>
    <div class="row">
      {#each fans as a (a.uri)}
        <button class="fan in" type="button" onclick={() => onartist(a.uri, a.name)} onpointerenter={() => pointedAt(() => warmDiscography(spotify, a.uri))} onpointerleave={pointedAway} oncontextmenu={(e) => spotifyMenu(a.uri, e)} title={a.name}>
          <span class="face"><Cover src={a.imageUrl} title={a.name} /></span>
          <span class="nm">{a.name}</span>
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .besides,
  .besides * {
    box-sizing: border-box;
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
    outline-offset: 3px;
  }
  h4 {
    margin: 0 0 16px;
    font: var(--sk-weight, 600) 20px/1.3 var(--nib-display, 'Fraunces'), serif;
  }
  h4 button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    max-width: 100%;
    padding: 0;
    border-radius: 4px;
  }
  h4 span {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
  }
  h4 button :global(svg) {
    flex: none;
    color: var(--nib-muted);
    transition: translate 0.2s;
  }
  h4 button:hover :global(svg) {
    color: var(--nib-ink);
    translate: 3px;
  }
  .still {
    margin-top: 30px;
  }
  .row {
    display: grid;
    grid-template-columns: repeat(var(--fit), minmax(0, 1fr));
    gap: 20px;
    padding-bottom: 12px;
  }
  .in {
    min-width: 0;
    animation: in 0.26s ease-out;
  }
  @keyframes in {
    from {
      opacity: 0.2;
    }
  }
  .fan {
    display: block;
    padding: 0;
    border-radius: 12px;
    text-align: center;
  }
  .face {
    display: block;
    aspect-ratio: 1;
    border-radius: 50%;
    overflow: hidden;
    background: var(--nib-glass);
  }
  .face :global(.cover) {
    width: 100%;
    height: 100%;
    transition: transform 0.45s cubic-bezier(0.16, 1, 0.3, 1);
  }
  .fan:hover .face :global(.cover) {
    transform: scale(1.035);
  }
  .nm {
    display: block;
    margin-top: 10px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
  }
  .wait span {
    display: block;
    aspect-ratio: 1;
    border-radius: var(--sk-cover-r, 8px);
    background: var(--nib-glass);
  }
  .wait i {
    display: block;
    width: 70%;
    height: 10px;
    margin: 14px 0 21px;
    border-radius: 5px;
    background: var(--nib-glass);
  }
  p {
    margin: 0 0 16px;
    color: var(--nib-muted);
  }
  @media (prefers-reduced-motion: reduce) {
    .in {
      animation: none;
    }
  }
</style>
