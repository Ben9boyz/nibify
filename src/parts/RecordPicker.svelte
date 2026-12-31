<!--
  Another record without leaving full screen (parts/FullScreen.svelte): three that go with what's on (lib/vibe), and over
  them one you haven't got (lib/suggest, a fine line of the accent on it), look in over the window's right edge as the mouse moves, and go again with it at rest. Pointed at, one slides out and says its name;
  pressed, it's taken up, to look at and to play. The nearer the mouse, the further out they come, the nearest most.
  The small crate under them brings all your albums and playlists out, the turntable still in
  view: a crate of large sleeves one behind another, latest first, to flip through with the wheel, the arrows or the line
  under it, with a search. The one in front pressed is taken up, and put back there;
  its Play next puts it after the song that's on, and you can go on looking.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { fade, fly } from 'svelte/transition';
  import { searchable, wordsOf } from '../lib/finds';
  import { queueUp } from '../lib/queueUp';
  import { suggestFor } from '../lib/suggest';
  import { say, tryTo } from '../lib/say';
  import { byVibe, known, vibeOf, type Known, type OnNow } from '../lib/vibe';
  import type { ShelfRecord, SpotifyAdapter } from '../spotify/adapter';
  import Cover from './Cover.svelte';
  import Icon from './Icon.svelte';

  let { spotify, still, now, open = $bindable(false), away = false, onhold }: { spotify: SpotifyAdapter; still: boolean; /** what's on */ now: OnNow | null; open?: boolean; /** one of them is in your hands */ away?: boolean; /** one pressed: taken up from that sleeve (parts/HeldSleeve) */ onhold: (r: ShelfRecord, from: Element | null) => void } = $props();

  const playing = $derived(now?.from ?? []);
  const KINDS = [['fits', 'Fits this song'], ['albums', 'Albums'], ['playlists', 'Playlists']] as const;
  type Kind = (typeof KINDS)[number][0];
  let shelf = $state.raw<Record<'albums' | 'playlists', ShelfRecord[]> | null>(null);
  let failed = $state(false);
  // (what fits the song each time it's opened, whichever you had last; the albums when there's nothing to go by)
  let chosen = $state<Kind | null>(null);
  let search = $state('');
  let field = $state<HTMLInputElement>();
  let edge = $state<HTMLButtonElement>();

  // (read once full screen is up, and again each time it's opened: something may have come since)
  const read = () =>
    spotify.shelf().then(
      (s) => ((shelf = s), (failed = false)),
      () => (failed = !shelf),
    );
  $effect(() => {
    const soon = setTimeout(read, 600);
    return () => clearTimeout(soon);
  });

  // the three: found a moment after a song has begun (its own things come first), and never changed under the mouse
  let peeking = $state.raw<ShelfRecord[]>([]);
  let found3 = $state.raw<ShelfRecord[]>([]);
  let over = $state(false);
  let told: Known | null = null;
  const SUGGEST_MS = 3000;
  const song = $derived(now?.uri);
  $effect(() => {
    if (!song || !shelf) return;
    let gone = false;
    const soon = setTimeout(
      () =>
        untrack(() => {
          void vibeOf(spotify, shelf!, now!, (told ??= known(spotify))).then((r) => {
            if (!gone) found3 = r;
          });
        }),
      untrack(() => peeking.length) ? 2500 : 0,
    );
    return () => {
      gone = true;
      clearTimeout(soon);
    };
  });
  // …and one that isn't yours, once the song has been on a while: it's asked of Spotify, so not of songs skipped past
  let suggested = $state.raw<ShelfRecord | null>(null);
  let newest = $state.raw<ShelfRecord | null>(null);
  $effect(() => {
    if (!song || !shelf) return;
    let gone = false;
    const soon = setTimeout(
      () =>
        untrack(() => {
          const track = spotify.nowPlaying().track;
          if (!track || track.uri !== song) return;
          void suggestFor(spotify, track, new Set([...shelf!.albums, ...shelf!.playlists].map((r) => r.uri))).then(
            (r) => !gone && (newest = r),
            () => {},
          );
        }),
      SUGGEST_MS,
    );
    return () => {
      gone = true;
      clearTimeout(soon);
    };
  });
  $effect(() => {
    if (!over) [peeking, suggested] = [found3, newest];
  });

  // ── the nearer the mouse, the further out: 0 to 1 on each (`--near`), the nearest of them most ──
  const REACH_PX = 460;
  let rim = $state<HTMLElement>();
  const hidden = $derived(still || open || away);
  $effect(() => {
    const box = rim;
    if (!box || hidden) return;
    void [peeking, suggested];
    let spots: { el: HTMLElement; y: number }[] | null = null;
    let right = 0;
    let frame = 0;
    let last: PointerEvent | null = null;
    const look = () => {
      frame = 0;
      if (!last) return;
      // (where they are is read once: they stay there)
      if (!spots) {
        right = box.getBoundingClientRect().right;
        spots = [...box.querySelectorAll<HTMLElement>('.peek')].map((el) => {
          const at = el.getBoundingClientRect();
          return { el, y: at.top + at.height / 2 };
        });
      }
      for (const { el, y } of spots) {
        const t = Math.max(0, 1 - Math.hypot(Math.max(0, right - 40 - last.clientX), (y - last.clientY) * 1.15) / REACH_PX);
        const near = (t * t * (3 - 2 * t)).toFixed(2);
        if (el.style.getPropertyValue('--near') !== near) el.style.setProperty('--near', near);
      }
    };
    const moved = (e: PointerEvent) => {
      last = e;
      frame ||= requestAnimationFrame(look);
    };
    const resized = () => (spots = null);
    window.addEventListener('pointermove', moved, { passive: true });
    window.addEventListener('resize', resized);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', moved);
      window.removeEventListener('resize', resized);
    };
  });

  /** of all of them, those nearest to the song; made as it's looked at, and anew once more is known of it */
  const FITS = 40;
  const fits = $derived.by(() => {
    void found3;
    return (chosen ?? 'fits') === 'fits' && open && shelf && now ? byVibe(shelf, now, (told ??= known(spotify))).slice(0, FITS) : [];
  });
  const kind = $derived<Kind>(chosen ?? (shelf && !fits.length ? 'albums' : 'fits'));
  /** (looked for from there, it's among everything you have: only so many fit the song) */
  const every = $derived(shelf ? [...shelf.albums, ...shelf.playlists] : []);
  const all = $derived(kind !== 'fits' ? (shelf?.[kind] ?? []) : search.trim() ? every : fits);
  const texts = $derived(all.map((r) => searchable(`${r.name} ${r.by}`)));
  const found = $derived.by(() => {
    const words = wordsOf(search);
    return words.length ? all.filter((_, i) => words.every((w) => texts[i]!.includes(w))) : all;
  });
  // the crate: the one in front, some behind it with their tops showing, and the last flipped lying forward, out of sight
  // (only these are drawn, however many there are)
  const BEHIND = 6;
  let front = $state(0);
  const near = $derived(found.slice(Math.max(0, front - 2), front + BEHIND + 2).map((r, i) => ({ r, k: Math.max(0, front - 2) + i - front })));
  const at = $derived(found[front]);
  // (its tick is gone once you've been to another)
  $effect(() => {
    void at?.uri;
    lined = null;
  });
  $effect(() => {
    void [kind, search, !shelf];
    // (what's on already isn't what you're looking for)
    untrack(() => (front = !search && found.length > 1 && playing.includes(found[0]?.uri) ? 1 : 0));
  });
  const flip = (by: number) => (front = Math.max(0, Math.min(found.length - 1, front + by)));
  let turned = 0;
  function wheel(e: WheelEvent): void {
    e.preventDefault();
    // (a notch of a wheel is one; a touchpad's many small ones add up)
    turned = Math.sign(turned) === -Math.sign(e.deltaY) ? 0 : turned;
    turned += e.deltaMode ? e.deltaY * 40 : e.deltaY;
    const by = Math.trunc(turned / 80);
    if (!by) return;
    turned = 0;
    flip(Math.sign(by) * Math.min(3, Math.abs(by)));
  }

  function show(): void {
    chosen = null;
    open = true;
    void read();
  }
  $effect(() => {
    if (!open) return;
    field?.focus({ preventScroll: true });
    return () => {
      search = '';
      edge?.focus({ preventScroll: true });
    };
  });
  const take = (r: ShelfRecord) => (e: Event) => {
    const el = e.currentTarget as Element;
    const its = el.matches('input') ? el.closest('.picker')?.querySelector(`.rec[tabindex='0']`) : el;
    onhold(r, its?.querySelector('.pic') ?? null);
  };
  /** After the song that's on, before what's queued already: an album in its order, or shuffled where Shuffle is on, as
   *  it would play. No more of a long playlist than Spotify shows of its queue. */
  const NEXT_MOST = 80;
  let lining = $state<string | null>(null);
  let lined = $state<string | null>(null);
  async function next(r: ShelfRecord): Promise<void> {
    if (lining) return;
    lining = r.uri;
    const read = async () => {
      const { songs } = await (r.uri.includes(':playlist:') ? spotify.playlist(r.uri) : spotify.album(r.uri));
      const uris = songs.map((s) => s.uri);
      if (spotify.nowPlaying().shuffle) for (let i = uris.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [uris[i], uris[j]] = [uris[j]!, uris[i]!];
      }
      if (!uris.length) throw new Error('no songs in it');
      const text = `${r.name} plays next`;
      await queueUp(spotify, uris.slice(0, NEXT_MOST), text, text);
    };
    await tryTo(`play ${r.name} next`, read(), () => (lined = r.uri));
    lining = null;
  }

  /** the arrows flip; in the search only those up and down, the others are for what's typed */
  function about(e: KeyboardEvent): void {
    const by = { ArrowRight: 1, ArrowDown: 1, PageDown: 10, ArrowLeft: -1, ArrowUp: -1, PageUp: -10 }[e.key];
    if (!by || e.altKey || e.ctrlKey || e.metaKey || (e.target === field && /Left|Right/.test(e.key))) return;
    e.preventDefault();
    e.stopPropagation();
    flip(by);
  }
  const first = (e: KeyboardEvent) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (at && e.shiftKey) void next(at);
    else if (at) take(at)(e);
    else say('Nothing by that name in your library');
  };
  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
