<script lang="ts">
  // Ported from nibify-old (src/renderer/src/parts/Vinyl.svelte); its pressings are drawn (lib/pressing.ts), and it can
  // have a halo in its own colours (Settings → Record → Glow; `glow` off: never, as on the small ones to pick from).
  // The record, wherever one is drawn: the turntable's (the draft's vinyl()). A see-through record pressed in the
  // cover's colours (stained glass: the cover shows through the tint), its grooves, a sheen that stays put while the
  // record turns under it, the label with the name printed round it, and the spindle. A 45 (`size="45"`) is the same
  // record at 7-inch proportions: a wider label and the big centre hole instead of the spindle.
  // It fills its box's width. `spinning` turns it (it stops where it is when it stops); with reduced motion it
  // never turns. Without a `palette` it reads the cover's colours itself. `blank` is the empty platter's black record;
  // `own` is nibify's own (the logo's): black with a brass label.
  import { untrack } from 'svelte'
  import Cover from './Cover.svelte'
  import { coverDyes } from '../lib/coverColours'
  import { BLANK_RECORD, NIBIFY_RECORD, type Palette } from '../lib/palette'
  import { lookFor } from '../lib/pictures'
  import { pictureOf } from '../lib/imageUrl'
  import { coast } from '../lib/coast'
  import type { DiscSize } from '../lib/discs'
  import { isDrawn, pressingPicture, wearPicture } from '../lib/pressing'
  import { shuffledPress } from '../lib/shuffled'
  import { settings, type Press } from '../lib/settings.svelte'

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
    press: asked = 'glass',
    labelStyle = 'ring',
    glow = true,
    bands,
    heavy = false,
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
    press?: Press | 'random'
    labelStyle?: 'ring' | 'art'
    glow?: boolean
    /** the gaps between its songs, where they are on this very record (lib/discs' bandsOf); the usual few when not given */
    bands?: string
    /** on a turntable: it comes up to speed and turns on a little as it's stopped, its light never quite still */
    heavy?: boolean
  } = $props()

  // the cover's colours, when the caller has none to give (the answer for an older cover is dropped)
  let read = $state.raw<{ url: string; pal: Palette } | null>(null)
  $effect(() => {
    const url = palette || blank || own ? null : (thumb ?? image)
    if (!url) return
    return lookFor(
      url,
      (look) => {
        if (look?.palette) read = { url, pal: look.palette }
        // (it can't be read: not left in the one before's)
        else read = picture = null
      },
      coverDyes,
    )
  })
  // (another size of the same cover: the same colours, there already)
  const ours = $derived.by(() => {
    const url = thumb ?? image
    return !!read && !!url && pictureOf(read.url) === pictureOf(url)
  })
  // (the record before keeps its own until the new one's are read: it went grey in between, long on a slow computer)
  const colours = $derived(own ? NIBIFY_RECORD : (palette ?? (read && !blank && (thumb ?? image) ? read.pal : BLANK_RECORD)))
  const plain = $derived(blank || own)
  // (the cover is in it only where it's seen: through stained glass, on a picture disc, as the label. Hidden in every record, each
  // was still laid out, and changed with every song)
  // (random: each album its own, always the same)
  const press = $derived<Press>(asked === 'random' ? shuffledPress(image ?? thumb ?? title) : asked)
  const halo = $derived(glow && !plain ? settings.recordGlow : 'off')

  // ── the pressing's picture, sharp enough for the size it's shown at; the plain colours (below) until it's drawn ──
  let el = $state<HTMLElement>()
  let width = $state(0)
  $effect(() => {
    if (!el) return
    // (in steps, so a window being resized doesn't draw it again and again)
    const measure = (wide: number) => (width = Math.ceil((wide * (globalThis.devicePixelRatio || 1)) / 200) * 200)
    if (typeof ResizeObserver !== 'function') return void measure(el.offsetWidth)
    // (told by the browser once it has laid the page out, the first time too: asking would have it do so there and then)
    const sized = new ResizeObserver((e) => measure(e.at(-1)!.contentRect.width))
    sized.observe(el)
    return () => sized.disconnect()
  })
  let picture = $state<string | null>(null)
  // (not in the blank record's colours while the cover is still being read)
  const known = $derived(!!palette || ours || !(thumb ?? image))
  /** the colours by what they are: the same ones come anew each time the song's place is read */
  const dyes = $derived(colours.join())
  const named = $derived(image ?? title)
  $effect(() => {
    if (plain || !isDrawn(press) || !width || !known) {
      if (plain || !isDrawn(press)) picture = null
      return
    }
    let current = true
    void pressingPicture(press, dyes.split(',') as unknown as Palette, named, width).then((url) => current && (picture = url))
    return () => {
      current = false
    }
  })

  $effect(() => (picture ? wearPicture(picture) : undefined))

  /** it still turns: playing, or coming to a stop */
  // svelte-ignore state_referenced_locally (how it starts)
  let turning = $state(spinning)
  // svelte-ignore state_referenced_locally (as it's first drawn)
  let turned = $state(heavy && spinning)
  // svelte-ignore state_referenced_locally
  let was = spinning
  $effect(() => {
    const on = spinning
    if (!heavy || on === was) return void (turning = was = on)
    was = on
    const turn = el?.querySelector('.turn')
    // (asleep behind full screen it has no turn to be eased: it's right once it wakes)
    if (!turn?.getAnimations?.().length) turned = on
    if (on) {
      // (from standing still, or from as slow as it had got)
      const slow = untrack(() => turning) ? undefined : 0.05
      turning = true
      return coast(turn, 1, 900, slow)
    }
    return coast(turn, 0, 800, undefined, () => (turning = false))
  })

  const text = $derived(label.toUpperCase())
  const fontSize = $derived(Math.min(9.4, 190 / Math.max(1, text.length) / 0.72).toFixed(2))
  const id = $props.id()
