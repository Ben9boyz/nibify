<script lang="ts">
  // Ported from nibify-old (src/renderer/src/parts/Turntable.svelte) for the full-screen player (#10).
  // The turntable, ported from the draft's vinyl(): the record (parts/Vinyl, the one drawn everywhere) on the platter,
  // lifted off it in 3D, and a brass tonearm above it all. The arm rests off the record when nothing plays, drops onto
  // the outer groove and crosses to the centre as the record (one disc of the album) plays. When the next disc starts
  // (a new `record`), the old record lifts off and the new one drops onto the platter; with reduced motion it is
  // simply there.
  // The pressing, the label, the arm and the body (`deck`: none, or a plinth of wood, black or white) are chosen in
  // Settings → Record and in full screen (parts/RecordLook).
  import type { ComponentProps } from 'svelte'
  import type { TransitionConfig } from 'svelte/transition'
  import Vinyl from './Vinyl.svelte'
  import { armAngle, SINGLE_SCALE, type DiscSize } from '../lib/discs'
  import type { Palette } from '../lib/palette'

  let {
    image = null,
    title = '',
    label,
    palette,
    playing = false,
    needle = null,
    record = '',
    blank = false,
    empty = false,
    size = 'lp',
    press,
    labelStyle,
    arm = 'brass',
    deck = 'none',
    description,
  }: {
    image?: string | null
    title?: string
    /** printed round the label, e.g. "Joni Mitchell ★ Blue ★" */
    label: string
    /** the pressing's colours; read from the cover when not given */
    palette?: Palette
    playing?: boolean
    /** how far the needle has crossed the record, 0 (the edge) to 1 (the centre), or null when not known */
    needle?: number | null
    /** which record is on (one per album and disc): a new one drops in */
    record?: string
    /** no record on: a black one, no cover */
    blank?: boolean
    /** the record is off the platter (back in its sleeve): an empty platter, the arm at rest */
    empty?: boolean
    /** a single is a 45 on the platter */
    size?: DiscSize
    /** the pressing and the label (the record's own defaults when not given) */
    press?: ComponentProps<typeof Vinyl>['press']
    labelStyle?: ComponentProps<typeof Vinyl>['labelStyle']
    arm?: 'brass' | 'silver' | 'black'
    /** the body under the platter: none (the record and arm alone), or a plinth */
    deck?: 'none' | 'wood' | 'black' | 'white'
    description: string
  } = $props()

  // the arm's swing: resting at 0°, down on the record's outer groove, working in to its inner one (lib/discs)
  // (in steps of a tenth of a degree, one every ten seconds or so: moved a hair on every tick, it never stopped moving,
  // and the whole turntable was drawn again on every frame)
  const angle = $derived(blank || empty ? 0 : Math.round(armAngle(needle, playing, size) * 10) / 10)
  const id = $props.id()

  // a record changed for the next one: the old one lifts off the platter, the new one drops onto it
  const calm = (node: Element): boolean => !!node.ownerDocument.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches
  const drop = (node: Element): TransitionConfig => ({
    duration: calm(node) ? 0 : 700,
    easing: (t) => 1 - (1 - t) ** 3,
    css: (t) => `opacity: ${Math.min(1, t * 2)}; transform: translateY(${(1 - t) * -18}%) scale(${1 + (1 - t) * 0.12})`,
  })
  const lift = (node: Element): TransitionConfig => ({
    duration: calm(node) ? 0 : 450,
    css: (t) => `opacity: ${t}; transform: translateY(${(1 - t) * -10}%) scale(${1 + (1 - t) * 0.08})`,
  })
</script>

