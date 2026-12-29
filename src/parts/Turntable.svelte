<script lang="ts">
  // Ported from nibify-old (src/renderer/src/parts/Turntable.svelte) for the full-screen player (#10).
  // The turntable, ported from the draft's vinyl(): the record (parts/Vinyl, the one drawn everywhere) on the platter,
  // lifted off it in 3D, and a brass tonearm above it all. The arm rests off the record when nothing plays, drops onto
  // the outer groove and crosses to the centre as the record (one disc of the album) plays. When the next disc starts
  // (a new `record`), the old record lifts off and the new one drops onto the platter; with reduced motion it is
  // simply there.
  // The pressing, the label, the arm and the body (`deck`: none, or a plinth, parts/Plinth) are chosen in
  // Settings → Record and in full screen (parts/RecordLook).
  import type { ComponentProps } from 'svelte'
  import type { TransitionConfig } from 'svelte/transition'
  import Plinth from './Plinth.svelte'
  import Vinyl from './Vinyl.svelte'
  import { armAngle, SINGLE_SCALE, type DiscSize } from '../lib/discs'
  import type { Palette } from '../lib/palette'
  import type { Arm, ArmShape, Deck } from '../lib/settings.svelte'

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
    armShape = 'curved',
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
    arm?: Arm
    armShape?: ArmShape
    /** the body under the platter: none (the record and arm alone), or a plinth */
    deck?: Deck
    description: string
  } = $props()

  // the arm's swing: resting at 0°, down on the record's outer groove, working in to its inner one (lib/discs)
  // (in steps of a tenth of a degree, one every ten seconds or so: moved a hair on every tick, it never stopped moving,
  // and the whole turntable was drawn again on every frame)
  const angle = $derived(blank || empty ? 0 : Math.round(armAngle(needle, playing, size) * 10) / 10)
  const id = $props.id()
  /** the arm's tube from its bearing to its head: a slow S, or straight with the head set at its angle */
  const TUBE = $derived(armShape === 'straight' ? 'M215 25 L212.2 172.6 L210.6 176.6' : 'M215 25 C215.6 70 219.4 96 218.6 128 C218 152 216.4 167.6 210.6 176.6')
  /** where the resting arm lies in its clip */
  const REST = $derived(armShape === 'straight' ? 212.8 : 217.8)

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
    <div class="stand" aria-hidden="true"><Plinth {deck}>
      <span class="mat"></span>
      <!-- the pitch slider, the lamp and the start button, in the corners the record and the arm leave free -->
      <svg class="knobs" viewBox="-7.2 -4.4 254.4 228.8" class:lit={playing && !blank}>
        <!-- the maker's name, and the 45's adapter in its hollow until a 45 is on (where the sleeve never covers them) -->
        <text x="186" y="212.6" text-anchor="middle" class="name">nibify</text>
        <circle cx="180" cy="12" r="8.3" fill="rgba(0,0,0,.42)" />
        <circle cx="180" cy="12.5" r="8.3" fill="none" stroke="rgba(255,255,255,.16)" stroke-width=".6" />
        {#if size !== '45' || empty}
          <circle cx="180" cy="12" r="7.2" class="cap" />
          <circle cx="180" cy="12" r="5.1" fill="none" stroke="rgba(0,0,0,.22)" stroke-width=".9" />
          <circle cx="180" cy="12" r="1.5" fill="rgba(0,0,0,.6)" />
        {/if}
        <!-- the clip the arm rests in, and the lever that lowers it -->
        <g transform="translate({REST} 146)">
          <rect x="-6.4" y="-2.6" width="12.8" height="6.4" rx="3.2" fill="rgba(0,0,0,.3)" />
          <rect x="-6.4" y="-3.6" width="12.8" height="6.4" rx="3.2" class="post" />
          <path d="M-3.9 -3.2v5.6M3.9 -3.2v5.6" stroke="rgba(255,255,255,.22)" stroke-width=".7" />
        </g>
        <circle cx="236" cy="66" r="3.6" fill="rgba(0,0,0,.4)" />
        <circle cx="236" cy="65.4" r="3" class="post" />
        <path d="M236 65.4 L241.4 {playing && !blank ? 74.5 : 57}" class="lever" />
        <rect x="233.4" y="104" width="3.2" height="62" rx="1.6" fill="rgba(0,0,0,.55)" />
        <path d="M229.5 135h1.8M238.7 135h1.8M230 112h1.2M230 158h1.2M238.8 112h1.2M238.8 158h1.2" class="mark" />
        <rect x="230.2" y="131.4" width="9.6" height="7.2" rx="1.6" class="cap" />
        <path d="M231 135h8" stroke="rgba(0,0,0,.45)" stroke-width=".8" />
        <circle cx="231" cy="208.5" r="8.4" fill="rgba(0,0,0,.4)" />
        <circle cx="231" cy="207.8" r="7.4" class="cap" />
        <circle cx="231" cy="207.8" r="5.2" fill="none" stroke="rgba(0,0,0,.16)" stroke-width=".7" />
        <circle cx="215" cy="208" r="1.9" class="lamp" />
      </svg>
    </Plinth></div>
  {/if}
  {#if !empty}
    {#key record}
      <div class="plat" style:--scale={size === '45' ? SINGLE_SCALE : 1} in:drop out:lift>
        <Vinyl {image} {title} {label} {palette} spinning={playing && !blank} {blank} {size} {press} {labelStyle} />
        {#if size === '45'}<span class="puck"></span>{/if}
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
      <linearGradient id="{id}m" x1=".15" y1="0" x2=".85" y2="1">
        <stop offset="0" stop-color="#d9d6d0" />
        <stop offset=".45" stop-color="#77736d" />
        <stop offset=".6" stop-color="#4c4945" />
        <stop offset="1" stop-color="#a19d96" />
      </linearGradient>
      <linearGradient id="{id}w" x1="0" x2="1">
        <stop offset="0" stop-color="#0f0d0c" />
        <stop offset=".3" stop-color="#6b645e" />
        <stop offset=".55" stop-color="#2b2724" />
        <stop offset="1" stop-color="#0d0b0a" />
      </linearGradient>
      <linearGradient id="{id}h" x1="0" x2="1">
        <stop offset="0" stop-color="#4d4742" />
        <stop offset=".5" stop-color="#26221f" />
        <stop offset="1" stop-color="#141110" />
      </linearGradient>
    </defs>
    <!-- the bearing it turns on: a turned metal ring round a dark well -->
    <circle cx="217" cy="30" r="22" fill="rgba(0,0,0,.18)" />
    <circle cx="216" cy="28" r="21" fill="rgba(0,0,0,.28)" />
    <circle cx="215" cy="25" r="20" fill="url(#{id}m)" />
    <circle cx="215" cy="25" r="17.6" fill="url(#{id}r)" />
    <circle cx="215" cy="25" r="17.6" fill="none" stroke="rgba(0,0,0,.5)" stroke-width=".8" />
    <circle cx="215" cy="25" r="12.5" fill="none" stroke="rgba(255,255,255,.07)" />
    <g class="arm" style:transform="rotate({angle}deg)" data-angle={angle}>
      <!-- its shadow on the record, soft at the edge -->
      <g fill="none" stroke="rgba(0,0,0,.17)" stroke-linecap="round" transform="translate(4 6)">
        <path d={TUBE} stroke-width="8" />
        <path d={TUBE} stroke-width="4.6" />
        <path d="M209.4 178.4 L202.8 188.3" stroke-width="10" />
      </g>
      <!-- the counterweight on its stub, ribbed for the fingers -->
      <rect x="213.2" y="2" width="3.6" height="20" fill="url(#{id}b)" />
      <rect x="206.5" y="-1" width="17" height="14.5" rx="2.6" fill="url(#{id}w)" />
      <path d="M207 2h16M207 4.4h16M207 6.8h16" stroke="rgba(0,0,0,.4)" stroke-width=".8" />
      <rect x="206.5" y="9.6" width="17" height="1.5" fill="url(#{id}b)" />
      <!-- the tube: its dark edge, the metal, and the light along it -->
      <path d={TUBE} stroke="rgba(0,0,0,.55)" stroke-width="5.2" fill="none" stroke-linecap="round" />
      <path d={TUBE} stroke="url(#{id}b)" stroke-width="4.2" fill="none" stroke-linecap="round" />
      <path d={TUBE} stroke="rgba(255,255,255,.5)" stroke-width=".9" fill="none" stroke-linecap="round" transform="translate(-.8 0)" />
      <!-- the headshell with its finger lift, the cartridge under it and the needle at its nose -->
      <g transform="translate(210.4 176.8) rotate(33.7)">
        <path d="M4.6 6.5 Q9.5 7 10.6 3.4" fill="none" stroke="var(--a1)" stroke-width="1.5" stroke-linecap="round" />
        <path d="M-.9 13 h1.8 l-.5 3.4 h-.8z" fill="#f3efe8" />
        <path d="M-3.4 0 H3.4 L5.4 5 V12.4 Q5.4 14.2 3.6 14.2 H-3.6 Q-5.4 14.2 -5.4 12.4 V5 Z" fill="url(#{id}h)" stroke="rgba(255,255,255,.3)" stroke-width=".6" />
        <path d="M-5.1 11 H5.1 V12.4 Q5.1 13.9 3.6 13.9 H-3.6 Q-5.1 13.9 -5.1 12.4 Z" fill="var(--a1)" />
        <path d="M-2.4 3.6 V8.6 M2.4 3.6 V8.6" stroke="rgba(0,0,0,.6)" stroke-width="1.5" stroke-linecap="round" />
        <path d="M-2 3.6 V8.6 M2.8 3.6 V8.6" stroke="rgba(255,255,255,.18)" stroke-width=".4" />
        <rect x="-2.9" y="-3" width="5.8" height="4" rx="1" fill="url(#{id}b)" stroke="rgba(0,0,0,.4)" stroke-width=".5" />
      </g>
      <!-- the yoke that holds it -->
      <rect x="207.5" y="20.5" width="15" height="9" rx="2.4" fill="url(#{id}h)" stroke="rgba(255,255,255,.16)" stroke-width=".6" />
      <circle cx="215" cy="25" r="5.2" fill="url(#{id}b)" stroke="rgba(0,0,0,.45)" stroke-width=".6" />
      <circle cx="213.8" cy="23.6" r="1.5" fill="rgba(255,255,255,.7)" />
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
  .vy[data-arm='white'] {
    /* fixed colour: the white arm, enamelled */
    --a0: #b9b3a9;
    --a1: #fffdf8;
    --a2: #d3cdc3;
  }
  .vy[data-arm='copper'] {
    /* fixed colour: the copper arm */
    --a0: #7c3a22;
    --a1: #f3b08c;
    --a2: #a9583a;
  }
  /* the plinth: a box under the whole player, and a rubber mat on the platter under the record (fixed colours: a record
     player keeps its own) */
  .stand {
    position: absolute;
    inset: -2% -3%;
    transform: translateZ(-10px);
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
  }
  /* the platter itself, turned aluminium, and the dots round its edge that a strobe holds still at the right speed (so
     they do stand still) */
  .mat::before,
  .mat::after {
    /* fixed colour: metal */
    content: '';
    position: absolute;
    inset: -3.4%;
    border-radius: 50%;
    z-index: -1;
    background: conic-gradient(from 20deg, #8d8983, #e6e3dd 9%, #85817b 20%, #5d5a55 34%, #b5b1aa 48%, #ece9e3 58%, #7b7771 70%, #55524e 84%, #8d8983);
    box-shadow:
      0 0 0 1px rgba(0, 0, 0, 0.45),
      0 6px 14px rgba(0, 0, 0, 0.5);
  }
  .mat::after {
    /* fixed colour: the dots */
    inset: -2.6%;
    background: repeating-conic-gradient(rgba(20, 17, 15, 0.75) 0 1deg, transparent 1.3deg 2.7deg, rgba(20, 17, 15, 0.75) 3deg);
    box-shadow: none;
    -webkit-mask: radial-gradient(circle closest-side, transparent 97.6%, #000 98% 99.6%, transparent 100%);
    mask: radial-gradient(circle closest-side, transparent 97.6%, #000 98% 99.6%, transparent 100%);
  }
  .knobs {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .cap {
    /* fixed colour: brushed metal */
    fill: #cbc7c0;
    stroke: rgba(255, 255, 255, 0.55);
    stroke-width: 0.6;
  }
  .mark {
    fill: none;
    stroke: var(--paint);
    stroke-width: 0.7;
  }
  .name {
    fill: var(--paint);
    font: 500 8.6px 'Fraunces', serif;
    letter-spacing: 0.2px;
  }
  .post {
    /* fixed colour: black plastic */
    fill: #23201e;
    stroke: rgba(255, 255, 255, 0.2);
    stroke-width: 0.5;
  }
  .lever {
    /* fixed colour: polished metal */
    fill: none;
    stroke: #dcd9d3;
    stroke-width: 1.7;
    stroke-linecap: round;
  }
  .lamp {
    /* fixed colour: a small red lamp, lit while the record turns */
    fill: #4a1713;
    stroke: rgba(0, 0, 0, 0.45);
    stroke-width: 0.6;
  }
  .lit .lamp {
    /* fixed colour: the lamp, lit */
    fill: #ff5a3c;
    stroke: rgba(255, 90, 60, 0.35);
    stroke-width: 2.4;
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
  /* the adapter that fills a 45's big hole: turned metal, a rim and the spindle through it. It lies still: what would
     show it turning is too small to see */
  .puck {
    /* fixed colour: aluminium */
    position: absolute;
    left: 50%;
    top: 50%;
    width: calc(var(--scale) * 21.5%);
    aspect-ratio: 1;
    border-radius: 50%;
    transform: translate(-50%, -50%) translateZ(17px);
    background:
      radial-gradient(circle, #f4f1ea 0 7%, #6d6963 10% 13%, transparent 15%),
      radial-gradient(circle, transparent 0 58%, rgba(0, 0, 0, 0.35) 61%, transparent 66%),
      conic-gradient(from 20deg, #d9d6d0, #8b8781, #e8e5df, #97938c, #d2cfc8, #85817b, #d9d6d0);
    box-shadow:
      0 0 0 0.5px rgba(0, 0, 0, 0.6),
      0 1px 3px rgba(0, 0, 0, 0.5);
    pointer-events: none;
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
