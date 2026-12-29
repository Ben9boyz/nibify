<!--
  The Nibify player (#13, #19, the owner's ask): the full-screen player's turntable at the top of Spotify's Now
  Playing panel (or, with Settings → Player → Turntable off, just the album and its record), in the room's colour, where Spotify's cover or Canvas video was. Spotify's Canvas stays mounted
  underneath (the 3D TV corner reads it); while it plays and Settings → Player says so, it shows instead of this
  (playerMode.svelte.ts, nibify.css). The deck leans after the mouse as in full screen, a little less.
-->
<script lang="ts">
  import { openFullScreen } from '../lib/fullscreen';
  import { onRecord } from '../lib/onRecord.svelte';
  import { tiltFor, type Tilt } from '../lib/palette';
  import type { Player } from '../lib/player.svelte';
  import { settings } from '../lib/settings.svelte';
  import type { SpotifyAdapter } from '../spotify/adapter';
  import Deck from './Deck.svelte';
  import { watchTurntable } from '../lib/turntableSeen.svelte';
  import Sleeve from './Sleeve.svelte';

  let { spotify, player }: { spotify: SpotifyAdapter; player: Player } = $props();

  // svelte-ignore state_referenced_locally (fixed for the deck's life)
  const record = onRecord(spotify, () => player.now);

  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let whole = $state<HTMLElement>();
  $effect(() => (whole ? watchTurntable(whole) : undefined));
  let deck = $state<HTMLElement>();
  let pointer = $state<{ x: number; y: number } | null>(null);
  let box = { left: 0, top: 0, width: 0, height: 0 };
  const measure = () => deck && (box = deck.getBoundingClientRect());
  const tilt: Tilt = $derived(calm || settings.tiltMode === 'static' ? { x: 0, y: 0, sheen: -30, live: false } : tiltFor(pointer, box, 6));
</script>

<!-- a click on the turntable or the album opens full screen (the sleeve beside the turntable keeps its own press;
     the album is a button for the keys) -->
<!-- svelte-ignore a11y_click_events_have_key_events -->
<div class="nib-np-deck" role="presentation" bind:this={whole} title="Full screen, with the words" onclick={(e) => !(e.target as Element).closest('.slv') && openFullScreen()} onpointerenter={measure} onpointermove={(e) => {
    measure();
    pointer = { x: e.clientX, y: e.clientY };
  }} onpointerleave={() => (pointer = null)}>
  {#if settings.panelTurntable}
    <Deck bind:el={deck} track={player.now.track} paused={player.now.paused} needle={record.needle} record={record.onDeck} size={settings.singles45 && record.single ? '45' : 'lp'} gaps={record.gaps} {tilt} />
  {:else}
    {@const track = player.now.track}
    <!-- (Settings → Player → Turntable off: the album and its record, as the bottom bar has them) -->
    <button type="button" class="album" aria-label={track ? `${track.album.name}, its record ${player.now.paused ? 'resting' : 'turning'} beside it: full screen` : 'Full screen'}>
      <Sleeve image={track?.coverUrl} title={track?.album.name ?? ''} record out={0.45} spinning={!!track && !player.now.paused} press={settings.press} labelStyle={settings.labelStyle} label="{track?.artists[0]?.name ?? ''} ★ {track?.album.name ?? ''} ★" />
    </button>
  {/if}
</div>

<style>
  .nib-np-deck {
    padding: 22px 26px 18px 10px;
    color: var(--nib-ink);
  }
  /* the sleeve and its record out to the right, centred together in the panel */
  .nib-np-deck {
    cursor: pointer;
  }
  .album {
    display: block;
    width: 62%;
    margin-left: 6%;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    cursor: pointer;
  }
  .album:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 4px;
  }
</style>
