<script lang="ts">
  import type { Account } from '@shared/types'
  import Icon from './Icon.svelte'
  import Eq from './Eq.svelte'
  import Cover from './Cover.svelte'
  import { go, nav } from '../lib/nav.svelte'
  import { SHELVES, shelfOf } from '../lib/nav'
  import { library } from '../lib/library.svelte'
  import { newMix } from '../lib/mixes.svelte'
  import { drag, dragRecord, mixDropTarget } from '../lib/drag.svelte'
  import { player } from '../lib/player.svelte'
  import { focusSearch } from '../lib/search.svelte'

  let { account, onlogout }: { account: Account; onlogout: () => void } = $props()

  const shelf = $derived(shelfOf(nav.view))
</script>

<aside class="side" aria-label="Your library">
  <button class="find" class:on={nav.view.kind === 'search'} aria-current={nav.view.kind === 'search' ? 'page' : undefined} onclick={focusSearch}><Icon name="search" /> Search</button>

  <section class="lib">
    <div class="head">
      <h2>Your library</h2>
      <button class="plus" onclick={newMix} title="New mix" aria-label="New mix"><Icon name="plus" size={16} /></button>
    </div>
    <nav class="chips" aria-label="Library shelves">
      {#each SHELVES as s (s.kind)}
        <button aria-current={shelf === s.kind ? 'page' : undefined} class:on={shelf === s.kind} onclick={() => go({ kind: s.kind })}>{s.label}</button>
      {/each}
    </nav>

    <!-- the list follows the shelf: mixes on Mixes (and while songs are carried, to drop them on), records otherwise.
         (While a record is carried from here, its list is only hidden: the drag needs the button it started from.) -->
    {#if drag.active}<p class="drop-hint" aria-live="polite">Drop {drag.label} on a mix</p>{/if}
    {#if shelf === 'mixes' || drag.active}
      <ul class="list">
        {#each library.mixes ?? [] as m (m.id)}
          {@const open = nav.view.kind === 'mix' && nav.view.id === m.id}
          <li>
            <button
              class="item"
              class:open
              class:target={drag.active && m.editable}
              class:over={drag.over === m.uri}
              aria-current={open ? 'page' : undefined}
              onclick={() => go({ kind: 'mix', id: m.id })}
              {...mixDropTarget(m)}
            >
              <Cover src={m.thumb ?? m.image} title={m.name} class="thumb" />
              <span class="txt">
                <span class="name" class:playing={player.context === m.uri}>{m.name}</span>
                <span class="by">Mix · {m.editable ? 'yours' : m.owner}</span>
              </span>
              {#if player.context === m.uri}<Eq playing={!player.paused} />{/if}
            </button>
          </li>
        {/each}
      </ul>
    {/if}
    {#if shelf !== 'mixes'}
      <ul class="list" hidden={drag.active}>
        {#each library.albums ?? [] as a (a.id)}
          {@const open = nav.view.kind === 'album' && nav.view.id === a.id}
          {@const playing = player.track?.albumUri === a.uri}
          <li>
            <button
              class="item"
              class:open
              aria-current={open ? 'page' : undefined}
              onclick={() => go({ kind: 'album', id: a.id })}
              draggable="true"
              ondragstart={(e) => dragRecord(e, a)}
            >
              <Cover src={a.thumb ?? a.image} title={a.name} class="thumb" />
              <span class="txt">
                <span class="name" class:playing>{a.name}</span>
                <span class="by">{a.artist}</span>
              </span>
              {#if playing}<Eq playing={!player.paused} />{/if}
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </section>

  <div class="me">
    <span>{account.username}</span>
    <button class="out" onclick={onlogout}>Log out</button>
  </div>
</aside>

<style>
  .side {
    grid-area: side;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 4px 8px 12px 12px;
    min-height: 0;
  }
  .find {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 12px;
    background: none;
    border: 0;
    color: var(--muted);
    font-weight: 600;
    text-align: left;
    border-radius: 10px;
    cursor: pointer;
  }
  .find:hover,
  .find.on {
    color: var(--ink);
  }
  .find:hover {
    background: var(--glass, #ffffff0d);
  }
  .lib {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    background: #00000030;
    border-radius: 10px;
    padding: 12px 6px 6px;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 6px 0 8px;
  }
  h2 {
    margin: 0;
    font-size: 15px;
    color: var(--muted);
  }
  .plus {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    border: 0;
    background: #ffffff0f;
    display: grid;
    place-items: center;
  }
  .plus {
    cursor: pointer;
  }
  .plus:hover {
    background: #ffffff20;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding: 10px 6px;
  }
  .chips button {
    border: 0;
    border-radius: 999px;
    padding: 5px 12px;
    background: #ffffff12;
    cursor: pointer;
    font-size: 14px;
  }
  .chips button:hover {
    background: #ffffff1f;
  }
  .chips button.on {
    background: var(--cream);
    color: #1a1512;
  }
  .list {
    list-style: none;
    margin: 0;
    padding: 0;
    overflow: auto;
    min-height: 0;
  }
  .item {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 6px;
    border: 0;
    border-radius: 6px;
    background: none;
    text-align: left;
    cursor: pointer;
  }
  .item:hover {
    background: #ffffff0a;
  }
  .item.open {
    background: #ffffff14;
  }
  /* while songs are carried: the mixes that take them, and the one under the pointer */
  .item.target {
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--brass) 20%, transparent);
  }
  .item.over {
    background: color-mix(in srgb, var(--brass) 16%, transparent);
    box-shadow: inset 0 0 0 2px var(--brass);
  }
  .drop-hint {
    margin: 0 8px 6px;
    font: italic 14px 'Fraunces', serif;
    color: var(--brass);
  }
  .item :global(.thumb) {
    flex: none;
    width: 44px;
    height: 44px;
    border-radius: 3px;
    object-fit: cover;
    font-size: 18px;
  }
  .txt {
    display: grid;
    min-width: 0;
  }
  .name,
  .by {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .name {
    font-weight: 600;
    font-size: 14px;
  }
  .name.playing {
    color: var(--brass);
  }
  .item :global(.eq) {
    flex: none;
    margin: 0 4px 0 auto;
    color: var(--brass);
  }
  .by {
    font-size: 13px;
    color: var(--muted);
  }
  .me {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 6px;
    font-size: 13px;
    color: var(--muted);
  }
  .out {
    background: none;
    border: 1px solid var(--line);
    border-radius: 999px;
    padding: 4px 12px;
    cursor: pointer;
    color: var(--muted);
  }
  .out:hover {
    color: var(--ink);
  }
  @media (max-width: 720px) {
    .side {
      display: none;
    }
  }
</style>
