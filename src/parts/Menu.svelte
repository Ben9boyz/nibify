<script lang="ts" module>
  import type { IconName } from '../lib/icons';

  export interface MenuEntry {
    label: string;
    icon?: IconName;
    /** a tick before it (the device playing now) */
    checked?: boolean;
    /** one of several to have or leave out: the menu stays open as it's pressed */
    stays?: boolean;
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
  import { searchable, wordsOf } from '../lib/finds';
  import Icon from './Icon.svelte';

  let {
    title,
    entries,
    anchor,
    empty = 'Nothing here yet',
    find,
    make,
    onclose,
  }: {
    title: string;
    entries: MenuEntry[];
    anchor: HTMLElement | null;
    empty?: string;
    /** a long one gets a field to type in, which says this */
    find?: string;
    /** what's typed, when nothing is called just that, can be made: this makes the entry for it */
    make?: (name: string) => MenuEntry;
    onclose: () => void;
  } = $props();

  const FEW = 9;
  let typed = $state('');
  const long = $derived(!!find && (!!make || entries.length > FEW));
  const words = $derived(wordsOf(typed));
  const found = $derived(long && words.length ? entries.filter((e) => words.every((w) => searchable(e.label).includes(w))) : entries);
  const name = $derived(typed.trim());
  const called = (s: string) => searchable(s).split('\n')[0];
  const shown = $derived(make && name && !entries.some((e) => called(e.label) === called(name)) ? [...found, make(name)] : found);

  let box = $state<HTMLElement>();
  let left = $state(8);
  let top = $state(8);

  // under the button that opened it, but inside the window; then focus on the first entry
  $effect(() => {
    void entries.length;
    if (!box) return;
    const r = anchor?.getBoundingClientRect();
    const [width, height] = [box.offsetWidth, box.offsetHeight];
    // (it keeps its size as fewer are found: opened upwards, it would let go of its button)
    if (long) box.style.minHeight = `${height}px`;
    left = Math.max(8, Math.min((r ? r.left + r.width / 2 : 8) - width / 2, innerWidth - width - 8));
    const below = r ? r.bottom + 6 : 8;
    top = below + height > innerHeight - 8 && r ? Math.max(8, r.top - height - 6) : below;
    void tick().then(() => box?.querySelector<HTMLElement>('input, [role^="menuitem"]')?.focus({ preventScroll: true }));
  });

  // (the button is taken first: closing unmounts the menu, and its props go with it)
  function close(): void {
    const back = anchor;
    onclose();
    back?.focus();
  }

  function choose(e: MenuEntry): void {
    const run = e.run;
    if (!e.stays) close();
    void run();
  }

  function onkeydown(e: KeyboardEvent): void {
    const typing = e.target instanceof HTMLInputElement;
    const items = [...(box?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const to = (i: number): void => {
      e.preventDefault();
      items[(i + items.length) % items.length]?.focus();
    };
    if (e.key === 'ArrowDown') to(at + 1);
    else if (e.key === 'ArrowUp') to(at < 0 ? -1 : at - 1);
    else if (typing && e.key === 'Enter' && shown[0]) {
      e.preventDefault();
      choose(shown[0]);
    } else if (typing && (e.key === 'Home' || e.key === 'End')) return;
    else if (e.key === 'Home') to(0);
    else if (e.key === 'End') to(items.length - 1);
    else if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  }

  /** one entry is lit, not the one the arrows are at and the one under the mouse; what's being typed keeps the focus */
  const pointed = (e: PointerEvent) => long || (e.currentTarget as HTMLElement).focus({ preventScroll: true });
  function onpointerdown(e: PointerEvent): void {
    const t = e.target as Node;
    const a = anchor;
    if (box && !box.contains(t) && !a?.contains(t)) onclose();
  }
</script>

<svelte:window {onpointerdown} onresize={onclose} />

<!-- the draft's .menu, .mh and hr -->
<div class="menu nib-own-menu" role="menu" aria-label={title} bind:this={box} style:left="{left}px" style:top="{top}px" tabindex="-1" {onkeydown}>
  <p class="mh">{title}</p>
  {#if long}<input type="text" bind:value={typed} placeholder={find} aria-label={find} autocomplete="off" spellcheck="false" />{/if}
  {#each shown as e, i (i)}
    {#if shown === entries ? e.separated : i > 0 && i === found.length}<hr />{/if}
    <button role={e.checked === undefined ? 'menuitem' : e.stays ? 'menuitemcheckbox' : 'menuitemradio'} aria-checked={e.checked} tabindex="-1" class:first={i === 0 && !!name} onclick={() => choose(e)} onpointerenter={pointed}>
      {#if e.icon}<Icon name={e.icon} size={16} />{/if}<span>{e.label}</span>{#if e.checked}<i class="on" aria-hidden="true"><Icon name="check" size={14} /></i>{/if}
    </button>
  {:else}
    <p class="mh none">{typed ? `Nothing called “${typed.trim()}”` : empty}</p>
  {/each}
</div>

<style>
  .menu {
    box-sizing: border-box;
    position: fixed;
    z-index: 78;
    width: 254px;
    /* (as Spotify's own drop-downs are dressed, theme/nibify.css .nib-menu) */
    background: var(--nib-menu-sheen, none), var(--nib-panel);
    border: 0;
    border-radius: var(--sk-row-r, 12px);
    padding: 6px;
    box-shadow:
      inset 0 0 0 1px var(--nib-line),
      0 16px 40px -12px color-mix(in srgb, var(--nib-shadow) 70%, transparent);
    /* the draft's pop, without the drop: it opens where it is placed, inside the window */
    animation: open 0.14s ease-out;
    transform-origin: top center;
    max-height: min(434px, calc(100% - 16px));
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
    border-radius: var(--sk-row-r, 8px);
    font: 600 14px 'Manrope', sans-serif;
    text-align: left;
    cursor: pointer;
  }
  /* (it stays put as the list under it scrolls) */
  input {
    position: sticky;
    top: 0;
    z-index: 1;
    box-sizing: border-box;
    width: 100%;
    height: 34px;
    margin-bottom: 4px;
    padding: 0 12px;
    border: 1px solid var(--nib-line);
    border-radius: var(--sk-row-r, 8px);
    background: var(--nib-panel);
    color: var(--nib-ink);
    font: 500 13px 'Manrope', sans-serif;
  }
  input::placeholder {
    color: var(--nib-muted);
    opacity: 1;
  }
  input:focus {
    outline: none;
    border-color: var(--nib-brass);
  }
  /* (what Enter takes, while you type) */
  input:focus ~ .first,
  button:hover,
  button:focus-visible {
    background: var(--nib-glass2);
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
    unicode-bidi: plaintext;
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
    unicode-bidi: plaintext;
  }
  .mh.none {
    font-weight: 500;
  }
</style>
