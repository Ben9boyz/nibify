<!--
  The song's Canvas in full screen (lib/canvasMirror), as Settings → Turntable → Canvas video says: behind the lyrics, in their
  column, or behind the buttons too; in the middle, the song's name and the buttons on top of it; or as the cover itself, on a tall sleeve. It
  fades in once it's there and out as the song goes; a song without one leaves everything as it was.
-->
<script lang="ts">
  import { mirrorCanvas, type Mirror } from '../lib/canvasMirror';
  import type { Track } from '../spotify/adapter';

  let { track, paused, on, quiet = false, aside = false, shows = $bindable(false) }: { track: Track | null; paused: boolean; on: 'room' | 'behind' | 'under' | 'cover'; /** the buttons on top of it have drawn back: its foot is lit a little more */ quiet?: boolean; /** no words beside it: it goes right, for a larger turntable */ aside?: boolean; shows?: boolean } = $props();

  /** how far it's turned down under words: a dark one hardly, a white one by more than half */
  const turnedDown = (light: number) => Math.round(Math.min(0.9, Math.max(0.42, 0.33 / light)) * 100) / 100;
  let down = $state(0.5);
  let node = $state<HTMLCanvasElement>();
  let mirror = $state.raw<Mirror | null>(null);
  $effect(() => {
    if (!node) return;
    const m = (mirror = mirrorCanvas(node, (s) => (shows = s), { wanted: () => on !== 'cover', is: (l) => (down = turnedDown(l)) }));
    return () => {
      m.stop();
      mirror = null;
      shows = false;
    };
  });
  $effect(() => mirror?.song(track, paused));
</script>

<div class="canvas {on}" class:shows class:quiet class:aside style:--lit={down} aria-hidden="true"><canvas bind:this={node} width="9" height="16"></canvas></div>

