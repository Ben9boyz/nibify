<script lang="ts">
  // Ported from nibify-old (src/renderer/src/parts/Vinyl.svelte), unchanged.
  // The record, wherever one is drawn: the turntable's (the draft's vinyl()). A see-through record pressed in the
  // cover's colours (stained glass: the cover shows through the tint), its grooves, a sheen that stays put while the
  // record turns under it, the label with the name printed round it, and the spindle. A 45 (`size="45"`) is the same
  // record at 7-inch proportions: a wider label and the big centre hole instead of the spindle.
  // It fills its box's width. `spinning` turns it (it stops where it is when it stops); with reduced motion it
  // never turns. Without a `palette` it reads the cover's colours itself. `blank` is the empty platter's black record;
  // `own` is nibify's own (the logo's): black with a brass label.
  import Cover from './Cover.svelte'
  import { BLANK_RECORD, NIBIFY_RECORD, type Palette } from '../lib/palette'
  import { coverPalette } from '../lib/coverColours'
  import type { DiscSize } from '../lib/discs'
  import type { Press } from '../lib/settings.svelte'

  let {
    image = null,
    thumb = null,
    title = '',
    label = '',
    palette,
    spinning = false,
    size = 'lp',
    blank = false,
    own = false,
    press = 'glass',
    labelStyle = 'ring',
  }: {
    image?: string | null
    /** a small copy of the cover to read its colours from (the cover itself when not given) */
    thumb?: string | null
    title?: string
    /** printed round the label, e.g. "Joni Mitchell ★ Blue ★" */
    label?: string
    /** the pressing's colours; read from the cover when not given */
    palette?: Palette
    spinning?: boolean
    size?: DiscSize
    /** no record on: a black one, no cover */
    blank?: boolean
    /** nibify's own record: black, a brass label, no cover */
    own?: boolean
    press?: Press
    labelStyle?: 'ring' | 'art'
  } = $props()

  // the cover's colours, when the caller has none to give (the answer for an older cover is dropped)
  let read = $state.raw<{ url: string; pal: Palette } | null>(null)
  $effect(() => {
    const url = palette || blank || own ? null : (thumb ?? image)
    if (!url) return
    let current = true
    void coverPalette(url).then((pal) => {
      if (current && pal) read = { url, pal }
    })
    return () => {
      current = false
    }
  })
  const colours = $derived(own ? NIBIFY_RECORD : (palette ?? (read && read.url === (thumb ?? image) ? read.pal : BLANK_RECORD)))
  const plain = $derived(blank || own)

  const text = $derived(label.toUpperCase())
  const fontSize = $derived(Math.min(9.4, 190 / Math.max(1, text.length) / 0.72).toFixed(2))
  const id = $props.id()
</script>

<span
  class="vinyl"
  class:on={spinning}
  data-size={size}
  data-press={plain ? 'black' : press}
  data-own={own || undefined}
  data-label={labelStyle}
  style:--v0={colours[0]}
  style:--v1={colours[1]}
  style:--v2={colours[2]}
  aria-hidden="true"
