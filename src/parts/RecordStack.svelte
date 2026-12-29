<!--
  What opens under a card (src/twod/drop.ts) or out of its slot (src/twod/pull.ts): the record (parts/AlbumDrop.svelte),
  and over it, like sheets laid one on another, an artist's discography (parts/ArtistShelf.svelte) and the records opened
  from there. The browsing behind stays as it was, and each sheet keeps its place: going back shows the one under it
  just as it was left, its songs scrolled where they were.
-->
<script lang="ts">
  import { onDestroy, tick } from 'svelte';
  import { pageRoomNow, paintOwn, warmPage } from '../lib/room.svelte';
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
  }
  const GONE_MS = 220;
  let ids = 0;
  // svelte-ignore state_referenced_locally (fixed for its life)
  let sheets = $state.raw<Sheet[]>([{ id: 0, kind: 'record', uri, shown, from: null }]);
  /** the top one, on its way off */
  let leaving = $state(false);
  let off: ReturnType<typeof setTimeout> | undefined;
  onDestroy(() => clearTimeout(off));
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
    if (!leaving) return;
    leaving = false;
    sheets = sheets.slice(0, -1);
  };

  async function open(kind: Sheet['kind'], uri: string, shown: Shown): Promise<void> {
    settle();
    const from = document.activeElement instanceof HTMLElement && box.contains(document.activeElement) ? document.activeElement : null;
    // (the artist whose discography this record came from: that's under it already)
    if (sheets.at(-2)?.uri === uri) return void back();
    await change([...sheets, { id: ++ids, kind, uri, shown, from }]);
    box.querySelector<HTMLElement>('.sheet:last-child .back')?.focus({ preventScroll: true });
  }

  /** One sheet back; false when there's only the record itself. */
  export function back(): boolean {
    settle();
    const gone = sheets.at(-1)!;
    if (sheets.length < 2) return false;
    leaving = true;
    off = setTimeout(
      () => void change(sheets.slice(0, -1)).then(() => gone.from?.isConnected && box.contains(document.activeElement ?? null) === false && gone.from.focus({ preventScroll: true })),
      still() ? 0 : GONE_MS,
    );
    return true;
  }

  /** An artist's discography over what's there (Spotify's right-click asked for it, twod/drop.ts). */
  export function artist(uri: string): void {
    if (sheets[top]?.uri !== uri) void open('artist', uri, { name: '', coverUrl: null });
  }

  /** a record opened from a discography is in its own cover's colours, as the first is (drop.ts, pull.ts) */
  function dress(node: HTMLElement, sheet: Sheet) {
    const { coverUrl } = sheet.shown;
    if (sheet.id === 0 || sheet.kind !== 'record' || !coverUrl) return;
    paintOwn(node, pageRoomNow(sheet.uri));
    void warmPage(sheet.uri, coverUrl).then((room) => node.isConnected && room && paintOwn(node, room));
  }
</script>

<div class="stack" class:sleeve={variant === 'sleeve'} class:deep={sheets.length > 1} bind:this={box}>
  {#each sheets as sheet, i (sheet.id)}
    <div class="sheet" class:under={i < top} class:over={i > 0} class:leaving={i > top} inert={i > top} use:dress={sheet}>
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
          flip={i ? undefined : flip}
          onartist={(uri, name) => void open('artist', uri, { name, coverUrl: null })}
        />
      {:else}
        <ArtistShelf {spotify} {variant} uri={sheet.uri} name={sheet.shown.name} {onclose} onback={back} onrecord={(uri, shown) => void open('record', uri, shown)} />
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
      transform: translateX(36px);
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
