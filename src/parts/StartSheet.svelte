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
  import Sleeve from './Sleeve.svelte';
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
  const length = (ms: number) => {
    const min = Math.max(1, Math.round(ms / 60_000));
    return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`;
  };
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
    } else if (e.key === 'Enter' && box?.contains(e.target as Node) && !(e.target instanceof Element && e.target.closest('.seg, .skip, [data-m="close"]'))) {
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
        <span class="cv"><Sleeve image={open.image} title={open.name} record spinning={lockOnly} /></span>
        <div>
          <h3>{open.name}</h3>
          <p>{open.byline}</p>
          <p>{open.songs} {open.songs === 1 ? 'song' : 'songs'} · {length(open.totalMs)}</p>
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
        <p class="ol" id="sheet-lock">{lockOnly ? 'Stay with it for' : 'Lock'}</p>
        <div class="seg" role="group" aria-labelledby="sheet-lock">
          {#each locksFor(lockOnly, what) as [v, label, icon] (v)}
            <button type="button" aria-pressed={open.choice.lock === v} onclick={() => (open.choice.lock = v)}><Icon name={v === 'time' ? 'clock' : icon} size={16} />{label}</button>
          {/each}
        </div>
        <!-- (as tall whichever is picked, so nothing under it moves) -->
        <div class="more">
          {#if open.choice.lock === 'time'}
            <div class="seg mins" role="group" aria-label="For how long">
              {#each MINS as [v, label] (v)}
                <button type="button" aria-pressed={open.choice.mins === v} onclick={() => (open.choice.mins = v)}>{label}</button>
              {/each}
            </div>
          {:else}
            <p class="hint">{open.choice.lock === 'off' ? 'Skip and switch as you like.' : `Until its last song ends.`}</p>
          {/if}
        </div>
      </div>
      <button class="skip" type="button" role="switch" aria-checked={open.choice.skip} disabled={open.choice.lock === 'off'} onclick={() => (open.choice.skip = !open.choice.skip)}>
        <span><b>Let me skip inside the {what}</b><small>{open.choice.skip ? 'Skip and seek freely, but nothing else plays.' : 'No skipping. You can still queue what comes next.'}</small></span>
        <i aria-hidden="true"></i>
      </button>
      <div class="sh-foot">
        <span class="mem">{lockOnly ? '' : open.remembered ? 'Same as last time' : 'First time: these are the defaults'}</span>
        <button class="btn" type="button" data-m="close" onclick={closeSheet}>Not now</button>
        <button class="btn pri" type="button" onclick={() => void goSheet()}><Icon name={open.choice.lock === 'off' ? 'play' : 'lock'} size={15} />{lockOnly ? 'Lock it' : 'Start'}</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .modal {
    position: fixed;
    inset: 0;
    z-index: 9500;
    display: grid;
    place-items: center;
    /* fixed colour: the dim behind a pop-up, as nibify's was (no live blur: it drew the whole window again each frame) */
    background: rgba(5, 4, 3, 0.66);
    padding: 16px;
    font: 15px/1.5 'Manrope', system-ui, sans-serif;
    animation: dim 0.24s ease;
  }
  .sheet {
    display: flex;
    flex-direction: column;
    gap: 24px;
    width: min(500px, 100%);
    max-height: 100%;
    padding: 30px;
    overflow: auto;
    border-radius: 24px;
    background: var(--nib-raised);
    color: var(--nib-ink);
    /* fixed colour: a shadow */
    box-shadow:
      inset 0 0 0 1px var(--nib-line),
      0 40px 80px -20px rgba(0, 0, 0, 0.7);
    animation: pop 0.42s cubic-bezier(0.16, 1, 0.3, 1);
  }
  @keyframes dim {
    from {
      opacity: 0;
    }
  }
  @keyframes pop {
    from {
      opacity: 0;
      transform: translateY(18px) scale(0.97);
    }
  }
  .sheet :global(*) {
    box-sizing: border-box;
  }
  .sh-top {
    display: grid;
    grid-template-columns: 118px minmax(0, 1fr);
    gap: 52px;
    align-items: center;
  }
  .cv {
    display: block;
    --out: 0.32;
  }
  h3 {
    margin: 0 0 8px;
    font: 500 30px/1.05 'Fraunces', serif;
    letter-spacing: -0.02em;
    overflow-wrap: anywhere;
    text-wrap: balance;
  }
  .sh-top p {
    margin: 0;
    color: var(--nib-muted);
    font-size: 14px;
    font-variant-numeric: tabular-nums;
  }
  .ol {
    margin: 0 0 10px;
    font-weight: 700;
  }
  /* one choice out of a few: a track, the picked one raised on it */
  .seg {
    display: flex;
    gap: 3px;
    padding: 4px;
    border-radius: 14px;
    background: var(--nib-glass);
  }
  button {
    border: 0;
    background: none;
    color: inherit;
    font: 600 14px 'Manrope', sans-serif;
    cursor: pointer;
  }
  button:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
  .seg button {
    flex: 1 1 0;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 10px;
    border-radius: 11px;
    color: var(--nib-muted);
    white-space: nowrap;
    transition:
      background 0.18s,
      color 0.18s;
  }
  .seg button:hover {
    color: var(--nib-ink);
  }
  .seg button[aria-pressed='true'] {
    background: var(--nib-brass);
    color: var(--nib-on-brass);
  }
  .more {
    display: grid;
    align-items: center;
    min-height: 40px;
    margin-top: 8px;
  }
  .mins button {
    min-height: 32px;
    border-radius: 10px;
  }
  .mins button[aria-pressed='true'] {
    background: var(--nib-glass2);
    color: var(--nib-ink);
  }
  .hint {
    margin: 0;
    color: var(--nib-muted);
    font-size: 14px;
  }
  .skip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
    padding: 0;
    border-radius: 10px;
    text-align: left;
    transition: opacity 0.18s;
  }
  .skip:disabled {
    opacity: 0.35;
    cursor: default;
  }
  .skip b {
    display: block;
    font-weight: 700;
    font-size: 15px;
  }
  .skip small {
    color: var(--nib-muted);
    font-weight: 500;
    font-size: 14px;
  }
  .skip i {
    position: relative;
    flex: none;
    width: 46px;
    height: 28px;
    border-radius: 999px;
    background: var(--nib-glass2);
    transition: background 0.2s;
  }
  .skip i::after {
    content: '';
    position: absolute;
    top: 4px;
    left: 4px;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: var(--nib-ink);
    transition: transform 0.3s cubic-bezier(0.3, 1.4, 0.5, 1);
  }
  .skip[aria-checked='true'] i {
    background: var(--nib-brass);
  }
  .skip[aria-checked='true'] i::after {
    background: var(--nib-on-brass);
    transform: translateX(18px);
  }
  .sh-foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }
  .mem {
    flex: 1;
    min-width: 8em;
    font-size: 13px;
    color: var(--nib-muted);
  }
  .btn {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    min-height: 44px;
    padding: 0 18px;
    border-radius: 999px;
  }
  .btn:hover {
    background: var(--nib-glass);
  }
  .btn.pri {
    padding: 0 24px;
    background: var(--nib-brass);
    color: var(--nib-on-brass);
    transition: transform 0.25s cubic-bezier(0.3, 1.5, 0.5, 1);
  }
  .btn.pri:hover {
    transform: translateY(-1px);
  }
  .btn.pri:active {
    transform: scale(0.97);
  }
  @media (prefers-reduced-motion: reduce) {
    .modal,
    .sheet {
      animation: none;
    }
    .btn.pri,
    .skip i::after {
      transition: none;
    }
  }
</style>
