<!--
  Modified Spotify (#13, #19, the owner's ask): the full-screen player's turntable at the top of Spotify's Now
  Playing panel, in the room's colour, where Spotify's cover or Canvas video was. Spotify's Canvas stays mounted
  underneath (the 3D TV corner reads it); while it plays and Settings → Player says so, it shows instead of this
  (playerMode.svelte.ts, nibify.css). The deck leans after the mouse as in full screen, a little less.
-->
<script lang="ts">
  import { onRecord } from '../lib/onRecord.svelte';
  import { tiltFor, type Tilt } from '../lib/palette';
  import type { Player } from '../lib/player.svelte';
  import { settings } from '../lib/settings.svelte';
  import type { SpotifyAdapter } from '../spotify/adapter';
  import Deck from './Deck.svelte';

  let { spotify, player }: { spotify: SpotifyAdapter; player: Player } = $props();

  // svelte-ignore state_referenced_locally (fixed for the deck's life)
  const record = onRecord(spotify, () => player.now);

  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let deck = $state<HTMLElement>();
  let pointer = $state<{ x: number; y: number } | null>(null);
  let box = { left: 0, top: 0, width: 0, height: 0 };
  const measure = () => deck && (box = deck.getBoundingClientRect());
  const tilt: Tilt = $derived(calm || settings.tiltMode === 'static' ? { x: 0, y: 0, sheen: -30, live: false } : tiltFor(pointer, box, 6));
</script>

<div class="nib-np-deck" role="presentation" onpointerenter={measure} onpointermove={(e) => {
    measure();
    pointer = { x: e.clientX, y: e.clientY };
  }} onpointerleave={() => (pointer = null)}>
  <Deck bind:el={deck} track={player.now.track} paused={player.now.paused} needle={record.needle} record={record.onDeck} {tilt} />
</div>

<style>
  .nib-np-deck {
    padding: 22px 26px 18px 10px;
    color: var(--nib-ink);
  }
</style>
