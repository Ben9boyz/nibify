<!--
  Under the songs of a playlist you can add to, as on Spotify's own pages: songs that go with it, ten at a time, each with
  Add, and Refresh for other ones. One that's added goes up into the playlist and the next takes its place. Read a moment
  after the playlist has opened, and once they're near: one only passed by asks nothing of Spotify.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { hrefOf } from '../lib/discography';
  import { clock, short } from '../lib/format';
  import { intoPlaylist } from '../lib/intoPlaylist';
  import { spotifyMenu } from '../lib/menu';
  import { queueUp } from '../lib/queueUp';
  import { tryTo } from '../lib/say';
  import { twice } from '../lib/twice';
  import type { SpotifyAdapter, Track } from '../spotify/adapter';
  import Cover from './Cover.svelte';
  import Icon from './Icon.svelte';

  let {
    spotify,
    uri,
    name,
    songs,
    playingSong,
    onlink,
  }: {
    spotify: SpotifyAdapter;
    uri: string;
    name: string;
    songs: readonly Track[];
    playingSong: string | null;
    onlink: (e: MouseEvent, uri: string) => void;
  } = $props();

  const WAIT_MS = 700;
  const NEAR_PX = 900;
  const SHOWN = 10;
  /** (some to spare: Refresh and what follows an added one are there at once) */
  const READ = 30;

  let pool = $state.raw<Track[]>([]);
  let busy = $state(true);
  let failed = $state(false);
  let adding = $state<string | null>(null);
  let queued = $state<string | null>(null);
  /** all that have been shown here: they don't come back */
  const seen = new Set<string>();
  let asked = 0;

  const there = $derived(new Set(songs.map((s) => s.uri)));
  const left = $derived(pool.filter((t) => !there.has(t.uri)));
  const shown = $derived(left.slice(0, SHOWN));

  async function read(): Promise<void> {
    const n = ++asked;
    busy = true;
    try {
      let found = await spotify.recommended(uri, songs, [...seen], READ);
      // (all there is has been shown: round again)
      if (!found.length && seen.size) {
        seen.clear();
        found = await spotify.recommended(uri, songs, [], READ);
      }
      if (n !== asked) return;
      // (each once: Spotify may give one twice)
      pool = found.filter((t, i) => found.findIndex((x) => x.uri === t.uri) === i);
      failed = false;
    } catch {
      if (n === asked) failed = true;
    }
    if (n === asked) busy = false;
  }
  // (under hundreds of songs, only once they're scrolled near)
  let box = $state<HTMLElement>();
  $effect(() => {
    void uri;
    const at = box;
    if (!at) return;
    let near: IntersectionObserver | undefined;
    const soon = setTimeout(() => {
      if (typeof IntersectionObserver !== 'function') return void untrack(read);
      near = new IntersectionObserver(
        (seen) => {
          if (!seen.some((e) => e.isIntersecting)) return;
          near?.disconnect();
          void untrack(read);
        },
        { root: at.closest('.songs'), rootMargin: `${NEAR_PX}px 0px` },
      );
      near.observe(at);
    }, WAIT_MS);
    return () => (clearTimeout(soon), near?.disconnect(), asked++);
  });

  function refresh(): void {
    for (const t of shown) seen.add(t.uri);
    const rest = left.slice(SHOWN);
    if (rest.length >= SHOWN) pool = rest;
    else void read();
  }
  async function add(t: Track): Promise<void> {
    if (adding) return;
    adding = t.uri;
    const done = await intoPlaylist(spotify, { uri, name }, [t.uri]);
    adding = null;
    if (!done) return;
    seen.add(t.uri);
    pool = pool.filter((x) => x !== t);
    if (!left.length) void read();
  }
  // (it plays from its own album: it isn't in this playlist yet; by itself where Spotify didn't say which that is)
  const play = (t: Track) => void tryTo('play that song', t.album.uri ? spotify.playAlbum(t.album.uri, t.uri) : spotify.playAlbum(t.uri));
  const enqueue = (t: Track) => void tryTo('add it to the queue', queueUp(spotify, [t.uri], `${short(t.name)} added to the queue`), () => (queued = t.uri));
</script>

