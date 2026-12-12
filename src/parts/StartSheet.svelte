<!--
  Intentional listening's start question, as a pop-up (#7): ported from nibify-old (parts/StartSheet.svelte, the
  draft's .modal and .sheet). Pressing play on an album in Intentional asks first: how to hear it (in order or
  shuffled) and whether to lock it (no lock, the whole album, or for a while); Start plays it so. When an album
  started without asking (a button the guard didn't catch), it asks the lock half alone, the record playing on.
  Enter starts, Esc or a click outside is Not now. The rules are in lib/lock.ts, the asking in lib/lock.svelte.ts.
  Shown only while Tune the room → Lock is asked says As you press play.
-->
<script lang="ts">
  import { tick } from 'svelte';
  import Icon from './Icon.svelte';
  import Cover from './Cover.svelte';
  import { closeSheet, goSheet, locks } from '../lib/lock.svelte';
  import type { LockChoice, Minutes, Order } from '../lib/lock';
  import type { IconName } from '../lib/icons';

  let box = $state<HTMLElement>();
  let before: Element | null = null;
  const open = $derived(locks.sheet);

  $effect(() => {
    if (!open) return;
    before = document.activeElement;
    void tick().then(() => box?.querySelector<HTMLElement>('.btn.pri')?.focus());
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus();
    };
  });

  const ORDERS: [Order, string, IconName][] = [
    ['inorder', 'In order', 'order'],
    ['shuffle', 'Shuffle', 'shuffle'],
  ];
  const MINS: [Minutes, string][] = [
    [15, '15 min'],
    [30, '30 min'],
    [45, '45 min'],
    [60, '1 hour'],
  ];
  // (the lock half alone, about locking what plays, has no "No lock": "Lock it" would do nothing)
  const locksFor = (lockOnly: boolean, what: string): [LockChoice, string, IconName][] => [
    ...(lockOnly ? [] : [['off', 'No lock', 'open'] as [LockChoice, string, IconName]]),
    ['album', `Whole ${what}`, 'lock'],
    ['time', 'For a while', 'lock'],
  ];

  function onkeydown(e: KeyboardEvent): void {
    if (!open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeSheet();
    } else if (e.key === 'Enter' && box?.contains(e.target as Node) && !(e.target instanceof Element && e.target.closest('.seg, [data-m="close"]'))) {
      e.preventDefault();
      void goSheet();
    } else if (e.key === 'Tab' && box) {
      // (the sheet keeps the focus while it is open)
      const stops = [...box.querySelectorAll<HTMLElement>('button')];
      const first = stops[0];
      const lastStop = stops.at(-1);
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        lastStop?.focus();
      } else if (!e.shiftKey && document.activeElement === lastStop) {
        e.preventDefault();
        first?.focus();
      }
    }
  }
</script>

<svelte:window onkeydowncapture={onkeydown} />

