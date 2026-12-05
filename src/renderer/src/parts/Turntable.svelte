<script lang="ts">
  // The turntable, ported from the draft's vinyl(): a see-through record pressed in the cover's colours (stained
  // glass: the cover shows through the tint), its grooves, a sheen that stays put while the record turns under it,
  // the label with the name printed round it, and a brass tonearm in 3D above it all. The arm rests off the record
  // when nothing plays, drops onto the outer groove and works inward as the side plays.
  // Pressing, label and arm are fixed for now (glass, ring, brass); the Tune the room settings make them choosable.
  import Cover from './Cover.svelte'
  import { BLANK_RECORD, type Palette } from '../lib/palette'

  let {
    image = null,
    title = '',
    label,
    palette = BLANK_RECORD,
    playing = false,
    sideProgress = null,
    blank = false,
    press = 'glass',
    labelStyle = 'ring',
    arm = 'brass',
    description,
  }: {
    image?: string | null
    title?: string
    /** printed round the label, e.g. "Joni Mitchell ★ Blue ★" */
    label: string
    palette?: Palette
    playing?: boolean
    /** how far through its side the record is, 0–1, or null when not known */
    sideProgress?: number | null
    /** no record on: a black one, no cover */
    blank?: boolean
    press?: 'glass' | 'clear' | 'solid' | 'marble' | 'black'
    labelStyle?: 'ring' | 'art'
    arm?: 'brass' | 'silver' | 'black'
    description: string
  } = $props()

  // the arm's swing (the draft's): resting at 0°, down on the outer groove at 12°, the inner one at 30°
  const angle = $derived(blank || (sideProgress === null && !playing) ? 0 : 12 + 18 * Math.max(0, Math.min(1, sideProgress ?? 0)))
  const text = $derived(label.toUpperCase())
  const fontSize = $derived(Math.min(9.4, 190 / Math.max(1, text.length) / 0.72).toFixed(2))
  const id = $props.id()
</script>

<div
  class="vy"
  class:on={playing && !blank}
  data-press={blank ? 'black' : press}
  data-label={labelStyle}
  data-arm={arm}
  style:--v0={palette[0]}
  style:--v1={palette[1]}
  style:--v2={palette[2]}
  role="img"
  aria-label={description}
