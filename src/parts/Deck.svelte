<!--
  nibify-old's deck: the sleeve leaning on the turntable, the record on the platter and the arm crossing it as its
  side plays, the whole rig tilting as `tilt` says. Pressing the sleeve brings it in front of the turntable, and the
  record lifts off the platter into it (Settings → Record keeps the choice). The full-screen player's deck, and the
  one at the top of Spotify's Now Playing panel in modified Spotify.
-->
<script lang="ts">
  import type { Tilt } from '../lib/palette';
  import { setSleeveFront, settings } from '../lib/settings.svelte';
  import type { Track } from '../spotify/adapter';
  import Sleeve from './Sleeve.svelte';
  import Turntable from './Turntable.svelte';

  let {
    track,
    paused,
    needle = null,
    record = '',
    tilt = { x: 0, y: 0, sheen: -30, live: false },
    el = $bindable(),
  }: {
    track: Track | null;
    paused: boolean;
    needle?: number | null;
    /** one per album and disc: another one drops onto the platter */
    record?: string;
    tilt?: Tilt;
    el?: HTMLElement;
  } = $props();

  const artist = $derived(track?.artists[0] ?? null);
  const label = $derived(`${artist?.name ?? ''} ★ ${track?.album.name ?? ''} ★`);
</script>

<div class="deck" bind:this={el} style:--sh="{tilt.sheen}deg">
  <div class="rig" class:live={tilt.live} style:transform={tilt.x || tilt.y ? `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` : 'none'}>
    {#if track}
      <button class="slv" class:front={settings.sleeveFront} type="button" onclick={() => setSleeveFront(!settings.sleeveFront)} aria-pressed={settings.sleeveFront} aria-label={settings.sleeveFront ? 'Put the sleeve back beside the turntable' : 'Bring the sleeve in front of the turntable'}>
        <Sleeve image={track.coverUrl} title={track.album.name} record spinning={!paused} {label} press={settings.press} labelStyle={settings.labelStyle} />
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
          deck={settings.deck}
          empty={false}
          {needle}
          {record}
          description={paused ? `${track.album.name} by ${artist?.name ?? ''} on the turntable` : `${track.album.name} by ${artist?.name ?? ''}, turning on the turntable`}
        />
      </div>
    {:else}
      <div class="slv"><Sleeve image={null} title="" /></div>
      <div class="tt"><Turntable blank arm={settings.arm} deck={settings.deck} label="nibify ★ pick a record ★" description="An empty turntable" /></div>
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
    /* beside the turntable, its record is in it; in front, it peeks out as on Spotify's album and playlist pages */
    --out: 0;
    transition: transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .slv:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 4px;
  }
  /* pressed: the sleeve comes in front of the turntable, over its record, record stays in */
  .slv.front {
    z-index: 4;
    transform: translate3d(8%, -2%, 60px) scale(1.04);
    --out: 0;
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
