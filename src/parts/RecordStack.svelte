<!--
  What opens under a card (src/twod/drop.ts) or out of its slot (src/twod/pull.ts): the record (parts/AlbumDrop.svelte),
  and over it, like sheets laid one on another, an artist's discography (parts/ArtistShelf.svelte) and the records opened
  from there or from under another record's songs (parts/MoreBy.svelte). The browsing behind stays as it was, and each sheet keeps its place: going back shows the one under it
  just as it was left, its songs scrolled where they were.
-->
<script lang="ts">
  import { onDestroy, tick } from 'svelte';
  import { dressIn, warmPage } from '../lib/room.svelte';
  import { onceDrawn, stepInto } from '../lib/focus';
  import { readRecord } from '../lib/records';
  import type { SpotifyAdapter } from '../spotify/adapter';
  import type { Flip } from '../twod/pull';
  import AlbumDrop from './AlbumDrop.svelte';
  import ArtistShelf from './ArtistShelf.svelte';

  interface Shown {
    name: string;
    coverUrl: string | null;
  }
  let {
    spotify,
    uri,
    shown = { name: '', coverUrl: null },
    onclose,
    onfill,
    onready,
    variant = 'drop',
    start = 0,
    flip,
  }: {
    spotify: SpotifyAdapter;
    uri: string;
    shown?: Shown;
    /** `leaving`: a page was opened from it, so there's nothing to go back to */
    onclose: (leaving?: boolean) => void;
    /** just before its size may change, and once it has */
    onfill?: () => void;
    onready?: () => void;
    variant?: 'drop' | 'sleeve';
    /** how far the record's songs are scrolled from the start (twod/drop.ts, back from a page) */
    start?: number;
    /** to the cover before (-1) or after (1) this one, in what's open now (twod/drop.ts) */
    flip?: Flip;
  } = $props();

  interface Sheet {
    id: number;
    kind: 'record' | 'artist';
    uri: string;
    shown: Shown;
    /** what it was opened from, which gets the focus back */
    from: HTMLElement | null;
    /** a record out of a discography: those it stood among */
    among?: readonly { uri: string; name: string; coverUrl: string | null }[];
    /** flipped to, from that side, in place of that sheet */
    way?: -1 | 1;
    instead?: number;
  }
  const GONE_MS = 220;
  let ids = 0;
  // svelte-ignore state_referenced_locally (fixed for its life)
  let sheets = $state.raw<Sheet[]>([{ id: 0, kind: 'record', uri, shown, from: null }]);
  /** the top one, on its way off */
  let leaving = $state(false);
  let off: ReturnType<typeof setTimeout> | undefined;
  onDestroy(() => (clearTimeout(off), clearTimeout(covered), focusing()));
  let box: HTMLElement;

  const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** the sheet in sight (while the top one leaves, the one under it) */
  const top = $derived(sheets.length - (leaving ? 2 : 1));

  /** changes the sheets, the covers around it sliding to where that puts them */
  async function change(next: Sheet[]): Promise<void> {
    onfill?.();
    leaving = false;
    sheets = next;
    await tick();
    onready?.();
  }
  /** takes off at once one that was on its way */
  const settle = () => {
    clearTimeout(off);
    clearTimeout(covered);
    // (flipped a moment ago: the one before is still there, under the one laid over it)
    if (sheets.length > 1 && sheets.at(-1)!.instead === sheets.at(-2)!.id) sheets = sheets.toSpliced(-2, 1);
    if (!leaving) return;
    leaving = false;
    sheets = sheets.slice(0, -1);
  };

  async function open(kind: Sheet['kind'], uri: string, shown: Shown, among?: Sheet['among']): Promise<void> {
    settle();
    const from = document.activeElement instanceof HTMLElement && box.contains(document.activeElement) ? document.activeElement : null;
    // (the artist whose discography this record came from: that's under it already)
    if (sheets.at(-2)?.uri === uri) return void back();
    await change([...sheets, { id: ++ids, kind, uri, shown, from, among }]);
    box.querySelector<HTMLElement>('.sheet:last-child .back')?.focus({ preventScroll: true });
  }

  /** One sheet back; false when there's only the record itself. */
  export function back(): boolean {
    settle();
    const gone = sheets.at(-1)!;
    if (sheets.length < 2) return false;
    leaving = true;
    off = setTimeout(
      () =>
        void change(sheets.slice(0, -1)).then(() => {
          // (flipped on since: the cover of the one you ended on, wherever the discography is scrolled)
          const on = gone.way ? box.querySelector<HTMLElement>(`.sheet:last-child [data-record="${CSS.escape(gone.uri)}"]`) : gone.from;
          if (gone.way) on?.scrollIntoView?.({ block: 'nearest' });
          if (on?.isConnected && !box.contains(document.activeElement)) on.focus({ preventScroll: true });
        }),
      still() ? 0 : GONE_MS,
    );
    return true;
  }

  /** An artist's discography over what's there (Spotify's right-click asked for it, twod/drop.ts). */
  export function artist(uri: string): void {
    if (sheets[top]?.uri !== uri) void open('artist', uri, { name: '', coverUrl: null });
  }

  const FLIP_MS = 340;
  let covered: ReturnType<typeof setTimeout> | undefined;
  let focusing = () => {};
  /** the record before or after the top one, among those it came from */
  const beside = (way: -1 | 1) => {
    const { among, uri } = sheets.at(-1)!;
    const i = among?.findIndex((r) => r.uri === uri) ?? -1;
    return i < 0 ? undefined : among![i + way];
  };
  const readOn = (way: -1 | 1) => {
    const next = beside(way);
    if (!next) return;
    readRecord(spotify, next.uri).catch(() => {});
    if (next.coverUrl) void warmPage(next.uri, next.coverUrl);
  };
  /** through an artist's records, one opened from their discography: laid over the one before, which then goes */
  const amongThem: Flip = {
    can: (way) => !!beside(way),
    ahead: readOn,
    go(way, button = false) {
      settle();
      const next = beside(way);
      if (!next) return;
      const { among, id } = sheets.at(-1)!;
      void change([...sheets, { id: ++ids, kind: 'record', uri: next.uri, shown: { name: next.name, coverUrl: next.coverUrl }, from: null, among, way, instead: id }]);
      covered = setTimeout(() => (settle(), readOn(way)), FLIP_MS);
      focusing();
      focusing = onceDrawn(() => {
        const pressed = button && box.querySelector<HTMLElement>(`.sheet:last-child .flip${way > 0 ? '.next' : ':not(.next)'}:not(:disabled)`);
        const panel = box.closest<HTMLElement>('.nib-drop, .nib-pull');
        if (pressed) pressed.focus({ preventScroll: true });
        else if (panel) stepInto(panel);
      });
    },
  };
  /** what the arrow keys flip through now: the covers in the view, an artist's records, or nothing (a discography) */
  export function flipping(): Flip | undefined {
    const now = sheets[top]!;
    return top === 0 ? flip : now.kind === 'record' ? amongThem : undefined;
  }

  /** what lies under that sheet (flipped on, the one before is still there for a moment: not that one) */
  const under = (i: number): string => {
    const to = sheets[i - 1];
    return !to ? '' : sheets[i]!.instead === to.id ? under(i - 1) : to.shown.name;
  };

  /** a record opened from a discography is in its own cover's colours, as the first is (drop.ts, pull.ts) */
  function dress(node: HTMLElement, sheet: Sheet) {
    const { coverUrl } = sheet.shown;
    if (sheet.id === 0 || sheet.kind !== 'record' || !coverUrl) return;
    dressIn(node, sheet.uri, coverUrl);
  }