>
  <div class="plat">
    <div class="shd"></div>
    <div class="rec">
      <div class="spin">
        {#if !blank}<div class="art"><Cover src={image} {title} cors /></div>{/if}
        <div class="tint"></div>
        <div class="grv"></div>
        <div class="lbl">
          {#if !blank}<div class="lart"><Cover src={image} {title} cors /></div>{/if}
          {#if text}
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <defs><path id="{id}p" d="M50 50 m-34 0 a34 34 0 1 1 68 0 a34 34 0 1 1 -68 0" /></defs>
              <text font-family="Manrope,sans-serif" font-weight="700" font-size={fontSize} fill={palette[2]}>
                <textPath href="#{id}p" textLength="206" lengthAdjust="spacing">{text}</textPath>
              </text>
            </svg>
          {/if}
        </div>
      </div>
      <div class="sheen"></div>
      <div class="rim"></div>
      <div class="pin"></div>
    </div>
  </div>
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
    --a0: #6f747b;
    --a1: #f4f6f8;
    --a2: #9ba1a9;
  }
  .vy[data-arm='black'] {
    --a0: #0e0d0c;
    --a1: #56504c;
    --a2: #1a1817;
  }
  .plat {
    position: absolute;
    left: 4.17%;
    top: 4.55%;
    width: 83.33%;
    height: 90.9%;
    transform-style: preserve-3d;
  }
  .shd {
    position: absolute;
    inset: 1.5%;
    border-radius: 50%;
    box-shadow:
      0 24px 48px -6px rgba(0, 0, 0, 0.5),
      0 6px 14px -3px rgba(0, 0, 0, 0.4);
  }
  .rec {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    transform: translateZ(16px);
  }
  .spin {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    clip-path: circle(50%);
    animation: spin 1.8s linear infinite;
    animation-play-state: paused;
  }
  .on .spin {
    animation-play-state: running;
  }
  .art,
  .lart {
    position: absolute;
    inset: 0;
  }
  .art :global(.cover),
  .lart :global(.cover),
  .lbl svg {
    display: block;
    width: 100%;
    height: 100%;
  }
  .art :global(.nocover) {
    background: var(--v1);
    color: transparent;
  }
  .art {
    opacity: 0.62;
  }
  .tint {
    position: absolute;
    inset: 0;
    border-radius: 50%;
  }
  .grv {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: repeating-radial-gradient(circle closest-side, transparent 0 3px, rgba(0, 0, 0, 0.16) 3px 3.7px);
    -webkit-mask: radial-gradient(circle closest-side, transparent 0 57%, #000 58% 97%, transparent 98%);
    mask: radial-gradient(circle closest-side, transparent 0 57%, #000 58% 97%, transparent 98%);
  }
  .lbl {
    position: absolute;
    inset: 27.5%;
    border-radius: 50%;
    overflow: hidden;
    background: #1f1b18;
    box-shadow: 0 0 0 1.5px rgba(255, 255, 255, 0.07);
  }
  .lbl svg {
    position: absolute;
    inset: 0;
  }
  .lart {
    display: none;
  }
  .vy[data-label='art'] .lart {
    display: block;
  }
  .vy[data-label='art'] .lbl svg {
    display: none;
  }
  .sheen {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    pointer-events: none;
    background: conic-gradient(
      from var(--sh, -30deg),
      transparent 0deg,
      rgba(255, 255, 255, 0.22) 22deg,
      transparent 46deg 180deg,
      rgba(255, 255, 255, 0.13) 202deg,
      transparent 226deg
    );
    -webkit-mask: radial-gradient(circle closest-side, transparent 0 56%, #000 58% 99%, transparent 100%);
    mask: radial-gradient(circle closest-side, transparent 0 56%, #000 58% 99%, transparent 100%);
  }
  .rim {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    box-shadow:
      inset 0 0 0 1.5px rgba(0, 0, 0, 0.4),
      inset 0 0 0 3px rgba(255, 255, 255, 0.08),
      inset 0 -8px 16px rgba(0, 0, 0, 0.22);
  }
  .pin {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 3.6%;
    aspect-ratio: 1;
    margin: -1.8% 0 0 -1.8%;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 30%, #fff, #9a948c 70%);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.6);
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
  .vy[data-press='glass'] .tint {
    background: radial-gradient(
      circle closest-side,
      color-mix(in srgb, var(--v1) 50%, transparent) 0 50%,
      color-mix(in srgb, var(--v0) 42%, transparent) 82%,
      color-mix(in srgb, var(--v1) 58%, transparent) 99%
    );
  }
  .vy:not([data-press='glass']) .art {
    display: none;
  }
  .vy[data-press='clear'] .tint {
    background: radial-gradient(circle closest-side, color-mix(in srgb, var(--v1) 28%, transparent), color-mix(in srgb, var(--v1) 48%, transparent) 99%);
  }
  .vy[data-press='solid'] .tint {
    background: radial-gradient(circle closest-side, var(--v1) 0 45%, var(--v0) 80%, var(--v1) 99%);
  }
  .vy[data-press='marble'] .tint {
    background:
      radial-gradient(circle closest-side, transparent 40%, color-mix(in srgb, var(--v0) 40%, transparent)),
      conic-gradient(from 40deg, var(--v0), var(--v1) 18%, var(--v2) 27%, var(--v1) 38%, var(--v0) 55%, var(--v2) 64%, var(--v1) 80%, var(--v0));
  }
  .vy[data-press='black'] .tint {
    background: radial-gradient(circle closest-side, #1b1816 0 60%, #100e0d 99%);
  }
  .vy[data-press='black'] .grv {
    background: repeating-radial-gradient(circle closest-side, transparent 0 3px, rgba(255, 255, 255, 0.05) 3px 3.7px);
  }
  .arm {
    transform-box: view-box;
    transform-origin: 215px 25px;
    transition: transform 1.2s cubic-bezier(0.3, 0.7, 0.2, 1);
  }
  /* reduced motion: the record stands still and the arm moves without sweeping */
  @media (prefers-reduced-motion: reduce) {
    .spin {
      animation: none;
    }
    .arm {
      transition: none;
    }
  }
</style>
