<!--
  The turntable as it's set, at the top of Settings → Turntable, so each choice is seen as it's made (the owner's ask). The very
  deck of full screen and the Now Playing panel (Deck.svelte), with the record playing now (a blank one when there's none);
  it stays in sight as the choices scroll under it. It always turns: glow and pressing are to be judged moving.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { onRecord } from '../lib/onRecord.svelte';
  import { tiltFor, type Tilt } from '../lib/palette';
  import { settings } from '../lib/settings.svelte';
  import type { SpotifyAdapter, Track } from '../spotify/adapter';
  import Deck from './Deck.svelte';
  import { PRESSINGS } from './RecordLook.svelte';
  import ThisRecord from './ThisRecord.svelte';

  let { spotify }: { spotify: SpotifyAdapter } = $props();

  /** what lies on it when nothing plays */
  const BLANK: Track = { uri: '', name: '', artists: [{ uri: '', name: 'nibify' }], album: { uri: 'nibify:blank', name: 'Nothing playing' }, durationMs: 0, coverUrl: null };
  /** how long a single is shown, just after "Singles: As a 45" is picked, on an LP */
  const SINGLE_MS = 4000;
  /** where the arm stands when it isn't known where the song is */
  const ARM = 0.3;

  let now = $state.raw(untrack(() => spotify.nowPlaying()));
  $effect(() => spotify.onSongChange((n) => (now = n)));
  // svelte-ignore state_referenced_locally (one Spotify)
  const record = onRecord(spotify, () => now);
  const track = $derived(now.track ?? BLANK);

  let single = $state(false);
  let was = untrack(() => settings.singles45);
  $effect(() => {
    const on = settings.singles45;
    if (on === was) return;
    was = on;
    single = on;
    if (!on) return;
    const t = setTimeout(() => (single = false), SINGLE_MS);
    return () => clearTimeout(t);
  });
  const small = $derived(settings.singles45 && (single || record.single));

  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let deck = $state<HTMLElement>();
  let pointer = $state<{ x: number; y: number } | null>(null);
  let box = $state.raw({ left: 0, top: 0, width: 0, height: 0 });
  const tilt: Tilt = $derived(calm || settings.tiltMode === 'static' ? { x: 0, y: 0, sheen: -30, live: false } : tiltFor(pointer, box, 6));
  function follow(e: PointerEvent): void {
    if (deck) box = deck.getBoundingClientRect();
    pointer = { x: e.clientX, y: e.clientY };
  }
</script>

<div class="preview" role="group" aria-label="Preview" onpointermove={follow} onpointerleave={() => (pointer = null)}>
  <div class="deckbox" class:plinth={settings.deck !== 'none'}>
    <Deck bind:el={deck} {track} paused={false} needle={record.needle ?? ARM} record="{record.onDeck || 'blank'}{small ? ' 45' : ''}" size={small ? '45' : 'lp'} gaps={record.gaps} {tilt} />
  </div>
  <div class="about">
    <span class="album">{track.album.name}</span>
    {#if track.coverUrl && settings.press === 'random'}
      <ThisRecord cover={track.coverUrl} options={PRESSINGS} />
    {:else}
      <span class="said">{small && !record.single ? 'A single looks like this' : now.track ? track.artists[0]?.name : 'Play something to see it in its colours'}</span>
    {/if}
  </div>
</div>

<style>
  .preview {
    position: sticky;
    top: 0;
    z-index: 3;
    display: grid;
    grid-template-columns: minmax(0, 330px) minmax(0, 1fr);
    align-items: center;
    gap: 34px;
    padding: 14px 24px;
    /* (a card of what the theme's panels are made of, and not see-through: the choices go away under it) */
    border: 1px solid transparent;
    border-radius: var(--sk-row-r, 14px);
    background: var(--nib-panel);
  }
  /* (on its own: a theme's panel may be a plain colour, which can't lie over another in one background) */
  .preview::before {
    content: '';
    position: absolute;
    z-index: -1;
    inset: -1px;
    border-radius: inherit;
    background: var(--sk-panel, var(--nib-texture, none));
    box-shadow: inset 0 0 0 1px var(--nib-line);
    pointer-events: none;
  }
  .deckbox {
    padding: 6px 0;
  }
  .about {
    display: grid;
    gap: 8px;
    min-width: 0;
  }
  .album {
    overflow: hidden;
    font: var(--sk-weight, 500) 22px/1.25 var(--nib-display, 'Fraunces'), serif;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
    white-space: nowrap;
  }
  .said {
    color: var(--set-said, var(--nib-muted));
    font-size: 0.89em;
  }
  @container setting (max-width: 560px) {
    .preview {
      grid-template-columns: minmax(0, 220px) minmax(0, 1fr);
      gap: 20px;
      padding: 8px 14px;
    }
    .album {
      font-size: 18px;
    }
  }
  /* a low window: smaller, or it was all there was to see */
  @media (max-height: 800px) {
    .preview {
      grid-template-columns: minmax(0, 210px) minmax(0, 1fr);
    }
  }
</style>
