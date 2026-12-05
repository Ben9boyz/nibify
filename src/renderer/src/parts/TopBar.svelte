<script lang="ts">
  import Icon from './Icon.svelte'
  import { back, forward, go, nav } from '../lib/nav.svelte'
  import { search, searchBox, searchNow, setQuery } from '../lib/search.svelte'

  const isMac = navigator.platform.toLowerCase().includes('mac')

  function onkeydown(e: KeyboardEvent): void {
    if (e.key === 'Enter') {
      e.preventDefault()
      searchNow()
    } else if (e.key === 'Escape' && e.currentTarget instanceof HTMLInputElement) e.currentTarget.blur()
  }
</script>

<header class="top">
  <div class="arrows" class:mac={isMac}>
    <button class="round" onclick={back} disabled={!nav.canBack} aria-label="Back" title="Back"><Icon name="back" /></button>
    <button class="round" onclick={forward} disabled={!nav.canForward} aria-label="Forward" title="Forward"><Icon name="forward" /></button>
  </div>
  <label class="search sbox">
    <Icon name="search" />
    <span class="visually-hidden">Search</span>
    <input
      type="search"
      placeholder="What do you want to play?"
      aria-label="Search all of Spotify"
      autocomplete="off"
      spellcheck="false"
      value={search.query}
      oninput={(e) => setQuery(e.currentTarget.value)}
      onfocus={() => nav.view.kind !== 'search' && go({ kind: 'search' })}
      {onkeydown}
      {@attach searchBox}
    />
    <kbd>{isMac ? '⌘' : 'Ctrl'} K</kbd>
  </label>
</header>

<style>
  .top {
    grid-area: top;
    display: grid;
    grid-template-columns: auto minmax(0, 520px) 1fr;
    align-items: center;
    gap: 16px;
    padding: 10px 16px;
    -webkit-app-region: drag;
  }
  .arrows {
    display: flex;
    gap: 6px;
  }
  /* room for the Mac's window buttons */
  .arrows.mac {
    padding-left: 72px;
  }
  .round,
  .search {
    -webkit-app-region: no-drag;
  }
  .round {
    width: 34px;
    height: 34px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    border: 0;
    background: #00000040;
    cursor: pointer;
  }
  .round:hover:not(:disabled) {
    background: #00000070;
  }
  .round:disabled {
    opacity: 0.35;
    cursor: default;
  }
  .search {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 44px;
    padding: 0 10px 0 16px;
    border-radius: 999px;
    background: #ffffff0d;
    border: 1px solid #ffffff10;
    color: var(--ink-3);
  }
  .search input {
    flex: 1;
    min-width: 0;
    background: none;
    border: 0;
    font: inherit;
    color: var(--ink);
  }
  .search input::placeholder {
    color: var(--ink-3);
  }
  .search input::-webkit-search-cancel-button {
    filter: invert(0.7);
  }
  .search input:focus {
    outline: none;
  }
  .search:focus-within {
    border-color: color-mix(in srgb, var(--cream, var(--paper)) 60%, transparent);
    background: var(--glass2, #ffffff1f);
  }
  kbd {
    font: 11px/1 var(--sans);
    padding: 4px 6px;
    border: 1px solid var(--line);
    border-radius: 5px;
    color: var(--ink-3);
  }
  @media (max-width: 720px) {
    .top {
      grid-template-columns: auto minmax(0, 1fr);
      gap: 10px;
      padding: 10px 16px 6px;
    }
    kbd {
      display: none;
    }
  }
</style>