</script>

<div class="stack" class:sleeve={variant === 'sleeve'} class:deep={sheets.length > 1} bind:this={box}>
  {#each sheets as sheet, i (sheet.id)}
    <div class="sheet" class:under={i < top} class:over={i > 0} class:leaving={i > top} inert={i > top} class:flipped={!!sheet.way} style:--side={sheet.way === -1 ? -1 : undefined} use:dress={sheet}>
      {#if sheet.kind === 'record'}
        <AlbumDrop
          {spotify}
          {variant}
          uri={sheet.uri}
          shown={sheet.shown}
          {onclose}
          {onfill}
          {onready}
          start={i ? 0 : start}
          onback={i ? back : undefined}
          backTo={under(i)}
          flip={i ? (sheet.among && sheet.among.length > 1 ? amongThem : undefined) : flip}
          onartist={(uri, name) => void open('artist', uri, { name, coverUrl: null })}
          onrecord={(uri, shown, among) => void open('record', uri, shown, among)}
        />
      {:else}
        <ArtistShelf {spotify} {variant} uri={sheet.uri} name={sheet.shown.name} {onclose} onback={back} backTo={under(i)} onrecord={(uri, shown, among) => void open('record', uri, shown, among)} />
      {/if}
    </div>
  {/each}
</div>

<style>
  .stack {
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  }
  .stack.sleeve,
  .stack.sleeve .sheet {
    height: 100%;
    border-radius: inherit;
  }
  .sheet {
    grid-area: 1 / 1;
    display: grid;
    grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    min-width: 0;
    min-height: 0;
  }
  /* (still there, its songs where they were left; hidden once the one over it has come in) */
  .sheet.under {
    /* (skipped whole, out of the keyboard's reach too: `visibility` or `inert` is handed down to each of its songs,
       a thousand things to style again as the one over it moves; as tall as it was, or the drop-down would shrink) */
    content-visibility: hidden;
    contain-intrinsic-size: auto none;
    transition: content-visibility 0s 260ms allow-discrete;
  }
  .sheet.over {
    animation: lay 340ms cubic-bezier(0.16, 1, 0.3, 1);
  }
  .sheet.leaving {
    pointer-events: none;
    animation: lift 220ms cubic-bezier(0.4, 0, 0.7, 0.4) forwards;
  }
  /* (solid almost at once: two sheets half seen through each other can't be read) */
  @keyframes lay {
    from {
      opacity: 0;
      transform: translateX(calc(36px * var(--side, 1)));
    }
    22% {
      opacity: 1;
    }
  }
  @keyframes lift {
    to {
      opacity: 0;
      transform: translateX(36px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .sheet.over,
    .sheet.leaving {
      animation: none;
    }
    .sheet.under {
      transition: none;
    }
  }
</style>
