<!--
  nibify-old's deck: the sleeve leaning on the turntable, the record on the platter and the arm crossing it as its
  side plays, the whole rig tilting as `tilt` says. The sleeve lies over the record, or beside it, as Settings →
  Record says; pressing it moves it to the other, for that record: the next one starts as set. The record stays on the
  platter, so the sleeve is drawn empty. The full-screen player's deck, and the
  one at the top of Spotify's Now Playing panel in modified Spotify.
-->
<script lang="ts" module>
  /** the album whose sleeve was moved by hand (in the panel and full screen alike) */
  const moved = $state({ album: '', over: true });
</script>

<script lang="ts">
  import type { DiscSize } from '../lib/discs';
  import type { Tilt } from '../lib/palette';
  import { heldRecord } from '../lib/heldRecord.svelte';
  import { settings } from '../lib/settings.svelte';
  import type { Track } from '../spotify/adapter';
  import Sleeve from './Sleeve.svelte';
  import Turntable from './Turntable.svelte';

  let {
    track: playing,
    paused,
    needle = null,
    record: nextRecord = '',
    size: nextSize = 'lp',
    gaps: nextGaps = '',
    tilt = { x: 0, y: 0, sheen: -30, live: false },
    el = $bindable(),
  }: {
    track: Track | null;
    paused: boolean;
    needle?: number | null;
    /** one per album and disc: another one drops onto the platter */
    record?: string;
    /** a single as a 45, in its own small sleeve */
    size?: DiscSize;
    /** where the record's songs change (onRecord's `gaps`) */
    gaps?: string;
    tilt?: Tilt;
    el?: HTMLElement;
  } = $props();

  // (another record comes on once its cover is there: sleeve, record and room at one moment)
  const held = heldRecord(() => ({ track: playing, record: nextRecord, size: nextSize, gaps: nextGaps }));
  const track = $derived(held.on.track);
  const record = $derived(held.on.record);
  const size = $derived(held.on.size);
  const gaps = $derived(held.on.gaps);

  const artist = $derived(track?.artists[0] ?? null);
  const album = $derived(track?.album.uri || track?.album.name || '');
  /** by hand, since Settings last said where it goes */
  const byHand = $derived(!!album && moved.album === album && moved.over === settings.sleeveOver);
  const front = $derived(settings.sleeveOver !== byHand);
  function move(): void {
    moved.album = byHand ? '' : album;
    moved.over = settings.sleeveOver;
  }
  $effect(() => {
    // (another record on: this one starts as set too, when it's played again)
    if (album && moved.album && moved.album !== album) moved.album = '';
  });
  const label = $derived(`${artist?.name ?? ''} ★ ${track?.album.name ?? ''} ★`);
</script>

<div class="deck" bind:this={el} style:--sh="{tilt.sheen}deg">
  <div class="rig" class:live={tilt.live} style:transform={tilt.x || tilt.y ? `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` : 'none'}>
    {#if track}
      <button class="slv" data-size={size} class:front type="button" onclick={move} aria-pressed={front} aria-label={front ? 'Put the sleeve back beside the turntable' : 'Bring the sleeve in front of the turntable'}>
        <Sleeve image={track.coverUrl} title={track.album.name} {size} />
      </button>
      <div class="tt">
        <Turntable
          image={track.coverUrl}
          title={track.album.name}
          {label}
          playing={!paused}
          press={settings.press}
          labelStyle={settings.labelStyle}
          arm={settings.arm}
          armShape={settings.armShape}
          deck={settings.deck}
          empty={false}
          {needle}
          {record}
          {size}
          {gaps}
          home={front ? 'sleeve' : 'hand'}
          description={paused ? `${track.album.name} by ${artist?.name ?? ''} on the turntable` : `${track.album.name} by ${artist?.name ?? ''}, turning on the turntable`}
        />
      </div>
    {:else}
      <div class="slv"><Sleeve image={null} title="" /></div>
      <div class="tt"><Turntable blank arm={settings.arm} armShape={settings.armShape} deck={settings.deck} label="pick a record ★ pick a record ★" description="An empty turntable" /></div>
    {/if}
  </div>
</div>

<style>
  .deck {
    position: relative;
    width: 100%;
    aspect-ratio: 1.42;
    perspective: 1400px;
    --sh: -30deg;
  }
  .rig {
    position: absolute;
    inset: 0;
    transform-style: preserve-3d;
    transition: transform 0.7s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .rig.live {
    transition: transform 0.15s ease-out;
  }
  .slv {
    position: absolute;
    left: 0;
    top: 6%;
    width: 62%;
    z-index: 2;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition: transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .slv:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 4px;
  }
  /* fixed colour: the shadow its edge throws on the record beside it */
  .slv :global(.jacket) {
    box-shadow:
      2px 1px 3px rgba(0, 0, 0, 0.4),
      7px 3px 14px -4px rgba(0, 0, 0, 0.6),
      0 14px 28px -12px rgba(0, 0, 0, 0.7);
    transition: box-shadow 0.6s;
  }
  /* a 45's: 7 inches to the LP's 12, nearer the platter and level with its middle */
  .slv[data-size='45'] {
    left: 7%;
    top: 26%;
    width: 38%;
  }
  .slv[data-size='45'] :global(.sleeve) {
    --lp: calc(100% * 12 / 7);
  }
  /* pressed: the sleeve comes in front of the turntable, over its record */
  .slv.front {
    z-index: 4;
    transform: translate3d(8%, -2%, 60px) scale(1.04);
  }
  /* (lifted off the record: its shadow falls further out, and softer) */
  .slv.front :global(.jacket) {
    box-shadow:
      3px 2px 5px rgba(0, 0, 0, 0.32),
      16px 10px 30px -6px rgba(0, 0, 0, 0.55),
      0 26px 44px -16px rgba(0, 0, 0, 0.6);
  }
  @media (prefers-reduced-motion: reduce) {
    .slv {
      transition: none;
    }
  }
  .tt {
    position: absolute;
    left: 31%;
    top: -2%;
    width: 72%;
    height: 104%;
    z-index: 3;
    overflow: visible;
    transform-style: preserve-3d;
    display: flex;
    align-items: center;
  }
</style>
