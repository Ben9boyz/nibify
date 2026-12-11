<!--
  Ported from nibify-old (src/renderer/src/parts/TuneRoom.svelte): the draft's settings drawer, here over the sidebar.
  It holds where the player is (the Nibify sidebar or Spotify's bottom bar), what the room follows, the playing record's colour or the clock (#6), and nibify's own Light /
  Dark: the room held light or dark, or left to the cover. Both are kept on this computer (lib/room.svelte.ts).
  How you listen, the room light and the look of the records come with later tickets.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import { roomSettings, setRoomFollows, setRoomScheme, type RoomFollows, type RoomScheme } from '../lib/room.svelte';
  import { PER_ROW, setAlbumOpens, setLabels, setPerRow, setPlayer, settings, type AlbumOpens, type Labels, type PlayerPlace } from '../lib/settings.svelte';
  import Icon from './Icon.svelte';

  let { onclose }: { onclose: () => void } = $props();

  let box = $state<HTMLElement>();

  const GROUNDS: [RoomFollows, string][] = [
    ['record', 'Follows the record'],
    ['clock', 'Follows the clock'],
  ];
  const SCHEMES: [RoomScheme, string][] = [
    ['auto', 'As the cover is'],
    ['light', 'Always light'],
    ['dark', 'Always dark'],
  ];

  const LABELS: [Labels, string][] = [
    ['under', 'Under the cover'],
    ['hover', 'On hover'],
  ];
  const OPENS: [AlbumOpens, string][] = [
    ['drop', 'Drop-down'],
    ['pull', 'Pulled out'],
  ];
  const PLACES: [PlayerPlace, string][] = [
    ['sidebar', 'Nibify sidebar'],
    ['bar', "Spotify's bottom bar"],
  ];

  $effect(() => {
    void tick().then(() => box?.querySelector<HTMLElement>('[data-x]')?.focus());
  });

  function onkeydown(e: KeyboardEvent): void {
    if (e.key === 'Escape' && !e.defaultPrevented) {
      e.preventDefault();
      onclose();
    }
  }
</script>

<svelte:window {onkeydown} />

<aside class="drawer" id="tune-room" aria-label="Tune the room" bind:this={box}>
  <div class="dr-h">
    <h3>Tune the room</h3>
    <button class="ib" type="button" data-x onclick={onclose} aria-label="Close"><Icon name="x" size={19} /></button>
  </div>
  <section>
    <p class="ol" id="tune-room-ground">Room</p>
    <div class="chips" role="group" aria-labelledby="tune-room-ground">
      {#each GROUNDS as [v, label] (v)}
        <button type="button" aria-pressed={roomSettings.room === v} onclick={() => setRoomFollows(v)}>{label}</button>
      {/each}
    </div>
  </section>
  <section>
    <p class="ol" id="tune-room-scheme">Light or dark</p>
    <div class="chips" role="group" aria-labelledby="tune-room-scheme">
      {#each SCHEMES as [v, label] (v)}
        <button type="button" aria-pressed={roomSettings.scheme === v} onclick={() => setRoomScheme(v)}>{label}</button>
      {/each}
    </div>
    <p class="hint">Held light or dark, the room still takes the record's colours.</p>
  </section>
  <section>
    <p class="ol" id="tune-covers">2D covers</p>
    <div class="row">
      <button class="chip" type="button" aria-pressed={settings.perRow === 0} onclick={() => setPerRow(0)}>Auto</button>
      <input
        type="range"
        aria-label="Covers per row"
        min={PER_ROW.min}
        max={PER_ROW.max}
        step="1"
        value={settings.perRow || 6}
        class:off={settings.perRow === 0}
        oninput={(e) => setPerRow(Number((e.currentTarget as HTMLInputElement).value))}
      />
      <span class="val">{settings.perRow ? `${settings.perRow} to a row` : 'As many as fit'}</span>
    </div>
    <p class="sub" id="tune-labels">Names</p>
    <div class="chips" role="group" aria-labelledby="tune-labels">
      {#each LABELS as [v, label] (v)}
        <button type="button" aria-pressed={settings.labels === v} onclick={() => setLabels(v)}>{label}</button>
      {/each}
    </div>
  </section>
  <section>
    <p class="ol" id="tune-opens">Album opens</p>
    <div class="chips" role="group" aria-labelledby="tune-opens">
      {#each OPENS as [v, label] (v)}
        <button type="button" aria-pressed={settings.albumOpens === v} onclick={() => setAlbumOpens(v)}>{label}</button>
      {/each}
    </div>
    <p class="hint">Pulled out: the record comes out of its place, turns over and fills the view, and goes back when you close it.</p>
  </section>
  <section>
    <p class="ol" id="tune-player">Player</p>
    <div class="chips" role="group" aria-labelledby="tune-player">
      {#each PLACES as [v, label] (v)}
        <button type="button" aria-pressed={settings.player === v} onclick={() => setPlayer(v)}>{label}</button>
      {/each}
    </div>
    <p class="hint">The bottom bar is Spotify's own, with the record turning in it, and Spotify's right panel beside.</p>
  </section>
</aside>

<style>
  /* the draft's settings drawer: .drawer, .dr-h, .ol and .chips, as they are, sliding over the sidebar */
  .drawer {
    position: absolute;
    inset: 0;
    z-index: 20;
    background: var(--nib-panel);
    padding: 18px 20px 28px;
    overflow: auto;
    display: flex;
    flex-direction: column;
    gap: 20px;
    animation: slidein 0.25s ease-out;
  }
  @keyframes slidein {
    from {
      transform: translateX(24px);
      opacity: 0;
    }
  }
  .dr-h {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .dr-h h3 {
    font: 500 28px/1.05 'Fraunces', serif;
    margin: 0;
  }
  .ol {
    font: 600 15px 'Manrope', sans-serif;
    margin: 0 0 8px;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .chips button {
    border: 1px solid var(--nib-line);
    background: var(--nib-glass);
    color: var(--nib-ink);
    padding: 9px 14px;
    border-radius: 999px;
    font: 600 14px 'Manrope', sans-serif;
  }
  .chips button[aria-pressed='true'] {
    border-color: var(--nib-brass);
    background: color-mix(in srgb, var(--nib-brass) 18%, transparent);
  }
  .row {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .chip {
    border: 1px solid var(--nib-line);
    background: var(--nib-glass);
    color: var(--nib-ink);
    padding: 7px 12px;
    border-radius: 999px;
    font: 600 13px 'Manrope', sans-serif;
    cursor: pointer;
  }
  .chip[aria-pressed='true'] {
    border-color: var(--nib-brass);
    background: color-mix(in srgb, var(--nib-brass) 18%, transparent);
  }
  .row input {
    flex: 1;
    min-width: 0;
    accent-color: var(--nib-brass);
  }
  .row input.off {
    opacity: 0.45;
  }
  .val {
    min-width: 92px;
    color: var(--nib-muted);
    font-size: 13px;
    text-align: right;
  }
  .sub {
    margin: 12px 0 6px;
    color: var(--nib-muted);
    font: 600 13px 'Manrope', sans-serif;
  }
  .hint {
    margin: 8px 0 0;
    font-size: 13px;
    color: var(--nib-muted);
  }
  .ib {
    width: 34px;
    height: 34px;
    border-radius: 50%;
    border: 0;
    padding: 0;
    background: var(--nib-glass);
    color: var(--nib-ink);
    display: grid;
    place-items: center;
  }
  .ib:hover {
    background: var(--nib-glass2);
  }
  @media (prefers-reduced-motion: reduce) {
    .drawer {
      animation: none;
    }
  }
</style>