<div bind:this={box}>{#if busy || failed || shown.length}
  <section aria-label="Recommended" aria-busy={busy}>
    <h4>Recommended</h4>
    <p>{failed ? "Spotify didn't answer just now." : songs.length ? "Based on what's in this playlist" : "Based on this playlist's name"}</p>
    {#if !failed}
      <ul class:old={busy && !!shown.length}>
        {#each shown as t (t.uri)}
          <!-- svelte-ignore a11y_no_noninteractive_element_interactions (dragged, and Spotify's menu, as any song) -->
          <li class:on={t.uri === playingSong} draggable="true" ondragstart={(e) => spotify.dragLibraryItem(e, t.uri, t.name)} oncontextmenu={(e) => spotifyMenu(t.uri, e)}>
            <button class="go" type="button" onclick={twice(() => play(t))} aria-label="Play {t.name}" title="Play {t.name}"></button>
            <!-- (its play sign plays at the first press, as Spotify's does; the row's own at the second) -->
            <button class="pic" type="button" tabindex="-1" aria-hidden="true" onclick={() => play(t)}><Cover src={t.coverUrl} title={t.name} /><i><Icon name="play" size={18} /></i></button>
            <span class="t"><b>{t.name}</b><small>{#each t.artists as a, i (i)}{#if i}{', '}{/if}<a href={hrefOf(a.uri) ?? undefined} onclick={(e) => onlink(e, a.uri)} draggable="false">{a.name}</a>{/each}</small></span>
            <span class="alb"><a href={hrefOf(t.album.uri) ?? undefined} onclick={(e) => onlink(e, t.album.uri)} draggable="false">{t.album.name}</a></span>
            <button class="q" type="button" onclick={() => enqueue(t)} aria-label="Add {t.name} to the queue" title={queued === t.uri ? 'In the queue' : 'Add to queue'}><Icon name={queued === t.uri ? 'check' : 'queue'} size={15} /></button>
            <span class="len">{t.durationMs ? clock(t.durationMs) : ''}</span>
            <button class="add" type="button" disabled={adding === t.uri} onclick={() => void add(t)} aria-label="Add {t.name} to {name}">Add</button>
          </li>
        {/each}
        {#if busy && !shown.length}{#each { length: SHOWN } as _, i (i)}<li class="wait" aria-hidden="true"><span class="pic"></span><span class="t"><i style:width="{34 + ((i * 17) % 30)}%"></i><i style:width="{18 + ((i * 11) % 16)}%"></i></span></li>{/each}{/if}
      </ul>
    {/if}
    <button class="more" class:busy type="button" disabled={busy} onclick={failed ? () => void read() : refresh}><Icon name="refresh" size={15} />{failed ? 'Try again' : 'Refresh'}</button>
  </section>
{/if}</div>

<style>
  section,
  section * {
    box-sizing: border-box;
  }
  section {
    padding-top: 14px;
    container-type: inline-size;
  }
  button {
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  :is(button, a):focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
  h4 {
    margin: 0;
    font: var(--sk-weight, 600) 20px/1.3 var(--nib-display, 'Fraunces'), serif;
  }
  p {
    margin: 2px 0 14px;
    color: var(--nib-muted);
    font-size: 13px;
  }
  ul {
    margin: 0 -12px;
    padding: 0;
    list-style: none;
    transition: opacity 0.2s;
  }
  .old {
    opacity: 0.45;
  }
  li {
    position: relative;
    display: flex;
    align-items: center;
    gap: 14px;
    height: 56px;
    padding: 0 12px;
    border-radius: var(--sk-row-r, 8px);
  }
  li:not(.wait) {
    animation: in 0.26s ease-out;
  }
  @keyframes in {
    from {
      opacity: 0.2;
    }
  }
  li:not(.wait):hover,
  li:focus-within {
    background: var(--nib-glass);
  }
  .on b {
    color: var(--nib-brass);
  }
  /* (the whole row plays; what's pressed on it lies over that) */
  .go {
    position: absolute;
    inset: 0;
    border-radius: inherit;
  }
  li :is(a, .q, .add) {
    position: relative;
  }
  .pic {
    position: relative;
    flex: none;
    width: 42px;
    height: 42px;
    border-radius: 4px;
    overflow: hidden;
    padding: 0;
    background: var(--nib-glass);
  }
  .pic :global(.cover) {
    width: 100%;
    height: 100%;
  }
  .pic i {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    /* fixed colour: over a cover, whatever the room */
    background: rgba(0, 0, 0, 0.5);
    /* fixed colour: on that shade */
    color: #fff;
    opacity: 0;
    transition: opacity 0.15s;
  }
  li:hover .pic i,
  .go:focus-visible ~ .pic i {
    opacity: 1;
  }
  .t {
    flex: 4 1 0;
    display: grid;
    min-width: 0;
    pointer-events: none;
  }
  .t a {
    pointer-events: auto;
  }
  .alb {
    flex: 3 1 0;
    min-width: 0;
    color: var(--nib-muted);
    font-size: 13px;
  }
  .t > b,
  .t > small,
  .alb {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
  }
  b {
    font-weight: 600;
  }
  small {
    color: var(--nib-muted);
    font-size: 13px;
  }
  a {
    color: inherit;
    text-decoration: none;
  }
  a:hover {
    color: var(--nib-ink);
    text-decoration: underline;
  }
  .q {
    display: grid;
    place-items: center;
    flex: none;
    width: 30px;
    height: 30px;
    padding: 0;
    border-radius: 50%;
    color: var(--nib-muted);
    opacity: 0;
  }
  li:hover .q,
  .q:focus-visible {
    opacity: 1;
  }
  .q:hover {
    color: var(--nib-ink);
  }
  .len {
    flex: 0 0 40px;
    text-align: right;
    color: var(--nib-muted);
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }
  .add,
  .more {
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    box-shadow: inset 0 0 0 1px var(--nib-line);
    font-size: 13px;
    font-weight: 700;
  }
  .add {
    flex: none;
    height: 32px;
    padding: 0 16px;
  }
  .more {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    height: 36px;
    margin: 14px 0 12px;
    padding: 0 18px 0 14px;
  }
  :is(.add, .more):hover:enabled {
    background: var(--nib-glass2);
    box-shadow: inset 0 0 0 1px var(--nib-ink);
  }
  :is(.add, .more):disabled {
    cursor: default;
    opacity: 0.55;
  }
  .busy :global(svg) {
    animation: round 0.9s linear infinite;
  }
  @keyframes round {
    to {
      rotate: 1turn;
    }
  }
  .wait .t {
    gap: 8px;
  }
  .wait .t i {
    height: 9px;
    border-radius: 5px;
    background: var(--nib-glass);
  }
  @container (max-width: 620px) {
    .alb {
      display: none;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    li:not(.wait),
    .busy :global(svg) {
      animation: none;
    }
  }
</style>
