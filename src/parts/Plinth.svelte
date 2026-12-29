<!--
  The turntable's body under the platter, in what it's made of (Settings → Turntable → Base): Turntable.svelte's, and the
  small ones there to pick from. It fills its box.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Deck } from '../lib/settings.svelte';

  let { deck, small = false, children }: { deck: Exclude<Deck, 'none'>; small?: boolean; children?: Snippet } = $props();
</script>

<div class="body" class:small data-deck={deck} aria-hidden="true">{@render children?.()}</div>

<style>
  /* (fixed colours: a record player keeps its own; only the one in the album's colours takes the room's) */
  .body {
    position: absolute;
    inset: 0;
    border-radius: 12px;
    /* (the platter's metal, under its mat, is still on this) */
    isolation: isolate;
    /* fixed colour: light and shade on it (lit along its top edge; its front seen as a darker lip below) */
    --lit: rgba(255, 255, 255, 0.22);
    --lip: rgba(0, 0, 0, 0.42);
    /* fixed colour: what's painted on it */
    --paint: rgba(255, 255, 255, 0.4);
    --gloss: linear-gradient(112deg, transparent 46%, rgba(255, 255, 255, 0.075) 58%, rgba(255, 255, 255, 0.025) 71%, transparent 71.4%);
    box-shadow:
      0 34px 54px -22px rgba(0, 0, 0, 0.6),
      0 12px 20px -8px rgba(0, 0, 0, 0.42),
      inset 0 1.5px 0 var(--lit),
      inset 1px 0 0 rgba(255, 255, 255, 0.07),
      inset -1px 0 0 rgba(0, 0, 0, 0.2),
      inset 0 -5px 0 -1px var(--lip),
      inset 0 -6px 0 -1px rgba(255, 255, 255, 0.09);
  }
  .small {
    border-radius: 7px;
    box-shadow:
      0 4px 8px -3px rgba(0, 0, 0, 0.55),
      inset 0 1px 0 var(--lit),
      inset 0 -2px 0 var(--lip);
  }
  .body[data-deck='wood'] {
    /* fixed colour: walnut, oiled: its grain in three widths, darker toward the edges */
    background:
      radial-gradient(120% 90% at 30% 10%, rgba(255, 214, 160, 0.2), transparent 60%),
      repeating-linear-gradient(91.5deg, transparent 0 3px, rgba(40, 16, 2, 0.13) 3.6px 4.2px, transparent 5px 8px),
      repeating-linear-gradient(88.6deg, transparent 0 17px, rgba(30, 12, 2, 0.2) 21px, transparent 24px 41px),
      repeating-linear-gradient(90.6deg, transparent 0 61px, rgba(255, 205, 150, 0.09) 74px, rgba(25, 9, 1, 0.2) 92px, transparent 104px 131px),
      linear-gradient(100deg, #5a3218, #85532d 30%, #724421 55%, #8a5830 74%, #512c14);
  }
  .body[data-deck='oak'] {
    /* fixed colour: pale oak, soaped: a straight close grain */
    --lit: rgba(255, 255, 255, 0.7);
    --lip: rgba(80, 48, 18, 0.34);
    --paint: rgba(60, 36, 14, 0.55);
    background:
      radial-gradient(120% 90% at 28% 8%, rgba(255, 250, 235, 0.42), transparent 60%),
      repeating-linear-gradient(90.8deg, transparent 0 2.4px, rgba(120, 76, 30, 0.12) 3px 3.4px, transparent 4.2px 6px),
      repeating-linear-gradient(89.2deg, transparent 0 23px, rgba(126, 80, 34, 0.17) 27px, transparent 30px 47px),
      repeating-linear-gradient(90.4deg, transparent 0 71px, rgba(255, 244, 214, 0.24) 88px, rgba(120, 74, 28, 0.13) 101px, transparent 112px 139px),
      linear-gradient(98deg, #c39a66, #dcb987 32%, #cfa873 57%, #dfbe8e 76%, #bb9059);
  }
  .body[data-deck='rosewood'] {
    /* fixed colour: rosewood under lacquer: black figure in deep red, a window's light across it */
    background:
      var(--gloss),
      radial-gradient(130% 80% at 26% 6%, rgba(255, 150, 110, 0.18), transparent 58%),
      repeating-linear-gradient(92.6deg, transparent 0 7px, rgba(14, 2, 2, 0.34) 9px 10px, transparent 13px 19px),
      repeating-linear-gradient(87.8deg, transparent 0 29px, rgba(10, 1, 2, 0.42) 36px, transparent 43px 67px),
      linear-gradient(97deg, #33100e, #5f231a 28%, #47170f 52%, #6a2a1e 73%, #2b0c0b);
  }
  .body[data-deck='black'] {
    /* fixed colour: black lacquer, a window's light lying across it */
    background:
      var(--gloss),
      linear-gradient(140deg, #35312e, #171513 52%, #242120);
  }
  .body[data-deck='white'] {
    /* fixed colour: white lacquer */
    --lit: rgba(255, 255, 255, 0.95);
    --lip: rgba(70, 55, 40, 0.26);
    --paint: rgba(50, 40, 30, 0.5);
    background:
      linear-gradient(112deg, transparent 46%, rgba(255, 255, 255, 0.5) 58%, rgba(255, 255, 255, 0.18) 71%, transparent 71.4%),
      linear-gradient(140deg, #f6f3ee, #ddd7ce 58%, #ece8e1);
  }
  .body[data-deck='steel'] {
    /* fixed colour: aluminium, brushed along its length */
    --lit: rgba(255, 255, 255, 0.85);
    --lip: rgba(25, 27, 30, 0.42);
    --paint: rgba(30, 32, 35, 0.6);
    background:
      repeating-linear-gradient(0deg, transparent 0 1px, rgba(255, 255, 255, 0.11) 1.4px, transparent 2px 3px, rgba(20, 22, 26, 0.07) 3.6px, transparent 4.3px 5px),
      linear-gradient(104deg, #8f9296, #c9cbcd 22%, #a5a8ab 41%, #dddedf 60%, #9da0a4 82%, #b9bbbe);
  }
  .body[data-deck='acrylic'] {
    /* fixed colour: a slab of smoked acrylic: what's behind shows through, its cut edges lit */
    --lit: rgba(255, 255, 255, 0.5);
    --lip: rgba(255, 255, 255, 0.13);
    background:
      var(--gloss),
      linear-gradient(140deg, rgba(58, 56, 60, 0.5), rgba(16, 15, 18, 0.62) 55%, rgba(44, 42, 46, 0.52));
  }
  .body[data-deck='album'] {
    /* fixed colour: only the light on it; the lacquer itself is the album's colour */
    --lit: rgba(255, 255, 255, 0.4);
    background:
      linear-gradient(112deg, transparent 46%, rgba(255, 255, 255, 0.16) 58%, rgba(255, 255, 255, 0.06) 71%, transparent 71.4%),
      linear-gradient(140deg, color-mix(in oklab, var(--nib-amb) 74%, #1a1512), color-mix(in oklab, var(--nib-amb) 48%, #120e0c) 55%, color-mix(in oklab, var(--nib-amb) 62%, #17120f));
  }
</style>
