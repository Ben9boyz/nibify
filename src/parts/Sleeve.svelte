<script lang="ts">
  // Ported from nibify-old (src/renderer/src/parts/Sleeve.svelte); it also passes the record's label style on (#11).
  // A record in its sleeve, wherever one is drawn: the cover on the front and, with `record`, the record itself
  // (parts/Vinyl) behind it. `out` says how far the record is out of the sleeve, 0 (all the way in) to 1 (out beside
  // it), to the right; without it the sleeve reads `--out` from the page, so a hover rule can slide the record out.
  // A 45 (`size="45"`) is the same sleeve and record at 7-inch size: 7/12 of an LP's width, the LP's width being
  // `--lp` from the page (else the box's width).
  import type { ComponentProps } from 'svelte'
  import Cover from './Cover.svelte'
  import Vinyl from './Vinyl.svelte'
  import { SINGLE_SCALE, type DiscSize } from '../lib/discs'
  import type { Palette } from '../lib/palette'

  let {
    image,
    thumb = null,
    title,
    size = 'lp',
    record = false,
    out,
    spinning = false,
    label = '',
    palette,
    press,
    labelStyle,
  }: {
    image: string | null | undefined
    /** a small copy of the cover, for the record's colours */
    thumb?: string | null
    /** the record's name (its first letter stands in for a missing cover); with no cover and no name, an empty sleeve */
    title: string
    size?: DiscSize
    /** the record is in the sleeve (drawn behind the cover) */
    record?: boolean
    /** how far the record is out, 0–1 */
    out?: number
    /** the record turns (it's the one playing) */
    spinning?: boolean
    /** printed round the record's label */
    label?: string
    palette?: Palette
    /** the record's pressing (the record's own default when not given) */
    press?: ComponentProps<typeof Vinyl>['press']
    /** what the record's label shows (the record's own default when not given) */
    labelStyle?: ComponentProps<typeof Vinyl>['labelStyle']
  } = $props()
</script>

<span class="sleeve" data-size={size} class:holds={record} style:--out={out} style:--scale={size === '45' ? SINGLE_SCALE : 1}>
  {#if record}<span class="slot"><Vinyl image={image ?? null} {thumb} {title} {label} {palette} {spinning} {size} {press} {labelStyle} /></span>{/if}
  <span class="jacket">{#if image || title}<Cover src={image} {title} class="front" cors fades />{/if}</span>
</span>

<style>
  .sleeve {
    position: relative;
    display: block;
    /* an LP's width, or a 45's: SINGLE_SCALE of it */
    width: calc(var(--lp, 100%) * var(--scale));
  }
  /* the record, a little smaller than its sleeve, slid out to the right by `--out` of its width */
  .slot {
    position: absolute;
    inset: 3%;
    translate: calc(var(--out, 0) * 100%) 0;
    transition: translate 0.5s cubic-bezier(0.2, 0.8, 0.2, 1);
    animation: pullout 0.9s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  @keyframes pullout {
    from {
      translate: 0 0;
    }
  }
  .jacket {
    position: relative;
    /* (after the disc, so in front of it) */
    display: block;
    aspect-ratio: 1;
    /* (card, cut nearly square) */
    border-radius: 1.6%;
    overflow: hidden;
    container-type: inline-size;
    /* (an empty sleeve: no cover, no name) */
    background: #1d1916;
    box-shadow:
      -6px 0 14px -6px rgba(0, 0, 0, 0.8),
      0 10px 24px -10px rgba(0, 0, 0, 0.7);
  }
  /* with the record out, the sleeve's edge throws a shadow onto it */
  .holds .jacket {
    box-shadow:
      6px 0 12px -4px rgba(0, 0, 0, 0.7),
      0 10px 24px -10px rgba(0, 0, 0, 0.7);
  }
  /* printed card, not a flat picture: light falling across it, its lit top and left edges, the fold of its spine, and the
     dark mouth on the right that the record comes out of */
  .jacket::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    pointer-events: none;
    background:
      linear-gradient(90deg, rgba(0, 0, 0, 0.2), rgba(255, 255, 255, 0.16) 0.8%, rgba(0, 0, 0, 0.12) 1.7%, transparent 3%, transparent 98.6%, rgba(0, 0, 0, 0.22)),
      linear-gradient(118deg, rgba(255, 255, 255, 0.13), rgba(255, 255, 255, 0.03) 32%, transparent 46%, rgba(0, 0, 0, 0.09));
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.2),
      inset 0 -1px 0 rgba(0, 0, 0, 0.24);
  }
  .jacket :global(.front) {
    width: 100%;
    height: 100%;
    object-fit: cover;
    font-size: 40cqi;
  }
  @media (prefers-reduced-motion: reduce) {
    .slot {
      transition: none;
      animation: none;
    }
  }
</style>
