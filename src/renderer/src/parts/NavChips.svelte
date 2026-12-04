<script lang="ts">
  // In a narrow window the sidebar folds away and the library shelves become a row of chips.
  import Icon, { type IconName } from './Icon.svelte'
  import { go, nav } from '../lib/nav.svelte'

  const shelves: { kind: 'records' | 'mixes' | 'artists'; label: string; icon: IconName }[] = [
    { kind: 'records', label: 'Records', icon: 'crate' },
    { kind: 'mixes', label: 'Mixes', icon: 'disc' },
    { kind: 'artists', label: 'Artists', icon: 'person' },
  ]
  const shelf = $derived(nav.view.kind === 'album' ? 'records' : nav.view.kind)
</script>

<nav class="chips" aria-label="Library">
  {#each shelves as s (s.kind)}
    <button class:on={shelf === s.kind} aria-current={shelf === s.kind ? 'page' : undefined} onclick={() => go({ kind: s.kind })}>
      <Icon name={s.icon} size={16} />
      {s.label}
    </button>
  {/each}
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
    button.on {
      background: var(--paper);
      color: var(--paper-ink);
      border-color: var(--paper);
    }
  }
</style>
