<script lang="ts" module>
  import type { IconName } from '../lib/icons';

  export interface MenuEntry {
    label: string;
    icon?: IconName;
    /** a tick before it (the device playing now) */
    checked?: boolean;
    /** a separator line goes before it */
    separated?: boolean;
    run: () => void | Promise<void>;
  }
</script>

<script lang="ts">
  // Ported from nibify-old (src/renderer/src/parts/SongMenu.svelte): its look and its keys, as a small menu
  // that any of the sidebar's buttons can open (＋'s "Add to…", the devices). A real menu: arrow keys move,
  // Home/End jump, Esc or Tab closes and focus goes back to the button, and it always stays inside the window.
  // A click anywhere else closes it.
  import { tick } from 'svelte';
  import Icon from './Icon.svelte';

  let {
    title,
    entries,
    anchor,
    empty = 'Nothing here yet',
    onclose,
  }: { title: string; entries: MenuEntry[]; anchor: HTMLElement | null; empty?: string; onclose: () => void } = $props();

  let box = $state<HTMLElement>();
  let left = $state(8);
  let top = $state(8);

  // under the button that opened it, but inside the window; then focus on the first entry
  $effect(() => {
    void entries.length;
    if (!box) return;
    const r = anchor?.getBoundingClientRect();
    const [width, height] = [box.offsetWidth, box.offsetHeight];
    left = Math.max(8, Math.min((r ? r.left + r.width / 2 : 8) - width / 2, innerWidth - width - 8));
    const below = r ? r.bottom + 6 : 8;
    top = below + height > innerHeight - 8 && r ? Math.max(8, r.top - height - 6) : below;
    void tick().then(() => box?.querySelector<HTMLElement>('[role^="menuitem"]')?.focus());
  });

  // (the button is taken first: closing unmounts the menu, and its props go with it)
  function close(): void {
    const back = anchor;
    onclose();
    back?.focus();
  }

  function choose(e: MenuEntry): void {
    const run = e.run;
    close();
    void run();
  }

  function onkeydown(e: KeyboardEvent): void {
    const items = [...(box?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const to = (i: number): void => {
      e.preventDefault();
      items[(i + items.length) % items.length]?.focus();
    };
    if (e.key === 'ArrowDown') to(at + 1);
    else if (e.key === 'ArrowUp') to(at - 1);
    else if (e.key === 'Home') to(0);
    else if (e.key === 'End') to(items.length - 1);
    else if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  }

  function onpointerdown(e: PointerEvent): void {
    const t = e.target as Node;
    const a = anchor;
    if (box && !box.contains(t) && !a?.contains(t)) onclose();
  }
</script>

<svelte:window {onpointerdown} onresize={onclose} />

<!-- the draft's .menu, .mh and hr -->
<div class="menu" role="menu" aria-label={title} bind:this={box} style:left="{left}px" style:top="{top}px" tabindex="-1" {onkeydown}>
  <p class="mh">{title}</p>
  {#each entries as e, i (i)}
    {#if e.separated}<hr />{/if}
    <button role={e.checked === undefined ? 'menuitem' : 'menuitemradio'} aria-checked={e.checked} tabindex="-1" onclick={() => choose(e)}>
      {#if e.icon}<Icon name={e.icon} size={16} />{/if}<span>{e.label}</span>{#if e.checked}<i class="on" aria-hidden="true"><Icon name="check" size={14} /></i>{/if}
    </button>
  {:else}
    <p class="mh none">{empty}</p>
  {/each}
</div>

<style>
  .menu {
    position: fixed;
    z-index: 78;
    width: 240px;
    background: var(--nib-panel);
    border: 1px solid color-mix(in srgb, var(--nib-ink) 14%, transparent);
    border-radius: 12px;
    padding: 6px;
    box-shadow: 0 18px 40px -10px rgba(0, 0, 0, 0.75);
    /* the draft's pop, without the drop: it opens where it is placed, inside the window */
    animation: open 0.14s ease-out;
    transform-origin: top center;
    max-height: min(420px, calc(100% - 16px));
    overflow: auto;
    outline: none;
    color: var(--nib-ink);
    font-family: 'Manrope', system-ui, sans-serif;
    text-align: left;
  }
  button {
    display: flex;
    width: 100%;
    gap: 10px;
    align-items: center;
    border: 0;
    background: none;
    color: var(--nib-ink);
    padding: 9px 10px;
    border-radius: 8px;
    font: 600 14px 'Manrope', sans-serif;
    text-align: left;
    cursor: pointer;
  }
  button:hover,
  button:focus-visible {
    background: var(--nib-glass);
    outline: none;
  }
  button :global(svg) {
    flex: none;
  }
  button span {
    flex: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .on {
    color: var(--nib-brass);
    display: grid;
  }
  hr {
    border: 0;
    border-top: 1px solid var(--nib-line);
    margin: 4px 6px;
  }
  @keyframes open {
    from {
      transform: scale(0.98);
      opacity: 0;
    }
  }
  .mh {
    margin: 4px 10px 6px;
    font: 600 12px 'Manrope', sans-serif;
    color: var(--nib-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .mh.none {
    font-style: italic;
  }
</style>
