<!--
  nibify-old's deck: the sleeve leaning on the turntable, the record on the platter and the arm crossing it as its
  side plays, the whole rig tilting as `tilt` says. The sleeve lies over the record, or beside it, as Settings →
  Turntable says, and nowhere else; with `ontake` it can be pressed. The record stays on the
  platter, so the sleeve is drawn empty. The full-screen player's deck, and the
  one at the top of Spotify's Now Playing panel in modified Spotify.
-->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { cubicOut } from 'svelte/easing';
  import type { TransitionConfig } from 'svelte/transition';
  import type { DiscSize } from '../lib/discs';
  import type { Tilt } from '../lib/palette';
  import { deckNow } from '../lib/bases';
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
    over,
    ontake,
    ready = true,
    brought = false,
    leaving = false,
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
    /** laid on the sleeve's front (full screen: the song's Canvas) */
    over?: Snippet;
    /** the sleeve pressed (full screen: it's taken up to look at) */
    ontake?: () => void;
    /** the next record can come on (its size is known, and nobody is carrying it over): till then the one before stays */
    ready?: boolean;
    /** its sleeve is laid down by hand (parts/HeldSleeve): it lies there already as the record comes on */
    brought?: boolean;
    /** another record has set out for the deck: this one goes, and the deck is empty by the time that one is laid down */
    leaving?: boolean;
  } = $props();

  // (another record comes on once its cover is there: sleeve, record and room at one moment)
  const held = heldRecord(() => ({ track: playing, record: nextRecord, size: nextSize, gaps: nextGaps }), undefined, () => ready);
  const track = $derived(held.on.track);
  const record = $derived(held.on.record);
  const size = $derived(held.on.size);
  const gaps = $derived(held.on.gaps);

  /** the deck is cleared for the one on its way, until that one is what it holds (or, should nothing come, it lies there again) */
  let gone = $state(false);
  let left = '';
  const NOTHING_MS = 2700;

  // ── an LP's sleeve gives way to a 45's, or the other way round: the old one waits for its record, then goes; the new one is
  // there as its own comes out. (The one sleeve took its new size at once, and a large record slid in behind a small cover.)
  let changes = false;
  let cleared = false;
  /** a record laid on the cleared deck has a sleeve of its own: the one there faded from the old cover, which had flown off, to the new */
  let laid = $state(0);
  // svelte-ignore state_referenced_locally
  let was = record;
  $effect.pre(() => {
    changes = record !== was;
    // (it went while the other was on its way: nothing to wait for)
    if (changes) cleared = untrack(() => gone);
    if (changes && cleared) laid = untrack(() => laid) + 1;
    was = record;
  });
  // (after the look above: that one still has to see it was cleared)
  $effect.pre(() => {
    if (leaving) return untrack(() => void ((gone = true), (left = playing?.uri ?? '')));
    if (!untrack(() => gone)) return;
    if (playing?.uri !== left && nextRecord === record) return void (gone = false);
    const none = setTimeout(() => (gone = false), NOTHING_MS);
    return () => clearTimeout(none);
  });
  const still = (node: Element) => !changes || !!node.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const place = () => (settings.sleeveOver ? 'translate3d(8%, -2%, 60px) scale(1.04)' : '');
  const lay = (node: Element): TransitionConfig => (still(node) || brought ? { duration: 0 } : { delay: 460, duration: 360, easing: cubicOut, css: (t, u) => `opacity: ${t}; transform: ${place()} translateX(${u * -14}%)` });
  // (behind the new one, and still over the record going into it)
  const clear = (node: Element): TransitionConfig => (still(node) || cleared ? { duration: 0 } : { delay: 690, duration: 280, easing: cubicOut, css: (t, u) => `opacity: ${t}; transform: ${place()} translateZ(-20px) translateX(${u * -14}%)` });

  const artist = $derived(track?.artists[0] ?? null);
  const front = $derived(settings.sleeveOver);
  const label = $derived(`${artist?.name ?? ''} ★ ${track?.album.name ?? ''} ★`);
</script>

<div class="deck" bind:this={el} style:--sh="{tilt.sheen}deg">
  <div class="rig" class:live={tilt.live} style:transform={tilt.x || tilt.y ? `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` : 'none'}>
    <!-- (where the next one will lie, whatever its size, and on an empty deck too: one carried over is laid there) -->
    {#if ontake}{#each ['lp', '45'] as s (s)}<i class="slv spot" data-size={s} class:front aria-hidden="true"></i>{/each}{/if}
    {#if track}
      {#key size}<div class="slv" data-size={size} class:front class:brought class:gone in:lay out:clear>
        {#key laid}<Sleeve image={track.coverUrl} title={track.album.name} {size} />{/key}
        {@render over?.()}
        {#if ontake}<button class="take" type="button" onclick={ontake} aria-label="Look at the record" title="Look at the record"></button>{/if}
      </div>{/key}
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
          deck={deckNow()}
          empty={gone}
          {needle}
          {record}
          {size}
          {gaps}
          home={front ? 'sleeve' : 'hand'}
          description={paused ? `${track.album.name} by ${artist?.name ?? ''} on the turntable` : `${track.album.name} by ${artist?.name ?? ''}, turning on the turntable`}
        />
      </div>
    {:else}
      <div class="slv" data-size="lp" class:gone><Sleeve image={null} title="" /></div>
      <div class="tt"><Turntable blank empty={gone} arm={settings.arm} armShape={settings.armShape} deck={deckNow()} label="pick a record ★ pick a record ★" description="An empty turntable" /></div>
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
    transition: transform 0.6s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .spot {
    visibility: hidden;
    pointer-events: none;
    aspect-ratio: 1;
  }
  .take {
    position: absolute;
    inset: 0;
    z-index: 2;
    padding: 0;
    border: 0;
    border-radius: 3px;
    background: transparent;
    /* (all that says it can be pressed: a light on it was too much) */
    cursor: pointer;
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
  /* Settings → Turntable → Sleeve, Over the record: it comes in front of the turntable, over its record */
  .slv.front {
    z-index: 4;
    transform: translate3d(8%, -2%, 60px) scale(1.04);
  }
  .slv.brought {
    transition: none;
  }
  /* (another is on its way: once its record is back in it, it's taken off to the left. Back in one go: the next one is laid down by hand) */
  .slv.gone {
    opacity: 0;
    transform: translateX(-16%);
    pointer-events: none;
    transition:
      opacity 0.26s ease-in 0.36s,
      transform 0.3s cubic-bezier(0.5, 0, 0.8, 0.5) 0.32s;
  }
  .slv.gone.front {
    transform: translate3d(-8%, -2%, 60px) scale(1.04);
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
