<!--
  An album's cover, large, as Spotify shows it when it's pressed on its own page: it grows out of where it was pressed, over
  the darkened window, and goes back there at a press, Esc or a scroll. Opened by lib/bigCover.ts.
-->
<script lang="ts">
  import { coverSizes, hugeCover } from '../lib/imageUrl';

  let { url, name, from, onclose }: { url: string; name: string; from: DOMRect; onclose: (by?: string) => void } = $props();

  let pop = $state<HTMLElement>();
  let leaving = $state(false);
  /** the finest copy there is, over the one already loaded once it's there */
  let fine = $state(false);
  const calm = matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const small = $derived(coverSizes(url) ? url.replace(/(ab67616d0000)(?:1e02|4851)/, '$1b273') : url);
  const huge = $derived(hugeCover(url));

  /** from its place on the page to the middle, or back */
  function glide(back: boolean): Promise<unknown> {
    if (!pop?.animate || calm || !from.width) return Promise.resolve();
    const to = pop.getBoundingClientRect();
    const there = { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})` };
    return pop.animate(back ? [{ transform: 'none' }, there] : [there, { transform: 'none' }], { duration: back ? 220 : 340, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)', fill: 'both' }).finished.catch(() => {});
  }
  /** a second press on the cover (songs are played with two) doesn't shut it as it comes, nor does a wheel still rolling */
  const EARLY_MS = 450;
  const came = performance.now();
  function close(by: string): void {
    if (leaving || (by !== 'a key' && performance.now() - came < EARLY_MS)) return;
    leaving = true;
    // (in a window out of sight nothing glides to its end)
    void Promise.race([glide(true), new Promise((r) => setTimeout(r, 300))]).then(() => onclose(by));
  }
  $effect(() => {
    const before = document.activeElement;
    void glide(false);
    pop?.focus({ preventScroll: true });
    // (its keys are its own: the record behind it stays open)
    const key = (e: KeyboardEvent) => {
      if (!['Escape', 'Enter', ' ', 'Tab'].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.key !== 'Tab') close('a key');
    };
    const wheel = () => close('the wheel');
    const resized = () => onclose('the window’s new size');
    addEventListener('keydown', key, true);
    addEventListener('wheel', wheel, { passive: true });
    addEventListener('resize', resized);
    return () => {
      removeEventListener('keydown', key, true);
      removeEventListener('wheel', wheel);
      removeEventListener('resize', resized);
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    };
  });
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (Esc, Enter and Space close it too) -->
<div class="veil" class:leaving onclick={() => close('a press')}>
  <div class="pop" role="dialog" aria-modal="true" aria-label="The cover of {name}, large. Press Escape to close" tabindex="-1" bind:this={pop}>
    <img src={small} alt="" draggable="false" />
    {#if huge}<img class="huge" class:fine src={huge} alt="" draggable="false" onload={() => (fine = true)} onerror={(e) => (e.currentTarget as Element).remove()} />{/if}
  </div>
</div>

<style>
  .veil {
    position: fixed;
    inset: 0;
    z-index: 2147483000;
    display: grid;
    place-items: center;
    /* fixed colour: dark in a light room too, as a cover is seen best */
    background: rgba(8, 6, 5, 0.82);
    animation: veil 0.24s ease-out;
    cursor: zoom-out;
    -webkit-app-region: no-drag;
  }
  .veil.leaving {
    opacity: 0;
    transition: opacity 0.22s ease-in;
  }
  @keyframes veil {
    from {
      background-color: transparent;
    }
  }
  .pop {
    position: relative;
    width: min(86vh, 86vw, 1200px);
    aspect-ratio: 1;
    border-radius: 6px;
    overflow: hidden;
    box-shadow: 0 30px 90px rgba(0, 0, 0, 0.6);
    transform-origin: 0 0;
    outline: none;
  }
  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .huge {
    opacity: 0;
    transition: opacity 0.2s;
  }
  .huge.fine {
    opacity: 1;
  }
  @media (prefers-reduced-motion: reduce) {
    .veil {
      animation: none;
    }
    .veil.leaving,
    .huge {
      transition: none;
    }
  }
</style>