<style>
  .canvas {
    position: absolute;
    overflow: hidden;
    pointer-events: none;
    opacity: 0;
    /* (out a little quicker than in: the next song's own comes over it) */
    transition: opacity 0.7s ease;
  }
  .room,
  .behind,
  .under {
    --ends: linear-gradient(180deg, color-mix(in srgb, var(--nib-room) 34%, transparent), transparent 20%, transparent 76%, color-mix(in srgb, var(--nib-room) 46%, transparent));
  }
  .canvas.shows {
    opacity: 1;
    transition: opacity 1.2s ease;
  }
  .room.shows {
    transition:
      opacity 1.2s ease,
      translate 0.7s cubic-bezier(0.22, 0.8, 0.2, 1);
  }
  canvas {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  /* The whole tall picture, as high as the window, and clear of the words beside it. It has no edge anywhere:
     eased away to nothing on every side, it melts into the room. (Its colours aren't spilled round it: stretched from a few
     pixels, they twinkled with every picture.) */
  .room {
    --across: linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--nib-ink) 10%, transparent) 2.6%, color-mix(in srgb, var(--nib-ink) 35%, transparent) 5.5%, color-mix(in srgb, var(--nib-ink) 68%, transparent) 8.7%, color-mix(in srgb, var(--nib-ink) 92%, transparent) 11.4%, var(--nib-ink) 13.5%, var(--nib-ink) 86.5%, color-mix(in srgb, var(--nib-ink) 92%, transparent) 88.6%, color-mix(in srgb, var(--nib-ink) 68%, transparent) 91.3%, color-mix(in srgb, var(--nib-ink) 35%, transparent) 94.5%, color-mix(in srgb, var(--nib-ink) 10%, transparent) 97.4%, transparent 100%);
    --down: linear-gradient(180deg, transparent 0%, color-mix(in srgb, var(--nib-ink) 10%, transparent) 2.8%, color-mix(in srgb, var(--nib-ink) 35%, transparent) 5.9%, color-mix(in srgb, var(--nib-ink) 68%, transparent) 9.2%, color-mix(in srgb, var(--nib-ink) 92%, transparent) 12.0%, var(--nib-ink) 14%, var(--nib-ink) 86%, color-mix(in srgb, var(--nib-ink) 92%, transparent) 88.0%, color-mix(in srgb, var(--nib-ink) 68%, transparent) 90.8%, color-mix(in srgb, var(--nib-ink) 35%, transparent) 94.1%, color-mix(in srgb, var(--nib-ink) 10%, transparent) 97.2%, transparent 100%);
    -webkit-mask-image: var(--across), var(--down);
    mask-image: var(--across), var(--down);
    -webkit-mask-composite: source-in;
    mask-composite: intersect;
  }
  .room {
    top: 50%;
    left: 0;
    /* (its middle, across the window. Moved over by the graphics card: by `left`, its soft edges were drawn again for every step) */
    --at: 50cqw;
    /* (every Canvas is 9 by 16) */
    aspect-ratio: 9 / 16;
    width: min(56.25vh, 43%);
    translate: calc(var(--at) - 50%) -50%;
  }
  .room {
    transition:
      opacity 0.7s ease,
      translate 0.7s cubic-bezier(0.22, 0.8, 0.2, 1);
  }
  .room.aside {
    --at: 73cqw;
  }
  /* (under the name and the buttons while they're up: a white Canvas took the white name with it) */
  .room::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 1;
    background: linear-gradient(180deg, transparent 8%, color-mix(in srgb, var(--nib-room) 22%, transparent) 16%, color-mix(in srgb, var(--nib-room) 52%, transparent) 24%, color-mix(in srgb, var(--nib-room) 68%, transparent) 31%, color-mix(in srgb, var(--nib-room) 76%, transparent) 40%, color-mix(in srgb, var(--nib-room) 76%, transparent) 66%, color-mix(in srgb, var(--nib-room) 60%, transparent) 80%, color-mix(in srgb, var(--nib-room) 60%, transparent));
  }
  .room::before {
    /* (the picture is turned down as well: with all of this shade nothing of it was seen) */
    opacity: 0.45;
    transition: opacity 0.6s ease;
  }
  /* (both only where the name goes down to its foot, FullScreen .middle: in a narrower window it stays up, and the shade under it) */
  @container (min-width: 1180.02px) {
    .room.quiet::before {
      opacity: 0;
    }
  }
  /* (its own shade, and over it the one behind the lyrics has: the owner's ask) */
  .room::after {
    content: '';
    position: absolute;
    inset: 0;
    background: var(--ends), linear-gradient(180deg, color-mix(in srgb, var(--nib-room) 38%, transparent), transparent 22%, transparent 52%, color-mix(in srgb, var(--nib-room) 48%, transparent) 63%, color-mix(in srgb, var(--nib-room) 72%, transparent) 71%, color-mix(in srgb, var(--nib-room) 84%, transparent) 82%, color-mix(in srgb, var(--nib-room) 92%, transparent) 94%);
  }
  /* fixed colour: the light along the cover's spine and edge, as on the picture under it */
  .cover {
    inset: 0;
    z-index: 1;
    border-radius: 3px;
  }
  /* (all of the window's height, from the right: the words' column, beginning behind the buttons; or from the turntable on. It's turned down for the words as far as it's
     light, and as dark with no words on, the owner's ask: under a shade dark enough for every Canvas their colours went grey) */
  .behind,
  .under {
    inset: 0 0 0 auto;
    width: 58%;
    /* (one fade, as long on the screen for both) */
    --in: linear-gradient(90deg, transparent, color-mix(in srgb, var(--nib-ink) 12%, transparent) 2.6cqw, color-mix(in srgb, var(--nib-ink) 50%, transparent) 5.9cqw, color-mix(in srgb, var(--nib-ink) 88%, transparent) 9.2cqw, var(--nib-ink) 11.9cqw);
    -webkit-mask-image: var(--in);
    mask-image: var(--in);
  }
  /* (a part of it is behind the turntable, the owner's ask; what comes out from there is all there, not still fading in) */
  .behind {
    width: 66%;
  }
  .behind.aside {
    width: 56%;
  }
  .room canvas,
  .behind canvas,
  .under canvas {
    filter: brightness(var(--lit)) saturate(1.12);
    transition: filter 0.9s ease;
  }
  .behind canvas {
    object-position: 50% 14%;
  }
  .under canvas {
    /* (they're wider than the picture, so not all of it is seen: more of its top, where the faces are, the owner's ask) */
    object-position: 50% 0;
  }
  .behind::after,
  .under::after {
    content: '';
    position: absolute;
    inset: 0;
    background: var(--ends);
  }
  @container (min-width: 1180.02px) {
    .under {
      width: min(78vh, 52%);
    }
  }
  /* (the whole of it: the sleeve is as tall as it, the record still in it to the right. In a narrower window it's the square one's) */
  @container (min-width: 1180.02px) {
    .cover {
      inset: 50% 0 auto auto;
      width: min(100%, 47vh);
      aspect-ratio: 9 / 16;
      translate: 0 -50%;
      /* (its shadow, on the record) */
      box-shadow:
        3px 2px 5px rgba(0, 0, 0, 0.32),
        16px 10px 30px -6px rgba(0, 0, 0, 0.55),
        0 26px 44px -16px rgba(0, 0, 0, 0.6);
    }
    :global(.slv[data-size='45']) .cover {
      right: -25%;
      width: min(163%, 47vh);
    }
  }
  .cover::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    /* fixed colour: the sleeve's own light and fold */
    background: linear-gradient(90deg, rgba(255, 255, 255, 0.16), rgba(0, 0, 0, 0.2) 1.6%, transparent 3%), linear-gradient(125deg, rgba(255, 255, 255, 0.1), transparent 42%);
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.07);
  }
  @media (prefers-reduced-motion: reduce) {
    .canvas {
      display: none;
    }
  }
</style>