<div class="vy" data-arm={arm} role="img" aria-label={description}>
  {#if deck !== 'none'}
    <div class="body" data-deck={deck} aria-hidden="true"><span class="mat"></span></div>
  {/if}
  {#if !empty}
    {#key record}
      <div class="plat" style:--scale={size === '45' ? SINGLE_SCALE : 1} in:drop out:lift>
        <Vinyl {image} {title} {label} {palette} spinning={playing && !blank} {blank} {size} {press} {labelStyle} />
      </div>
    {/key}
  {/if}
  <svg class="tarm" viewBox="0 0 240 220" aria-hidden="true">
    <defs>
      <linearGradient id="{id}b" x1="0" x2="1">
        <stop offset="0" style="stop-color:var(--a0)" />
        <stop offset=".5" style="stop-color:var(--a1)" />
        <stop offset="1" style="stop-color:var(--a2)" />
      </linearGradient>
      <radialGradient id="{id}r" cx=".4" cy=".35" r=".7">
        <stop offset="0" stop-color="#4c443e" />
        <stop offset="1" stop-color="#151210" />
      </radialGradient>
    </defs>
    <circle cx="216" cy="30" r="21" fill="rgba(0,0,0,.35)" />
    <circle cx="215" cy="25" r="20" fill="url(#{id}r)" />
    <circle cx="215" cy="25" r="20" fill="none" stroke="rgba(255,255,255,.1)" />
    <circle cx="215" cy="25" r="12" fill="none" stroke="rgba(255,255,255,.06)" />
    <g class="arm" style:transform="rotate({angle}deg)" data-angle={angle}>
      <rect x="208" y="3" width="14" height="16" rx="3" fill="#141110" transform="rotate(-8 215 25)" />
      <rect x="209.5" y="5" width="3" height="12" rx="1.5" fill="rgba(255,255,255,.12)" transform="rotate(-8 215 25)" />
      <path d="M215 25 L215 170 L207 182" stroke="rgba(0,0,0,.35)" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round" transform="translate(3 5)" />
      <path d="M215 25 L215 170 L207 182" stroke="url(#{id}b)" stroke-width="4.4" fill="none" stroke-linecap="round" stroke-linejoin="round" />
      <rect x="197" y="177" width="16" height="11" rx="2" fill="#181513" transform="rotate(30 205 183)" />
      <circle cx="215" cy="25" r="5.5" fill="url(#{id}b)" />
      <circle cx="214" cy="24" r="1.8" fill="rgba(255,255,255,.6)" />
    </g>
  </svg>
</div>

<style>
  /* the draft's .vy and its parts, as they are */
  .vy {
    /* fixed colour: the brass arm (a record player keeps its own colours, as the record does) */
    position: relative;
    width: 100%;
    height: auto;
    aspect-ratio: 240/220;
    flex: none;
    transform-style: preserve-3d;
    --a0: #8c6a2a;
    --a1: #f0cf7e;
    --a2: #a7802f;
  }
  .vy[data-arm='silver'] {
    /* fixed colour: the silver arm */
    --a0: #6f747b;
    --a1: #f4f6f8;
    --a2: #9ba1a9;
  }
  .vy[data-arm='black'] {
    /* fixed colour: the black arm */
    --a0: #0e0d0c;
    --a1: #56504c;
    --a2: #1a1817;
  }
  /* the plinth: a box under the whole player, and a rubber mat on the platter under the record (fixed colours: a record
     player keeps its own) */
  .body {
    position: absolute;
    inset: -2% -3%;
    border-radius: 14px;
    transform: translateZ(-10px);
    box-shadow: 0 30px 50px -20px rgba(0, 0, 0, 0.55), 0 10px 18px -8px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.18), inset 0 -2px 0 rgba(0, 0, 0, 0.25);
  }
  .body[data-deck='wood'] {
    /* fixed colour: walnut */
    background:
      repeating-linear-gradient(100deg, rgba(0, 0, 0, 0.07) 0 2px, transparent 2px 9px, rgba(255, 255, 255, 0.035) 9px 11px, transparent 11px 17px),
      linear-gradient(115deg, #5e3519, #8a5a32 38%, #6b3f1f 62%, #4d2a13);
  }
  .body[data-deck='black'] {
    /* fixed colour: black lacquer */
    background: linear-gradient(135deg, #2c2927, #161413 55%, #22201e);
  }
  .body[data-deck='white'] {
    /* fixed colour: white lacquer */
    background: linear-gradient(135deg, #f4f1ec, #dcd6cd 60%, #ebe6df);
    box-shadow: 0 30px 50px -20px rgba(0, 0, 0, 0.45), 0 10px 18px -8px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.8), inset 0 -2px 0 rgba(0, 0, 0, 0.12);
  }
  .mat {
    /* fixed colour: the platter's rubber mat, just wider than the record (the platter's box, as .plat, in the plinth's) */
    position: absolute;
    left: calc((4.17% + 3%) / 1.06);
    top: calc((4.55% + 2%) / 1.04);
    width: calc(83.33% / 1.06);
    aspect-ratio: 1;
    border-radius: 50%;
    background: radial-gradient(circle, #2a2826 0 30%, #1a1918 31% 100%);
    box-shadow: 0 0 0 3px rgba(150, 150, 150, 0.35), 0 4px 10px rgba(0, 0, 0, 0.5);
  }
  .plat {
    display: grid;
    place-items: center;
    position: absolute;
    left: 4.17%;
    top: 4.55%;
    width: 83.33%;
    height: 90.9%;
    transform-style: preserve-3d;
  }
  /* a 45: the smaller record in the middle of the platter */
  .plat > :global(.vinyl) {
    /* (it sits above the platter, lifted whole: lifted off its own shadow, its layers were put together one by one on every frame) */
    transform: translateZ(16px);
    width: calc(var(--scale) * 100%);
  }
  .tarm {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
    transform: translateZ(36px);
    pointer-events: none;
  }
  .arm {
    transform-box: view-box;
    transform-origin: 215px 25px;
    transition: transform 1.2s cubic-bezier(0.3, 0.7, 0.2, 1);
  }
  /* reduced motion: the arm moves without sweeping (the record stands still on its own) */
  @media (prefers-reduced-motion: reduce) {
    .arm {
      transition: none;
    }
  }
</style>
