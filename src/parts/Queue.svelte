<!--
  Ported from nibify-old (src/renderer/src/parts/Queue.svelte): its look (the draft's .r-head, .qh, .qr, .qx, .qe,
  nibify's grip) and its keys. Under the player in the sidebar: Next in queue (what the listener queued), then Next
  from (what the album or playlist plays after it). Here Spotify holds the queue, so nibify-old's server list and
  hand-off are gone; what stays is how it is used (#4):
  - drag a queued song by its grip to reorder it (or Alt+↑/↓ on it); drag-and-drop is for this only
  - × (or Delete) takes it out
  - clicking a song, queued or next from, plays it now; the songs before it are skipped
  Rows are keyed by Spotify's uid, and every change goes by uid: the same song queued twice is two rows.
-->
<script lang="ts">
  import { toFront } from '../lib/queueUp';
  import { twice } from '../lib/twice';
  import { offer } from '../lib/undo';
  import type { QueueEntry, SpotifyAdapter } from '../spotify/adapter';
  import type { LiveQueue } from '../lib/queue.svelte';
  import { lengthOf, short } from '../lib/format';
  import Cover from './Cover.svelte';
  import Icon from './Icon.svelte';

  // `bare`: inside the sidebar's Next in queue card (parts/NextUp.svelte), which has its own heading
  let { spotify, queue, from = '', bare = false }: { spotify: SpotifyAdapter; queue: LiveQueue; from?: string; bare?: boolean } = $props();

  const queued = $derived(queue.now.queued);
  const nextFrom = $derived(queue.now.nextFrom.slice(0, 12));
  /** how long the queued songs last, "43 min" or "1 h 30 min"; nothing unless Spotify gave the length of each */
  const lasts = $derived.by(() => {
    const ms = queued.every((e) => e.track.durationMs > 0) ? queued.reduce((all, e) => all + e.track.durationMs, 0) : 0;
    return !ms ? '' : ms < 3_570_000 ? `${Math.max(1, Math.round(ms / 60_000))} min` : lengthOf(Math.max(ms, 3_600_000));
  });
  let said = $state('');
  let list = $state<HTMLElement>();

  const artistOf = (e: QueueEntry) => e.track.artists.map((a) => a.name).join(', ');
  const after = (p: Promise<void>, say?: string) =>
    void p.then(
      () => {
        queue.refresh();
        if (say) said = say;
      },
      () => (said = "Spotify didn't take that. Try again."),
    );

  /** Plays it now. The queued songs before it (all of them, for one from Next from) go with it: said, with
   *  Undo beside it, which puts them back first in the queue; the song plays on. */
  function jump(e: QueueEntry): void {
    const at = queued.indexOf(e);
    const lost = at < 0 ? [...queued] : queued.slice(0, at);
    const back = async () => {
      const had = new Set(spotify.queue().queued.map((q) => q.uid));
      await spotify.addToQueue(lost.map((q) => q.track.uri));
      if (had.size) await toFront(spotify, lost.length, had);
      queue.refresh();
    };
    const text = `${lost.length === 1 ? '1 queued song' : `${lost.length} queued songs`} skipped`;
    after(
      spotify.jumpTo(e.uid).then(() => {
        if (lost.length) offer({ what: `skipped ${lost.length}`, text, undone: 'Back in the queue', sorry: "Couldn't put them back", back });
      }),
      `Playing ${e.track.name}`,
    );
  }
  /** Taken out, and said with Undo beside it: they go back in, a single one to where it was. */
  function takeOut(gone: QueueEntry[], text: string): void {
    if (!gone.length) return;
    const at = queued.indexOf(gone[0]!);
    const back = async () => {
      const had = new Set(spotify.queue().queued.map((e) => e.uid));
      await spotify.addToQueue(gone.map((e) => e.track.uri));
      // (it's added last; Spotify's queue has it a moment later)
      for (let i = 0; gone.length === 1 && at < had.size && i < 20; i++) {
        const mine = spotify.queue().queued.find((e) => !had.has(e.uid) && e.track.uri === gone[0]!.track.uri);
        if (mine) {
          await spotify.moveInQueue(mine.uid, at);
          break;
        }
        await new Promise((r) => setTimeout(r, 100));
      }
      queue.refresh();
    };
    after(
      spotify.removeFromQueue(gone.map((e) => e.uid)).then(() =>
        offer({ what: `queue ${gone.length}`, text, undone: 'Back in the queue', sorry: "Couldn't put it back", back }),
      ),
    );
  }
  const remove = (e: QueueEntry) => takeOut([e], `${short(e.track.name)} taken out of the queue`);
  const move = (e: QueueEntry, to: number) => {
    if (to < 0 || to >= queued.length) return;
    after(spotify.moveInQueue(e.uid, to), `${short(e.track.name)} moved to ${to + 1} of ${queued.length}`);
  };
  const clear = () => takeOut([...queued], queued.length === 1 ? 'Queue cleared' : `Queue cleared, ${queued.length} songs`);

  // dragging: which row is lifted (by uid), and where it would land
  let dragging = $state<string | null>(null);
  let over = $state<number | null>(null);
  /** the row whose grip is held: only that row may be dragged (so clicks on × or a song stay clicks) */
  let gripped = $state<string | null>(null);

  function drop(to: number): void {
    const e = queued.find((x) => x.uid === dragging);
    if (e && queued.indexOf(e) !== to) move(e, to);
    dragging = null;
    over = null;
    gripped = null;
  }

  function onrowkey(ev: KeyboardEvent, e: QueueEntry, i: number): void {
    if (ev.altKey && (ev.key === 'ArrowUp' || ev.key === 'ArrowDown')) {
      ev.preventDefault();
      const to = ev.key === 'ArrowUp' ? i - 1 : i + 1;
      move(e, to);
      focusRow(e.uid);
    } else if (ev.key === 'Delete' || ev.key === 'Backspace') {
      ev.preventDefault();
      remove(e);
      focusRow(queued[i + 1]?.uid ?? queued[i - 1]?.uid);
    }
  }

  function focusRow(uid: string | undefined): void {
    if (!uid) return;
    setTimeout(() => list?.querySelector<HTMLElement>(`[data-uid="${CSS.escape(uid)}"] .song`)?.focus(), 30);
  }
</script>

<!-- a song from Next from: pressed twice it plays now -->
{#snippet song(e: QueueEntry)}
  <button class="song" onclick={twice(() => jump(e))} aria-label="{e.track.name}, {artistOf(e)}" title="Play it now">
    <Cover src={e.track.coverUrl} title={e.track.name} class="pic" />
    <span class="t"><b class="name">{e.track.name}</b><small class="by">{artistOf(e)}</small></span>
  </button>
{/snippet}

<!-- the draft's .rail (only its .r-head and .r-q: the playing record is the player's, above it) -->
<section class="queue" class:bare aria-label="Queue">
  <p class="visually-hidden" id="nib-queue-keys">Enter plays it now. Alt and the arrow keys move it. Delete takes it out.</p>
  <p class="visually-hidden" aria-live="polite">{said}</p>
  {#if !bare}
    <header class="r-head">
      <h2>Next up</h2>
    </header>
  {/if}

  <div class="r-q">
    <div class="qh" class:gone={bare && !queued.length}>
      {#if !bare}<h3>Next in queue</h3>{:else}<span></span>{/if}
      {#if queued.length}
        <span><span class="qn">{queued.length} {queued.length === 1 ? 'song' : 'songs'}{#if lasts}&nbsp;· {lasts}{/if}</span><button class="qlink" type="button" onclick={clear}>Clear</button></span>
      {/if}
    </div>
    {#if queued.length === 0}
      <p class="qe">Nothing queued. Drag a song here, or press ＋ on one.</p>
    {:else}
      <ol aria-label="Next in queue" bind:this={list}>
        {#each queued as e, i (e.uid)}
          <li
            class="qr qd"
            data-uid={e.uid}
            class:lifted={dragging === e.uid}
            class:over={over === i && dragging !== e.uid}
            draggable={gripped === e.uid}
            ondragstart={(ev) => {
              dragging = e.uid;
              ev.dataTransfer?.setData('text/plain', e.track.uri);
              if (ev.dataTransfer) ev.dataTransfer.effectAllowed = 'move';
            }}
            ondragover={(ev) => {
              if (dragging === null) return;
              ev.preventDefault();
              over = i;
            }}
            ondragleave={() => (over = over === i ? null : over)}
            ondrop={(ev) => {
              ev.preventDefault();
              drop(i);
            }}
            ondragend={() => {
              dragging = null;
              over = null;
              gripped = null;
            }}
          >
            <span class="grip" aria-hidden="true" title="Drag to move" onpointerdown={() => (gripped = e.uid)} onpointerup={() => (gripped = null)}>⋮⋮</span>
            <button class="song" onclick={twice(() => jump(e))} onkeydown={(ev) => onrowkey(ev, e, i)} aria-label="{e.track.name}, {artistOf(e)}" aria-describedby="nib-queue-keys" title="Play it now">
              <Cover src={e.track.coverUrl} title={e.track.name} class="pic" />
              <span class="t"><b class="name">{e.track.name}</b><small class="by">{artistOf(e)}</small></span>
            </button>
            <button class="qx" type="button" onclick={() => remove(e)} aria-label="Remove {e.track.name} from the queue"><Icon name="x" size={15} /></button>
          </li>
        {/each}
      </ol>
    {/if}

    {#if nextFrom.length}
      <h3 class="qh">Next from{from ? ':' : ''} {#if from}<i>{from}</i>{/if}</h3>
      <ol aria-label="Next from">
        <!-- (a playlist can hold the same song twice: keyed by place and uid) -->
        {#each nextFrom as e, i (`${i}:${e.uid}`)}
          <li class="qr later">{@render song(e)}</li>
        {/each}
      </ol>
    {/if}
  </div>
</section>

<style>
  /* the draft's .rail, .r-head, .r-q, .qh, .qr (.qd), .qx, .qe, .qlink; nibify's own grip. A panel under the player. */
  .queue {
    flex: 1;
    min-height: 220px;
    display: flex;
    flex-direction: column;
    margin-top: 10px;
    padding: 0 14px;
    border-radius: 14px;
    background: color-mix(in srgb, var(--nib-shade) 15%, transparent);
  }
  /* in the sidebar's card: its box, its heading and its edges are the card's */
  .queue.bare {
    margin-top: 0;
    padding: 0;
    border-radius: 0;
    background: none;
  }
  .bare .r-q {
    margin: 0 -8px;
    padding: 0 2px;
    border-top: 0;
  }
  .bare .qh {
    min-height: 32px;
    padding-top: 2px;
  }
  .qh.gone {
    display: none;
  }
  .r-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 0 4px;
  }
  h2 {
    margin: 0;
    font: 500 22px 'Fraunces', serif;
    color: var(--nib-ink);
  }
  /* (Next from, clear of the queued songs over it) */
  :is(ol, .qe) + .qh {
    margin-top: 16px;
  }
  .qn {
    color: var(--nib-muted);
    font: 600 13px 'Manrope', sans-serif;
    font-variant-numeric: tabular-nums;
  }
  .r-q {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: auto;
    margin: 4px -14px 0;
    padding: 0 8px 16px;
    border-top: 1px solid var(--nib-line);
    scrollbar-width: thin;
  }
  .qh {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin: 0;
    padding: 14px 6px 6px;
    font: 700 14px 'Manrope', sans-serif;
    min-height: 46px;
    color: var(--nib-ink);
  }
  .qh h3 {
    margin: 0;
    font: inherit;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  h3.qh {
    display: block;
    padding-top: 18px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .qh i {
    font: italic 400 15px 'Fraunces', serif;
    color: var(--nib-muted);
  }
  .qh > span {
    display: flex;
    gap: 10px;
    align-items: center;
  }
  .qlink {
    border: 0;
    background: none;
    padding: 0;
    color: var(--nib-muted);
    font: 600 13px 'Manrope', sans-serif;
    text-decoration: underline;
    cursor: pointer;
  }
  .qlink:hover {
    color: var(--nib-ink);
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .qr {
    position: relative;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 5px 6px;
    border-radius: 8px;
    user-select: none;
  }
  .qr:hover,
  .qr:focus-within {
    background: var(--nib-glass);
  }
  .qr.later {
    padding-left: 24px;
  }
  .qr.later .song {
    opacity: 0.78;
  }
  .qr.qd .grip {
    cursor: grab;
  }
  .song {
    flex: 1;
    min-width: 0;
    display: grid;
    grid-template-columns: 40px minmax(0, 1fr);
    gap: 10px;
    align-items: center;
    padding: 0;
    border: 0;
    background: none;
    color: var(--nib-ink);
    text-align: left;
    cursor: pointer;
  }
  .song:focus:not(:focus-visible) {
    border-radius: 6px;
    outline: 4px solid color-mix(in srgb, var(--nib-brass) 24%, transparent);
    background: color-mix(in srgb, var(--nib-brass) 24%, transparent);
  }
  .song:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 4px;
    border-radius: 4px;
  }
  .song :global(.pic) {
    width: 40px;
    height: 40px;
    border-radius: 3px;
    font: 600 16px 'Fraunces', serif;
    place-items: center;
    /* fixed colour: a cover with no picture, as the records are */
    background: color-mix(in srgb, var(--nib-amb) 45%, #2a2420);
    color: #f3ece1;
  }
  .t {
    min-width: 0;
  }
  .name {
    display: block;
    font: 600 14px/1.25 'Manrope', sans-serif;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .by {
    display: block;
    font: 500 13px/1.35 'Manrope', sans-serif;
    color: var(--nib-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .qx {
    flex: none;
    width: 30px;
    height: 30px;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--nib-muted);
    display: grid;
    place-items: center;
    padding: 0;
    opacity: 0;
    cursor: pointer;
  }
  .qr:hover .qx,
  .qr:focus-within .qx,
  .qx:focus-visible {
    opacity: 1;
  }
  .qx:hover {
    color: var(--nib-ink);
    background: var(--nib-glass);
  }
  .qe {
    margin: 4px 6px 4px;
    font-size: 13px;
    color: var(--nib-muted);
  }
  .grip {
    flex: none;
    align-self: stretch;
    display: grid;
    place-items: center;
    width: 12px;
    color: var(--nib-muted);
    font-size: 11px;
    letter-spacing: -2px;
  }
  .qr.lifted {
    opacity: 0.4;
  }
  .qr.over {
    box-shadow: inset 0 2px 0 var(--nib-brass);
  }
  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
