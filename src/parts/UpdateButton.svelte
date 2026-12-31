<!--
  "Update nibify" in the top bar, there only while main has something newer (lib/update). It says what's new, and one more
  press updates: Spotify closes for it, so never at the first press.
-->
<script lang="ts">
  import { tryTo } from '../lib/say';
  import { update, UPDATE_LINK, updateCommand } from '../lib/update.svelte';
  import type { SpotifyAdapter } from '../spotify/adapter';
  import Icon from './Icon.svelte';

  let { spotify, go = (link: string) => void window.open(link) }: { spotify: SpotifyAdapter; /** hands the link to the computer */ go?: (link: string) => void } = $props();

  const MOST = 5;
  const mac = !/win/i.test(navigator.platform);
  let open = $state(false);
  let begun = $state(false);
  let button = $state<HTMLButtonElement>();
  let box = $state<HTMLElement>();
  let place = $state.raw({ top: 0, right: 0 });
  const command = updateCommand(__NIB_HOME__, mac);

  function toggle(): void {
    const r = button!.getBoundingClientRect();
    place = { top: r.bottom + 10, right: Math.max(12, innerWidth - r.right) };
    begun = false;
    open = !open;
  }
  function begin(): void {
    begun = true;
    void tryTo('copy the command', spotify.copy(command));
    go(UPDATE_LINK);
  }
  /** out of the top bar, which cuts off what hangs out of it */
  const onTop = (el: HTMLElement) => {
    document.body.append(el);
    el.querySelector<HTMLElement>('.now')?.focus();
    return () => el.remove();
  };
</script>

<svelte:window
  onkeydowncapture={(e) => {
    if (!open || e.key !== 'Escape') return;
    e.stopPropagation();
    open = false;
    button?.focus();
  }}
  onpointerdowncapture={(e) => {
    if (open && !box?.contains(e.target as Node) && !button?.contains(e.target as Node)) open = false;
  }}
  onresize={() => (open = false)}
/>

{#if update.news.length}
  <button class="update" type="button" bind:this={button} aria-expanded={open} aria-haspopup="dialog" onclick={toggle}><Icon name="update" size={17} />Update nibify</button>
  {#if open}
    <div class="new" role="dialog" aria-label="Update nibify" bind:this={box} style:top="{place.top}px" style:right="{place.right}px" {@attach onTop}>
      {#if begun}
        <h3>Updating</h3>
        <p>A {mac ? 'Terminal' : 'PowerShell'} window does the rest. Spotify closes and opens again by itself.</p>
        <p class="else">No window? Open {mac ? 'Terminal' : 'PowerShell'}, paste and press Enter. The command is already copied.</p>
      {:else}
        <h3>What’s new</h3>
        <ul>
          {#each update.news.slice(0, MOST) as one, i (i)}<li>{one}</li>{/each}
        </ul>
        {#if update.news.length > MOST}<p>And {update.news.length - MOST} more.</p>{/if}
        <button class="now" type="button" onclick={begin}><Icon name="update" size={17} />Update now</button>
        <p class="else">Spotify closes and opens again, so the music stops for a moment.</p>
      {/if}
    </div>
  {/if}
{/if}

<style>
  .update,
  .now {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    height: 40px;
    padding: 0 17px 0 13px;
    border: 0;
    border-radius: 999px;
    background: var(--nib-brass);
    color: var(--nib-on-brass);
    font: 700 13px/1 'Manrope', sans-serif;
    white-space: nowrap;
    cursor: pointer;
    transition: filter 0.2s;
  }
  .update:hover,
  .now:hover {
    filter: brightness(1.08);
  }
  .new {
    position: fixed;
    z-index: 9200;
    box-sizing: border-box;
    width: min(360px, calc(100vw - 24px));
    padding: 18px 20px;
    border-radius: var(--sk-panel-r, 14px);
    background: var(--nib-panel);
    color: var(--nib-ink);
    box-shadow:
      0 0 0 1px var(--nib-line),
      0 24px 60px -20px rgba(0, 0, 0, 0.6);
    font: 14px/1.45 'Manrope', sans-serif;
    -webkit-app-region: no-drag;
    animation: come 0.2s ease-out;
  }
  h3 {
    margin: 0 0 8px;
    font: var(--sk-weight, 500) 19px/1.25 var(--nib-display, 'Fraunces'), serif;
  }
  ul {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0 0 0 16px;
    list-style: disc;
  }
  p {
    margin: 8px 0 0;
  }
  .now {
    width: 100%;
    margin-top: 16px;
  }
  .else {
    color: var(--nib-muted);
    font-size: 13px;
  }
  @keyframes come {
    from {
      opacity: 0;
      translate: 0 -6px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .new {
      animation: none;
    }
  }
</style>