</script>

<span
  class="vinyl"
  bind:this={el}
  class:on={heavy ? turning : spinning}
  class:heavy
  class:turned
  data-size={size}
  data-press={plain ? 'black' : press}
  data-own={own || undefined}
  data-label={labelStyle}
  style:--v0={colours[0]}
  style:--v1={colours[1]}
  style:--v2={colours[2]}
  style:--bands={bands}
  aria-hidden="true"
>
  <span class="shd"></span>
  {#if halo !== 'off'}<span class="halo" data-halo={halo}></span>{/if}
  <span class="rec">
    <span class="turn">
      {#if !plain && (press === 'glass' || press === 'picture')}<span class="art"><Cover src={image} {title} cors /></span>{/if}
      <span class="tint" style:background={picture ? `url("${picture}") center / 100% 100%` : undefined}></span>
      <span class="grv"></span>
      <span class="lbl">
        {#if !plain && labelStyle === 'art' && press !== 'picture'}<span class="lart"><Cover src={image} {title} cors /></span>{/if}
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
  }
  .vinyl[data-size='45'] .rec {
    -webkit-mask: radial-gradient(circle closest-side, transparent 0 21%, #000 21.8%);
    mask: radial-gradient(circle closest-side, transparent 0 21%, #000 21.8%);
  }
  .turn {
    position: absolute;
    inset: 0;
    border-radius: 50%;
    animation: spin 1.8s linear infinite;
    animation-play-state: paused;
  }
  /* (a turntable's, once drawn, is started and stopped by lib/coast alone) */
  .on:not(.heavy) .turn,
  .turned .turn {
    animation-play-state: running;
  }
  /* a small one (the bottom bar's) turns 30 steps a second, which at its size looks the same: the browser redraws all
     that lies between two things moving at once, and the bar's record and the panel's are at two corners of the window,
     so that was nearly the whole of it, on every frame (120 a second on some screens) */
  @container (max-width: 100px) {
    .turn {
      animation-timing-function: steps(54);
    }
  }
  /* (no graphics card in use, lib/drawnSlowly: 60 a second couldn't be held in a large full screen, and an even 30 is 15% less work there) */
  :global(body.nib-drawn-slowly) .turn {
    animation-timing-function: steps(54);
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
    /* (cut round here, in the picture that turns: a clip on what turns is worked out again on every frame) */
    border-radius: 50%;
    overflow: hidden;
    /* (stained glass: the cover through it, a little richer than on paper) */
    opacity: 0.78;
    filter: saturate(1.25) contrast(1.06);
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
    /* (the smooth gaps between songs, a hair of light on each one's edge, and the grooves) */
    background:
      var(
        --bands,
      radial-gradient(
        circle closest-side,
        transparent 66.4%,
        rgba(0, 0, 0, 0.22) 66.8% 67.3%,
        rgba(255, 255, 255, 0.12) 67.6%,
        transparent 68% 74.9%,
        rgba(0, 0, 0, 0.22) 75.3% 75.8%,
        rgba(255, 255, 255, 0.12) 76.1%,
        transparent 76.5% 81.9%,
        rgba(0, 0, 0, 0.22) 82.3% 82.8%,
        rgba(255, 255, 255, 0.12) 83.1%,
        transparent 83.5% 90.4%,
        rgba(0, 0, 0, 0.22) 90.8% 91.3%,
        rgba(255, 255, 255, 0.12) 91.6%,
        transparent 92%
      )),
      repeating-radial-gradient(circle closest-side, transparent 0 1.6px, rgba(0, 0, 0, 0.13) 2.1px 2.5px, rgba(255, 255, 255, 0.035) 2.9px, transparent 3.3px);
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
    /* the bow tie of light grooves throw: a narrow bright blade in a wide soft one, and its fainter twin across */
    background: conic-gradient(
      from calc(var(--sh, -30deg) - 14deg),
      transparent 0deg,
      rgba(255, 255, 255, 0.05) 14deg,
      rgba(255, 255, 255, 0.16) 29deg,
      rgba(255, 255, 255, 0.36) 36deg,
      rgba(255, 255, 255, 0.16) 43deg,
      rgba(255, 255, 255, 0.05) 58deg,
      transparent 74deg 184deg,
      rgba(255, 255, 255, 0.04) 196deg,
      rgba(255, 255, 255, 0.12) 209deg,
      rgba(255, 255, 255, 0.24) 215deg,
      rgba(255, 255, 255, 0.12) 221deg,
      rgba(255, 255, 255, 0.04) 236deg,
      transparent 250deg
    );
    -webkit-mask: radial-gradient(circle closest-side, transparent 0 56%, #000 58% 99%, transparent 100%);
    mask: radial-gradient(circle closest-side, transparent 0 56%, #000 58% 99%, transparent 100%);
  }
  /* (a record is never quite flat: once a turn, the light on it leans a little and comes back) */
  .heavy.on .sheen {
    animation: lean 1.8s ease-in-out infinite;
  }
  :global(body.nib-drawn-slowly) .heavy.on .sheen {
    animation: none;
  }
  @keyframes lean {
    50% {
      transform: rotate(2.2deg);
    }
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
    /* clear over the cover, the dye gathering toward the edge, a lit rim where the glass ends */
    background: radial-gradient(
      circle closest-side,
      color-mix(in srgb, var(--v1) 34%, transparent) 0 55%,
      color-mix(in srgb, var(--v0) 26%, transparent) 78%,
      color-mix(in srgb, var(--v0) 58%, transparent) 95%,
      color-mix(in srgb, var(--v2) 55%, transparent) 98%,
      color-mix(in srgb, var(--v1) 70%, transparent) 99.6%
    );
  }
  .vinyl:not([data-press='glass'], [data-press='picture']) .art {
    display: none;
  }
  /* the picture disc: the cover printed right across it, label and all */
  .vinyl[data-press='picture'] .art {
    opacity: 1;
    filter: none;
  }
  .vinyl[data-press='picture'] .tint {
    background: radial-gradient(circle closest-side, transparent 96.6%, color-mix(in srgb, var(--v2) 40%, transparent) 97.4%, color-mix(in srgb, var(--v0) 50%, transparent) 99.4%);
  }
  .vinyl[data-press='picture'] .grv {
    opacity: 0.62;
  }
  .vinyl[data-press='picture'] .lbl {
    background: none;
    box-shadow:
      0 0 0 0.35cqi rgba(0, 0, 0, 0.16),
      0 0 0 0.6cqi rgba(255, 255, 255, 0.12);
  }
  .vinyl[data-press='picture'] .lbl > * {
    display: none;
  }
  .vinyl[data-press='clear'] .tint {
    background: radial-gradient(circle closest-side, color-mix(in srgb, var(--v1) 28%, transparent), color-mix(in srgb, var(--v1) 48%, transparent) 99%);
  }
  .vinyl[data-press='solid'] .tint {
    background: radial-gradient(circle closest-side, var(--v1) 0 45%, var(--v0) 80%, var(--v1) 99%);
  }
  .vinyl[data-press='black'] .tint {
    background: radial-gradient(circle closest-side, #211e1c 0 57%, #171513 59%, #0f0d0c 97%, #26221f 99.4%);
  }
  .vinyl[data-press='black'] .grv {
    background:
      var(--bands, radial-gradient(circle closest-side, transparent 66.4%, rgba(0, 0, 0, 0.6) 66.8% 67.3%, rgba(255, 255, 255, 0.13) 67.6%, transparent 68% 74.9%, rgba(0, 0, 0, 0.6) 75.3% 75.8%, rgba(255, 255, 255, 0.13) 76.1%, transparent 76.5% 81.9%, rgba(0, 0, 0, 0.6) 82.3% 82.8%, rgba(255, 255, 255, 0.13) 83.1%, transparent 83.5% 90.4%, rgba(0, 0, 0, 0.6) 90.8% 91.3%, rgba(255, 255, 255, 0.13) 91.6%, transparent 92%)),
      repeating-radial-gradient(circle closest-side, transparent 0 1.4px, rgba(255, 255, 255, 0.075) 2px 2.4px, transparent 3.1px);
  }
  .vinyl[data-press='translucent'] .tint {
    background: radial-gradient(circle closest-side, color-mix(in srgb, var(--v1) 15%, transparent), color-mix(in srgb, var(--v1) 25%, transparent) 99%);
  }
  /* (the rest until they're drawn, or where they can't be: their colours, plain) */
  .vinyl:is([data-press='marble'], [data-press='splatter'], [data-press='swirl'], [data-press='burst'], [data-press='split'], [data-press='agate']) .tint {
    background: radial-gradient(circle closest-side, var(--v1) 0 50%, var(--v0) 99%);
  }
  .vinyl:is([data-press='galaxy'], [data-press='smoke']) .tint {
    background: radial-gradient(circle closest-side, color-mix(in srgb, var(--v0) 55%, black) 0 50%, color-mix(in srgb, var(--v0) 25%, black) 99%);
  }
  .vinyl[data-press='halo'] .tint {
    background: radial-gradient(circle closest-side, color-mix(in srgb, var(--v2) 60%, var(--v1)) 0 68%, var(--v0) 78%);
  }
  .vinyl:is([data-press='glow'], [data-press='ink']) .tint {
    background: radial-gradient(circle closest-side, color-mix(in srgb, var(--v2) 75%, white) 0 55%, color-mix(in srgb, var(--v2) 60%, var(--v1)) 99%);
  }
  /* (light from within: glow in the dark needs little of the grooves' shade) */
  .vinyl[data-press='glow'] .grv {
    opacity: 0.6;
  }
  /* the halo: a thin light close round the record in its own colours, gone almost at once; it breathes while it plays */
  .halo {
    --reach: 8%;
    --edge: 85.6%;
    --much: 0.6;
    position: absolute;
    inset: calc(-1 * var(--reach));
    border-radius: 50%;
    pointer-events: none;
    /* (lighter than the record's main colour, which a dark room is already full of; the colour itself on a light one) */
    --lit: 60%;
    --hc: color-mix(in srgb, var(--v2) var(--lit), var(--v1));
    background: conic-gradient(from 20deg, var(--hc), color-mix(in srgb, var(--hc) 70%, var(--v2)) 22%, var(--hc) 45%, color-mix(in srgb, var(--hc) 72%, var(--v1)) 68%, var(--hc));
    -webkit-mask: var(--fade);
    mask: var(--fade);
    --fade: radial-gradient(
      circle closest-side,
      transparent calc(var(--edge) - 1%),
      #000 var(--edge),
      rgba(0, 0, 0, 0.5) calc(var(--edge) + (100% - var(--edge)) * 0.12),
      rgba(0, 0, 0, 0.24) calc(var(--edge) + (100% - var(--edge)) * 0.32),
      rgba(0, 0, 0, 0.08) calc(var(--edge) + (100% - var(--edge)) * 0.6),
      transparent 100%
    );
    opacity: var(--much);
  }
  :global(:root[data-ground='light']) .halo {
    --lit: 0%;
  }
  .halo[data-halo='strong'] {
    --reach: 11%;
    --edge: 81.2%;
    --much: 0.85;
  }
  .on .halo {
    animation: breathe 5s ease-in-out infinite alternate;
  }
  /* (a small one's glow in steps too, a hundredth at a time) */
  @container (max-width: 100px) {
    .on .halo {
      animation-timing-function: steps(25);
    }
  }
  @keyframes breathe {
    from {
      opacity: calc(var(--much) * 0.72);
    }
    to {
      opacity: var(--much);
    }
  }
  /* reduced motion: the record stands still */
  @media (prefers-reduced-motion: reduce) {
    .turn,
    .heavy.on .sheen,
    .on .halo {
      animation: none;
    }
  }
</style>