{#if open}
  {@const lockOnly = open.mode === 'lock'}
  {@const what = open.source === 'playlist' ? 'playlist' : 'album'}
  <!-- (a click on the dimmed room around the sheet closes it; Esc does the same from the keyboard) -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="modal" onclick={(e) => e.target === e.currentTarget && closeSheet()}>
    <div class="sheet" role="dialog" aria-modal="true" aria-label="{lockOnly ? 'Lock' : 'Start'} {open.name}" bind:this={box}>
      <div class="sh-top">
        <span class="cv"><Cover src={open.image} title={open.name} /></span>
        <div>
          <div class="k">{lockOnly ? 'Lock what is playing' : 'Album'}</div>
          <h3>{open.name}</h3>
          <p>{open.byline} · {open.songs} tracks · {Math.round(open.totalMs / 60_000)} min</p>
        </div>
      </div>
      {#if !lockOnly}
        <div>
          <p class="ol" id="sheet-order">How do you want to hear it?</p>
          <div class="seg" role="group" aria-labelledby="sheet-order">
            {#each ORDERS as [v, label, icon] (v)}
              <button type="button" aria-pressed={open.choice.order === v} onclick={() => (open.choice.order = v)}><Icon name={icon} size={16} />{label}</button>
            {/each}
          </div>
        </div>
      {/if}
      <div>
        <p class="ol" id="sheet-lock">Lock</p>
        <div class="seg" role="group" aria-labelledby="sheet-lock">
          {#each locksFor(lockOnly, what) as [v, label, icon] (v)}
            <button type="button" aria-pressed={open.choice.lock === v} onclick={() => (open.choice.lock = v)}><Icon name={icon} size={16} />{label}</button>
          {/each}
        </div>
        {#if open.choice.lock === 'time'}
          <div class="seg mins" role="group" aria-label="For how long">
            {#each MINS as [v, label] (v)}
              <button type="button" aria-pressed={open.choice.mins === v} onclick={() => (open.choice.mins = v)}>{label}</button>
            {/each}
          </div>
        {/if}
        {#if open.choice.lock !== 'off'}
          <p class="ol sk" id="sheet-skip">Skipping</p>
          <div class="seg mins" role="group" aria-labelledby="sheet-skip">
            <button type="button" aria-pressed={!open.choice.skip} onclick={() => (open.choice.skip = false)}>Not allowed</button>
            <button type="button" aria-pressed={open.choice.skip} onclick={() => (open.choice.skip = true)}>Allowed, inside the {what}</button>
          </div>
        {/if}
        <p class="hint">
          {#if open.choice.lock === 'off'}Skip and switch freely.{:else if open.choice.skip}No switching to anything else. Skip and seek inside the {what} as you like; you can still queue what comes next.{:else}No skipping, no switching. You can still browse and queue what comes next.{/if}
        </p>
      </div>
      <div class="sh-foot">
        <span class="mem">{lockOnly ? '' : open.remembered ? 'Same as last time' : 'First time: these are the defaults'}</span>
        <button class="btn" type="button" data-m="close" onclick={closeSheet}>Not now</button>
        <button class="btn pri" type="button" onclick={() => void goSheet()}>{lockOnly ? 'Lock it' : 'Start'} <kbd>Enter</kbd></button>
      </div>
    </div>
  </div>
{/if}

<style>
  /* the draft's popup: .modal, .sheet, .sh-top, .ol, .seg, .mins, .hint, .sh-foot and .mem, on nibify's room tokens */
  .modal {
    position: fixed;
    inset: 0;
    z-index: 9500;
    display: grid;
    place-items: center;
    /* fixed colour: the dim behind a pop-up, as nibify's was */
    background: rgba(5, 4, 3, 0.55);
    padding: 16px;
    backdrop-filter: blur(6px);
    font: 16px/1.5 'Manrope', system-ui, sans-serif;
  }
  .sheet {
    width: min(470px, 100%);
    background: var(--nib-raised);
    color: var(--nib-ink);
    border: 1px solid var(--nib-line);
    border-radius: 20px;
    padding: 22px;
    /* fixed colour: a shadow */
    box-shadow: 0 30px 60px rgba(0, 0, 0, 0.6);
    display: flex;
    flex-direction: column;
    gap: 18px;
    max-height: 100%;
    overflow: auto;
    animation: pop 0.22s ease-out;
  }
  @keyframes pop {
    from {
      opacity: 0;
      transform: translateY(8px) scale(0.98);
    }
  }
  .sheet :global(*) {
    box-sizing: border-box;
  }
  .sh-top {
    display: grid;
    grid-template-columns: 84px minmax(0, 1fr);
    gap: 16px;
    align-items: center;
  }
  .cv {
    display: block;
    aspect-ratio: 1;
    border-radius: 6px;
    overflow: hidden;
    /* fixed colour: a shadow */
    box-shadow: 0 10px 24px -10px rgba(0, 0, 0, 0.7);
  }
  .cv :global(.cover) {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    font-size: 34px;
  }
  .k {
    font-size: 14px;
    color: var(--nib-muted);
  }
  .sh-top h3 {
    font: 500 26px/1.05 'Fraunces', serif;
    margin: 2px 0 4px;
  }
  .sh-top p {
    margin: 0;
    color: var(--nib-muted);
    font-size: 14px;
  }
  .ol {
    font: 600 15px 'Manrope', sans-serif;
    margin: 0 0 8px;
  }
  .seg {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .seg button,
  .btn {
    border: 1px solid var(--nib-line);
    background: var(--nib-glass);
    color: var(--nib-ink);
    border-radius: 12px;
    font: 600 15px 'Manrope', sans-serif;
    cursor: pointer;
  }
  .seg button {
    flex: 1 1 auto;
    padding: 11px 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    white-space: nowrap;
  }
  .seg button[aria-pressed='true'] {
    border-color: var(--nib-brass);
    background: color-mix(in srgb, var(--nib-brass) 18%, transparent);
  }
  .mins {
    margin-top: 8px;
  }
  .ol.sk {
    margin-top: 14px;
  }
  .mins button {
    flex: 1 1 0;
    padding: 8px;
  }
  .hint {
    margin: 8px 0 0;
    font-size: 14px;
    color: var(--nib-muted);
  }
  .sh-foot {
    display: flex;
    gap: 10px;
    align-items: center;
    flex-wrap: wrap;
    border-top: 1px solid var(--nib-line);
    padding-top: 16px;
  }
  .sh-foot .mem {
    flex: 1;
    font-size: 13px;
    color: var(--nib-muted);
    min-width: 9em;
  }
  .btn {
    padding: 10px 16px;
  }
  .btn.pri {
    border-color: var(--nib-brass);
    background: var(--nib-brass);
    color: var(--nib-on-brass);
  }
  kbd {
    font: 600 11px 'Manrope', sans-serif;
    opacity: 0.7;
    margin-left: 4px;
  }
  @media (prefers-reduced-motion: reduce) {
    .sheet {
      animation: none;
    }
  }
</style>
