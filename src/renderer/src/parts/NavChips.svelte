<script lang="ts">
  // In a narrow window the sidebar folds away and the library shelves become a row of chips.
  import Icon, { type IconName } from './Icon.svelte'
  import { go, nav } from '../lib/nav.svelte'
  import { SHELVES, shelfOf, type Shelf } from '../lib/nav'

  let { onlogout }: { onlogout: () => void } = $props()

  const icons: Record<Shelf, IconName> = { records: 'crate', mixes: 'disc', artists: 'person' }
  const shelf = $derived(shelfOf(nav.view))
</script>

<nav class="chips" aria-label="Library">
  {#each SHELVES as s (s.kind)}
    <button class:on={shelf === s.kind} aria-current={shelf === s.kind ? 'page' : undefined} onclick={() => go({ kind: s.kind })}>
      <Icon name={icons[s.kind]} size={16} />
      {s.label}
    </button>
  {/each}
  <button class="out" onclick={onlogout}>Log out</button>
</nav>

<style>
  .chips {
    display: none;
  }
  @media (max-width: 720px) {
    .chips {
      display: flex;
      gap: 8px;
      overflow-x: auto;
      scrollbar-width: none;
      padding: 4px 0 12px;
      position: sticky;
      top: 0;
      z-index: 5;
      background: linear-gradient(var(--bg) 70%, transparent);
    }
    button {
      flex: none;
      display: flex;
      align-items: center;
      gap: 6px;
      border: 1px solid var(--line);
      border-radius: 999px;
      padding: 7px 14px;
      background: var(--card);
      cursor: pointer;
    }
    .out {
      margin-left: auto;
      background: none;
      color: var(--ink-2);
    }
    button.on {
      background: var(--paper);
      color: var(--paper-ink);
      border-color: var(--paper);
    }
  }
</style>