</script>

{#snippet peek(r: ShelfRecord, unowned = false)}
  <button class="peek" type="button" onclick={take(r)} aria-label="{unowned ? 'Suggested: look' : 'Look'} at {r.name}" in:fade={{ duration: calm ? 0 : 500 }}>
    <span class="slip"><i></i><Cover src={r.imageUrl} title={r.name} class="pic" /></span>
    <span class="says" aria-hidden="true"><b>{r.name}</b>{r.by}{#if unowned}<em>Suggested from this song</em>{/if}</span>
  </button>
{/snippet}

<div class="edge" bind:this={rim} class:away={hidden} inert={away} role="group" aria-label="Goes with this" onpointerenter={() => (over = true)} onpointerleave={() => (over = false)}>
  <!-- (its place is kept: the three don't move as it comes) -->
  <div class="new">{#if suggested}{#key suggested.uri}{@render peek(suggested, true)}{/key}{/if}</div>
  {#each peeking as r (r.uri)}{@render peek(r)}{/each}
  <button class="all" type="button" bind:this={edge} onclick={show} aria-label="Choose another record" aria-expanded={open} title="All your records"><Icon name="crate" size={15} /></button>
</div>

{#if open}
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div class="picker" inert={away} role="group" aria-label="Choose another record" onkeydown={about} transition:fly={{ x: 40, duration: calm ? 0 : 240 }}>
    <div class="top">
      <label><Icon name="search" size={16} /><input type="text" bind:this={field} bind:value={search} onkeydown={first} placeholder="Find a record" aria-label="Find an album or a playlist" spellcheck="false" autocomplete="off" /></label>
      <button class="close" type="button" onclick={() => (open = false)} aria-label="Put them back" title="Put them back (Esc)"><Icon name="x" size={18} /></button>
    </div>
    <div class="kinds" role="group" aria-label="What to choose from">
      {#each now ? KINDS : KINDS.slice(1) as [id, name] (id)}<button type="button" aria-pressed={kind === id} onclick={() => (chosen = id)}>{name}</button>{/each}
    </div>
    {#if at}
      <div class="crate" onwheel={wheel}>
        {#each near as { r, k } (r.uri)}
          <button class="rec" class:gone={k < 0} class:far={k > BEHIND} style:--k={k} style:z-index={50 - k} type="button" tabindex={k ? -1 : 0} onclick={(e) => (k ? (front += k) : take(r)(e))} aria-hidden={k !== 0} aria-label={k ? r.name : `Look at ${r.name}`} title={k ? r.name : `Look at ${r.name}`}>
            <Cover src={r.imageUrl} title={r.name} class="pic" /><i></i>
          </button>
        {/each}
      </div>
      <div class="which" aria-live="polite">
        {#key at.uri}<div in:fade={{ duration: calm ? 0 : 160 }}><b>{at.name}</b><span>{at.by}{#if playing.includes(at.uri)}{' · on now'}{/if}</span></div>{/key}
      </div>
      {#if now}
        <button class="next" type="button" onclick={() => next(at)} disabled={lining === at.uri} aria-label="Play {at.name} after this song" title="After this song (Shift+Enter in the search)">
          <Icon name={lined === at.uri ? 'check' : 'queue'} size={14} />{lined === at.uri ? 'Plays next' : 'Play next'}
        </button>
      {/if}
      {#if found.length > 1}
        <div class="along" style:--part={front / (found.length - 1)}><input type="range" min="0" max={found.length - 1} step="1" bind:value={front} aria-label="Along the crate" aria-valuetext={at.name} /><small>{front + 1} of {found.length}</small></div>
      {/if}
    {:else}
      <p>{failed ? 'Your library couldn’t be read just now.' : !shelf ? '' : search ? `Nothing like “${search}” here.` : 'Nothing here yet.'}</p>
    {/if}
  </div>
{/if}

<style>
  button {
    font: inherit;
    color: inherit;
    cursor: pointer;
  }
  button:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
  .edge {
    --out: cubic-bezier(0.2, 0.9, 0.25, 1);
    position: absolute;
    top: 50%;
    right: 0;
    z-index: 4;
    display: grid;
    justify-items: end;
    gap: 8px;
    padding: 20px 0 20px 12px;
    transform: translateY(-50%);
    transition: opacity 0.45s;
  }
  /* (clearer too, the nearer the mouse) */
  .slip,
  .all {
    opacity: calc(0.5 + var(--near, 0) * 0.5);
  }
  .edge:is(:hover, :focus-within) :is(.slip, .all) {
    opacity: 1;
  }
  .edge.away:not(:focus-within) {
    opacity: 0;
  }
  /* (what's pressed stays where it is, the record slides out of it: moving with it, it slid from under the mouse) */
  .peek {
    position: relative;
    display: block;
    width: 34px;
    height: 56px;
    padding: 0;
    border: 0;
    background: none;
  }
  .edge .peek:focus-visible {
    outline: none;
  }
  /* the one that isn't yours: a little apart, a fine line of the accent down its edge */
  .new {
    width: 34px;
    height: 56px;
    margin-bottom: 8px;
  }
  .new .slip::after {
    content: '';
    position: absolute;
    top: 17px;
    bottom: 17px;
    left: 3px;
    width: 2px;
    border-radius: 2px;
    background: var(--nib-brass);
    /* (seen on a cover of the accent's own colour too) */
    box-shadow: 0 0 0 0.5px rgba(0, 0, 0, 0.35);
    opacity: 0.85;
  }
  .says em {
    display: block;
    color: var(--nib-brass);
    font-size: 11px;
    font-style: normal;
  }
  .slip {
    position: absolute;
    top: 0;
    right: 0;
    width: 56px;
    height: 56px;
    /* (from a sliver of it to most of it, as the mouse comes nearer) */
    transform: translateX(calc(48px - var(--near, 0) * 38px));
    transition:
      transform 0.3s var(--out),
      opacity 0.3s;
  }
  .edge:focus-within .slip {
    transform: translateX(30px);
  }
  .edge .peek:is(:hover, :focus-visible) .slip {
    transform: translateX(-10px);
  }
  .slip :global(.pic) {
    position: absolute;
    inset: 0;
    display: grid;
    width: 56px;
    height: 56px;
    border-radius: 3px;
    object-fit: cover;
    box-shadow:
      inset 0 0 0 0.5px rgba(255, 255, 255, 0.2),
      0 4px 12px rgba(0, 0, 0, 0.35);
  }
  .peek:focus-visible .slip :global(.pic) {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
  /* the record, in the mouth of its sleeve */
  .slip i {
    position: absolute;
    inset: 2px;
    border-radius: 50%;
    /* fixed colour: a black record with its grooves, a light across it and a paper label, in any room */
    background:
      radial-gradient(circle, #14110f 0 1px, #d9c9a8 1.5px 8px, transparent 8.5px),
      conic-gradient(from 20deg, transparent 0 12%, rgb(255 255 255 / 0.22) 20%, transparent 28% 62%, rgb(255 255 255 / 0.18) 70%, transparent 78%),
      repeating-radial-gradient(circle, #1b1817 0 1px, #100e0d 1px 2.5px);
    transform: translateX(calc(-6px - var(--near, 0) * 9px)) rotate(calc(var(--near, 0) * -30deg));
    transition: transform 0.4s var(--out) 0.04s;
  }
  .edge .peek:is(:hover, :focus-visible) i {
    transform: translateX(-24px) rotate(-75deg);
  }
  .says {
    position: absolute;
    top: 50%;
    right: 100px;
    display: grid;
    width: max-content;
    max-width: 220px;
    padding: 7px 13px 8px;
    border-radius: var(--sk-row-r, 11px);
    background: var(--nib-panel);
    box-shadow:
      inset 0 0 0 1px var(--nib-line),
      0 8px 22px -8px rgba(0, 0, 0, 0.5);
    color: var(--nib-muted);
    font-size: 12px;
    line-height: 1.35;
    text-align: right;
    opacity: 0;
    pointer-events: none;
    transform: translate(8px, -50%);
    transition:
      opacity 0.15s,
      transform 0.3s var(--out);
  }
  .says,
  .says b {
    overflow: hidden;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
    white-space: nowrap;
  }
  .says b {
    color: var(--nib-ink);
    font-size: 13px;
    font-weight: 600;
  }
  .edge .peek:is(:hover, :focus-visible) .says {
    opacity: 1;
    transform: translate(0, -50%);
  }
  .all {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    margin: 2px 4px 0 0;
    padding: 0;
    border: 0;
    border-radius: var(--sk-btn-r, 50%);
    corner-shape: var(--sk-btn-c, round);
    background: none;
    color: var(--nib-muted);
  }
  .all:hover {
    background: var(--nib-glass2);
    color: var(--nib-ink);
  }
  .picker {
    /* a sleeve as large as there's room for beside the controls, and with those behind it over it */
    --wide: clamp(290px, 28.5cqi, 700px);
    /* (one pixel, growing with a large window as the controls beside it do) */
    --u: clamp(1px, min(100cqi / 1700, 100vh / 930), 1.45px);
    --sleeve: min(var(--wide), calc((100vh - 96px - 286 * var(--u)) / 1.32), 700px);
    position: absolute;
    /* (under Spotify's own window buttons, 64 px of this corner) */
    inset: 72px 24px 24px auto;
    z-index: 6;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: calc(12 * var(--u));
    width: var(--wide);
    font-size: calc(14 * var(--u));
  }
  .picker :global(svg) {
    width: calc(17 * var(--u));
    height: calc(17 * var(--u));
  }
  .next :global(svg) {
    width: calc(14 * var(--u));
    height: calc(14 * var(--u));
  }
  .top {
    align-self: stretch;
    display: flex;
    align-items: center;
    gap: calc(8 * var(--u));
  }
  label {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: calc(10 * var(--u));
    height: calc(38 * var(--u));
    padding: 0 calc(14 * var(--u));
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    background: var(--nib-glass);
    color: var(--nib-muted);
  }
  label:focus-within {
    box-shadow: inset 0 0 0 1.5px var(--nib-brass);
  }
  input {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: none;
    background: none;
    color: var(--nib-ink);
    font: inherit;
  }
  input::placeholder {
    color: var(--nib-muted);
  }
  .close {
    display: grid;
    place-items: center;
    width: calc(38 * var(--u));
    height: calc(38 * var(--u));
    padding: 0;
    border: 0;
    border-radius: var(--sk-btn-r, 50%);
    corner-shape: var(--sk-btn-c, round);
    background: var(--nib-glass);
  }
  .kinds {
    display: flex;
    flex: none;
    align-self: flex-start;
    gap: calc(2 * var(--u));
    padding: calc(3 * var(--u));
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    background: var(--nib-glass);
  }
  .kinds button {
    padding: calc(4 * var(--u)) calc(12 * var(--u));
    white-space: nowrap;
    border: 0;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    background: none;
    color: var(--nib-muted);
    font-size: calc(13 * var(--u));
    font-weight: 600;
  }
  .kinds button[aria-pressed='true'] {
    background: var(--nib-cream);
    color: var(--nib-on-cream);
  }
  .crate {
    position: relative;
    flex: none;
    width: var(--sleeve);
    height: var(--sleeve);
    /* (the tops of those behind, over the one in front) */
    margin-top: calc(var(--sleeve) * 0.32);
    perspective: 1500px;
  }
  /* (only moved, dimmed and faded: nothing here is painted again as they flip) */
  .rec {
    position: absolute;
    inset: 0;
    padding: 0;
    border: 0;
    border-radius: 5px;
    background: none;
    transform-origin: 50% 100%;
    transform: translateY(calc(var(--k) * -10%)) scale(calc(1 - var(--k) * 0.048));
    transition:
      transform 0.42s cubic-bezier(0.2, 0.85, 0.25, 1),
      opacity 0.26s;
    will-change: transform;
  }
  .rec.gone {
    transform: translateY(20%) rotateX(-52deg);
    transition-duration: 0.42s, 0.18s;
    opacity: 0;
    pointer-events: none;
  }
  .rec.far {
    opacity: 0;
    pointer-events: none;
  }
  .rec :global(.pic) {
    display: grid;
    width: 100%;
    height: 100%;
    border-radius: 5px;
    object-fit: cover;
    font-size: 80px;
    box-shadow:
      inset 0 0 0 1px rgba(255, 255, 255, 0.12),
      0 -2px 14px rgba(0, 0, 0, 0.28),
      0 22px 40px -18px rgba(0, 0, 0, 0.6);
  }
  /* further back, further from the light */
  .rec i {
    position: absolute;
    inset: 0;
    border-radius: 5px;
    background: var(--nib-sleeve-ground);
    opacity: calc(var(--k) * 0.12);
    transition: opacity 0.42s;
  }
  .rec:not([aria-hidden='true']):hover {
    transform: translateY(-1.5%);
  }
  .rec[aria-hidden='true']:hover i {
    opacity: 0;
    transition-duration: 0.12s;
  }
  .which {
    align-self: stretch;
    margin-top: calc(10 * var(--u));
    text-align: center;
  }
  .which :is(b, span) {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
    white-space: nowrap;
  }
  .which b {
    font: var(--sk-weight, 500) calc(24 * var(--u))/1.3 var(--nib-display, 'Fraunces'), serif;
  }
  .which span {
    color: var(--nib-muted);
  }
  .next {
    display: flex;
    flex: none;
    align-items: center;
    gap: calc(8 * var(--u));
    height: calc(30 * var(--u));
    padding: 0 calc(14 * var(--u)) 0 calc(12 * var(--u));
    border: 0;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    background: var(--nib-glass);
    font-size: calc(13 * var(--u));
    font-weight: 600;
  }
  .next:hover {
    background: var(--nib-glass2);
  }
  .next:disabled {
    opacity: 0.6;
    cursor: default;
  }
  .along {
    display: flex;
    align-items: center;
    gap: calc(14 * var(--u));
    width: var(--sleeve);
  }
  .along small {
    flex: none;
    min-width: calc(70 * var(--u));
    color: var(--nib-muted);
    font-size: calc(12.5 * var(--u));
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  .along input {
    height: calc(24 * var(--u));
    margin: 0;
    appearance: none;
    cursor: pointer;
  }
  /* (the volume's own groove and knob, FullScreen.svelte: dark on dark it couldn't be seen) */
  .along input::-webkit-slider-runnable-track {
    --lit: calc(var(--sk-knob-w, 10) / 2 * var(--u) + (100% - var(--sk-knob-w, 10) * var(--u)) * var(--part));
    height: calc(var(--sk-vol-h, 6) * var(--u));
    border-radius: 6px;
    background:
      var(--sk-vol-fill, var(--sk-fill, linear-gradient(var(--nib-brass), var(--nib-brass)))) 0 0 / var(--lit) 100% no-repeat,
      var(--sk-vol-groove, color-mix(in srgb, var(--nib-ink) 13%, transparent));
    box-shadow: var(--sk-vol-dent, inset 0 1px 1px color-mix(in srgb, var(--nib-shadow) 45%, transparent));
  }
  .along input::-webkit-slider-thumb {
    appearance: none;
    width: calc(var(--sk-knob-w, 10) * var(--u));
    height: calc(var(--sk-knob-h, 20) * var(--u));
    margin-top: calc((var(--sk-vol-h, 6) - var(--sk-knob-h, 20)) / 2 * var(--u));
    border-radius: var(--sk-knob-r, calc(4 * var(--u)));
    background: var(
      --sk-knob,
      linear-gradient(var(--sk-play-ink, var(--nib-brass)), var(--sk-play-ink, var(--nib-brass))) center / 60% 2px no-repeat,
      var(--sk-play, var(--nib-knob))
    );
    box-shadow: var(--sk-knob-edge, 0 0 0 1px var(--sk-knob-rim, color-mix(in srgb, var(--nib-ink) 42%, transparent)), 0 3px 8px -2px rgba(0, 0, 0, 0.7));
    clip-path: var(--sk-knob-cut, none);
    opacity: var(--sk-knob-rest, 1);
  }
  .along input:is(:hover, :focus-visible)::-webkit-slider-thumb {
    opacity: 1;
  }
  .along input:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
    border-radius: 6px;
  }
  /* (nothing to show: said where the first sleeve would have begun, in line with the field) */
  p {
    align-self: stretch;
    margin: calc(14 * var(--u)) calc(14 * var(--u));
    overflow-wrap: anywhere;
    color: var(--nib-muted);
  }
  /* (no room beside the controls: on a panel of its own over what's there; solid, with no blur to work out) */
  @container (max-width: 1180px) {
    .picker {
      box-sizing: border-box;
      --wide: clamp(300px, 34cqi, 400px);
      --sleeve: min(calc(var(--wide) - 32px), calc((100vh - 392px) / 1.32));
      padding: 16px;
      border-radius: var(--sk-panel-r, 22px);
      corner-shape: var(--sk-panel-c, round);
      background: var(--nib-panel);
      box-shadow:
        inset 0 0 0 1px var(--nib-line),
        0 18px 50px -12px rgba(0, 0, 0, 0.45);
    }
  }
  /* (narrow, the song under the turntable: beside the record, off the end of the bars) */
  @container (max-width: 760px) {
    .edge {
      top: 180px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .rec,
    .rec i,
    .slip,
    .slip i,
    .says {
      transition: none;
    }
  }
</style>