>
  <span class="shd"></span>
  <span class="rec">
    <span class="turn">
      {#if !plain}<span class="art"><Cover src={image} {title} cors /></span>{/if}
      <span class="tint"></span>
      <span class="grv"></span>
      <span class="lbl">
        {#if !plain}<span class="lart"><Cover src={image} {title} cors /></span>{/if}
        {#if text}
          <svg viewBox="0 0 100 100">
            <defs><path id="{id}p" d="M50 50 m-34 0 a34 34 0 1 1 68 0 a34 34 0 1 1 -68 0" /></defs>
            <text font-family="Manrope,sans-serif" font-weight="700" font-size={fontSize}>
              <textPath href="#{id}p" textLength="206" lengthAdjust="spacing">{text}</textPath>
            </text>
          </svg>
        {/if}
      </span>
    </span>
    <span class="sheen"></span>
    <span class="rim"></span>
    <span class="pin"></span>
  </span>
</span>

<style>
  /* the draft's .vy record (.shd, .rec, .spin, .art, .tint, .grv, .lbl, .sheen, .rim, .pin), sized by its box:
     everything but the grooves (a record's groove pitch is the same at any size) is in proportion, so it is the same
     record at 26px and at 500px */
  .vinyl {
    position: relative;
    display: block;
    aspect-ratio: 1;
    container-type: inline-size;
    transform-style: preserve-3d;
    /* where the label starts and the grooves end (an LP: a 45% label) */
    --lbl: 27.5%;
  }
  .vinyl[data-size='45'] {
    /* a 45's label is half the record, its hole a fifth of it */
    --lbl: 25%;
  }
  /* (every part of it is placed absolutely, so the spans are blocks) */
  /* its shadow on whatever it lies on: the draft's, in proportion to the record (sized for the turntable's 384px) */
  .shd {
    position: absolute;
    inset: 1.5%;
    border-radius: 50%;
    box-shadow:
      0 6.25cqi 12.5cqi -1.6cqi rgba(0, 0, 0, 0.5),
      0 1.6cqi 3.6cqi -0.8cqi rgba(0, 0, 0, 0.4);
  }
  .rec {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    /* the turntable lifts it off the platter */
    transform: translateZ(var(--lift, 0px));
  }
  .vinyl[data-size='45'] .rec {
    -webkit-mask: radial-gradient(circle closest-side, transparent 0 21%, #000 21.8%);
    mask: radial-gradient(circle closest-side, transparent 0 21%, #000 21.8%);
  }
  .turn {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    clip-path: circle(50%);
    animation: spin 1.8s linear infinite;
    animation-play-state: paused;
  }
  .on .turn {
    animation-play-state: running;
  }
  /* (nibify-old kept this one in app.css; Svelte scopes keyframes, so it lives with the record now) */
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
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
    object-fit: cover;
  }
  .art :global(.nocover),
  .lart :global(.nocover) {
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
    -webkit-mask: radial-gradient(circle closest-side, transparent 0 calc(112% - 2 * var(--lbl)), #000 calc(113% - 2 * var(--lbl)) 97%, transparent 98%);
    mask: radial-gradient(circle closest-side, transparent 0 calc(112% - 2 * var(--lbl)), #000 calc(113% - 2 * var(--lbl)) 97%, transparent 98%);
  }
  .lbl {
    position: absolute;
    inset: var(--lbl);
    border-radius: 50%;
    overflow: hidden;
    background: #1f1b18;
    box-shadow: 0 0 0 1.5px rgba(255, 255, 255, 0.07);
  }
  .lbl svg {
    position: absolute;
    inset: 0;
  }
  /* the name round the label, in the pressing's light colour */
  .lbl text {
    fill: var(--v2);
  }
  .vinyl[data-own] .lbl {
    background: radial-gradient(circle closest-side, var(--v1) 0 86%, var(--v0) 88%);
  }
  .lart {
    display: none;
  }
  .vinyl[data-label='art'] .lart {
    display: block;
  }
  .vinyl[data-label='art'] .lbl svg {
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
      inset 0 0 0 max(1px, 0.4cqi) rgba(0, 0, 0, 0.4),
      inset 0 0 0 max(1.5px, 0.8cqi) rgba(255, 255, 255, 0.08),
      inset 0 -2.1cqi 4.2cqi rgba(0, 0, 0, 0.22);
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
  /* a 45 has the big hole where the spindle would be */
  .vinyl[data-size='45'] .pin {
    display: none;
  }
  .vinyl[data-press='glass'] .tint {
    background: radial-gradient(
      circle closest-side,
      color-mix(in srgb, var(--v1) 50%, transparent) 0 50%,
      color-mix(in srgb, var(--v0) 42%, transparent) 82%,
      color-mix(in srgb, var(--v1) 58%, transparent) 99%
    );
  }
  .vinyl:not([data-press='glass']) .art {
    display: none;
  }
  .vinyl[data-press='clear'] .tint {
    background: radial-gradient(circle closest-side, color-mix(in srgb, var(--v1) 28%, transparent), color-mix(in srgb, var(--v1) 48%, transparent) 99%);
  }
  .vinyl[data-press='solid'] .tint {
    background: radial-gradient(circle closest-side, var(--v1) 0 45%, var(--v0) 80%, var(--v1) 99%);
  }
  .vinyl[data-press='marble'] .tint {
    background:
      radial-gradient(circle closest-side, transparent 40%, color-mix(in srgb, var(--v0) 40%, transparent)),
      conic-gradient(from 40deg, var(--v0), var(--v1) 18%, var(--v2) 27%, var(--v1) 38%, var(--v0) 55%, var(--v2) 64%, var(--v1) 80%, var(--v0));
  }
  .vinyl[data-press='black'] .tint {
    background: radial-gradient(circle closest-side, #1b1816 0 60%, #100e0d 99%);
  }
  .vinyl[data-press='black'] .grv {
    background: repeating-radial-gradient(circle closest-side, transparent 0 3px, rgba(255, 255, 255, 0.05) 3px 3.7px);
  }
  .vinyl[data-press='translucent'] .tint {
    background: radial-gradient(circle closest-side, color-mix(in srgb, var(--v1) 15%, transparent), color-mix(in srgb, var(--v1) 25%, transparent) 99%);
  }
  .vinyl[data-press='splatter'] .tint {
    background:
      radial-gradient(circle closest-side, transparent 40%, color-mix(in srgb, var(--v0) 30%, transparent) 42%, transparent 44%),
      radial-gradient(circle closest-side, transparent 55%, color-mix(in srgb, var(--v0) 25%, transparent) 57%, transparent 59%),
      radial-gradient(circle closest-side, transparent 65%, color-mix(in srgb, var(--v2) 20%, transparent) 67%, transparent 69%),
      conic-gradient(from 40deg, var(--v0), var(--v1) 18%, var(--v0) 38%, var(--v1) 55%, var(--v0) 75%, var(--v1));
  }
  .vinyl[data-press='halo'] .tint {
    /* white/opaque ring around center (like a 45 RPM single label) */
    background: radial-gradient(circle closest-side, transparent 0 25%, color-mix(in srgb, var(--v2) 35%, transparent) 30%, color-mix(in srgb, var(--v1) 18%, transparent) 65%, transparent 99%);
  }
  .vinyl[data-press='swirl'] .tint {
    /* spiral swirl pattern */
    background: conic-gradient(from 0deg, var(--v0) 0deg, var(--v1) 30deg, var(--v2) 60deg, var(--v0) 90deg, var(--v1) 120deg, var(--v2) 150deg, var(--v0) 180deg, var(--v1) 210deg, var(--v2) 240deg, var(--v0) 270deg, var(--v1) 300deg, var(--v2) 330deg, var(--v0));
  }
  .vinyl[data-press='glow'] .tint {
    /* inner glow effect */
    background: radial-gradient(circle closest-side, color-mix(in srgb, var(--v2) 60%, transparent) 0 30%, color-mix(in srgb, var(--v1) 40%, transparent) 40%, color-mix(in srgb, var(--v0) 15%, transparent) 70%, transparent 99%);
  }
  .vinyl[data-press='ink'] .tint {
    /* ink-like stamped design */
    background:
      radial-gradient(circle closest-side, var(--v0) 0 15%, transparent 16%, transparent 18%, var(--v0) 19%, transparent 21%, transparent 23%, var(--v0) 24%, transparent 26%, transparent 28%, var(--v0) 29%, transparent 31%, transparent 33%, var(--v0) 34%, transparent 36%, transparent 38%, var(--v0) 39%, transparent 41%, transparent 43%, var(--v0) 44%, transparent 46%, transparent 48%, var(--v0) 49%, transparent 51%, transparent 53%, var(--v0) 54%, transparent 56%, transparent 58%, var(--v0) 59%, transparent 61%, transparent 63%, var(--v0) 64%, transparent 66%, transparent 68%, var(--v0) 69%, transparent 71%, transparent 73%, var(--v0) 74%, transparent 76%, transparent 78%, var(--v0) 79%, transparent 81%, transparent 83%, var(--v0) 84%, transparent 86%, transparent 88%, var(--v0) 89%, transparent 91%, transparent 93%, var(--v0) 94%, transparent 96%, transparent 98%, var(--v0) 100%),
      conic-gradient(from 45deg, transparent 0deg, var(--v1) 15deg, transparent 30deg, var(--v2) 45deg, transparent 60deg, var(--v1) 75deg, transparent 90deg, var(--v2) 105deg, transparent 120deg, var(--v1) 135deg, transparent 150deg, var(--v2) 165deg, transparent 180deg, var(--v1) 195deg, transparent 210deg, var(--v2) 225deg, transparent 240deg, var(--v1) 255deg, transparent 270deg, var(--v2) 285deg, transparent 300deg, var(--v1) 315deg, transparent 330deg, var(--v2) 345deg, transparent);
  }
  /* reduced motion: the record stands still */
  @media (prefers-reduced-motion: reduce) {
    .turn {
      animation: none;
    }
  }
</style>
