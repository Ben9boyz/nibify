<!--
  The song's Canvas in full screen (lib/canvasMirror), as Settings → Turntable → Canvas video says: in the middle, the song's name
  and the buttons on top of it, or on the left, melting into the room on every side; whole, on a card (FullScreen .card); or as the cover itself, on a tall sleeve. It
  fades in once it's there and out as the song goes; a song without one leaves everything as it was.
-->
<script lang="ts">
  import { mirrorCanvas, type Mirror } from '../lib/canvasMirror';
  import type { Track } from '../spotify/adapter';

  let { track, paused, on, quiet = false, low = false, aside = false, shows = $bindable(false) }: { track: Track | null; paused: boolean; on: 'room' | 'beside' | 'cover' | 'card'; /** the buttons on top of it have drawn back: its foot is lit a little more */ quiet?: boolean; /** those buttons are at its foot, not in the middle of it */ low?: boolean; /** no words beside it: it goes right, for a larger turntable */ aside?: boolean; shows?: boolean } = $props();

  let node = $state<HTMLCanvasElement>();
  let mirror = $state.raw<Mirror | null>(null);
  $effect(() => {
    if (!node) return;
    const m = (mirror = mirrorCanvas(node, (s) => (shows = s)));
    return () => {
      m.stop();
      mirror = null;
      shows = false;
    };
  });
  $effect(() => mirror?.song(track, paused));
</script>

<div class="canvas {on}" class:shows class:quiet class:low class:aside aria-hidden="true"><canvas bind:this={node} width="9" height="16"></canvas></div>

<style>
  .canvas {
    position: absolute;
    overflow: hidden;
    pointer-events: none;
    opacity: 0;
    /* (out a little quicker than in: the next song's own comes over it) */
    transition: opacity 0.7s ease;
  }
  .canvas.shows {
    opacity: 1;
    transition: opacity 1.2s ease;
  }
  .room.shows,
  .beside.shows {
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
  .room,
  .beside {
    top: 50%;
    left: 0;
    /* (its middle, across the window. Moved over by the graphics card: by `left`, its soft edges were drawn again for every step) */
    --at: 50cqw;
    /* (every Canvas is 9 by 16) */
    aspect-ratio: 9 / 16;
    width: min(56.25vh, 43%);
    translate: calc(var(--at) - 50%) -50%;
    --across: linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--nib-ink) 10%, transparent) 2.6%, color-mix(in srgb, var(--nib-ink) 35%, transparent) 5.5%, color-mix(in srgb, var(--nib-ink) 68%, transparent) 8.7%, color-mix(in srgb, var(--nib-ink) 92%, transparent) 11.4%, var(--nib-ink) 13.5%, var(--nib-ink) 86.5%, color-mix(in srgb, var(--nib-ink) 92%, transparent) 88.6%, color-mix(in srgb, var(--nib-ink) 68%, transparent) 91.3%, color-mix(in srgb, var(--nib-ink) 35%, transparent) 94.5%, color-mix(in srgb, var(--nib-ink) 10%, transparent) 97.4%, transparent 100%);
    --down: linear-gradient(180deg, transparent 0%, color-mix(in srgb, var(--nib-ink) 10%, transparent) 2.8%, color-mix(in srgb, var(--nib-ink) 35%, transparent) 5.9%, color-mix(in srgb, var(--nib-ink) 68%, transparent) 9.2%, color-mix(in srgb, var(--nib-ink) 92%, transparent) 12.0%, var(--nib-ink) 14%, var(--nib-ink) 86%, color-mix(in srgb, var(--nib-ink) 92%, transparent) 88.0%, color-mix(in srgb, var(--nib-ink) 68%, transparent) 90.8%, color-mix(in srgb, var(--nib-ink) 35%, transparent) 94.1%, color-mix(in srgb, var(--nib-ink) 10%, transparent) 97.2%, transparent 100%);
    -webkit-mask-image: var(--across), var(--down);
    mask-image: var(--across), var(--down);
    -webkit-mask-composite: source-in;
    mask-composite: intersect;
  }
  /* The picture itself is as clear as in Spotify's own panel, and shaded as it is there: only its top, and its foot, where it
     goes over into the room. (It was shaded all over as well, and looked washed out: the owner's picture of the two.) */
  .room,
  .beside {
    transition:
      opacity 0.7s ease,
      translate 0.7s cubic-bezier(0.22, 0.8, 0.2, 1);
  }
  .room.aside,
  .beside.aside {
    --at: 73cqw;
  }
  /* (under the name and the buttons while they're up: a white Canvas took the white name with it) */
  .room::before,
  .beside::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 1;
    background: linear-gradient(180deg, transparent 8%, color-mix(in srgb, var(--nib-room) 22%, transparent) 16%, color-mix(in srgb, var(--nib-room) 52%, transparent) 24%, color-mix(in srgb, var(--nib-room) 68%, transparent) 31%, color-mix(in srgb, var(--nib-room) 76%, transparent) 40%, color-mix(in srgb, var(--nib-room) 76%, transparent) 66%, color-mix(in srgb, var(--nib-room) 60%, transparent) 80%, color-mix(in srgb, var(--nib-room) 60%, transparent));
  }
  .room::before {
    transition: opacity 0.6s ease;
  }
  /* (both only where the name goes down to its foot, FullScreen .middle: in a narrower window it stays up, and the shade under it) */
  @container (min-width: 1180.02px) {
    /* (on the left, turntable and name in one column beside it, FullScreen .column. A narrower window has the turntable
       there, and it was the sleeve that hid the video: there it stands where the other choice has it) */
    .beside,
    .beside.aside {
      --at: 20.4cqw;
    }
    .beside::before {
      content: none;
    }
    .room.low::before {
      background: linear-gradient(180deg, transparent 33%, color-mix(in srgb, var(--nib-room) 40%, transparent) 40%, color-mix(in srgb, var(--nib-room) 66%, transparent) 46%, color-mix(in srgb, var(--nib-room) 80%, transparent) 56%, color-mix(in srgb, var(--nib-room) 90%, transparent) 74%);
    }
    .room.quiet::before {
      opacity: 0;
    }
  }
  .room::after,
  .beside::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg, color-mix(in srgb, var(--nib-room) 38%, transparent), transparent 22%, transparent 52%, color-mix(in srgb, var(--nib-room) 48%, transparent) 63%, color-mix(in srgb, var(--nib-room) 72%, transparent) 71%, color-mix(in srgb, var(--nib-room) 84%, transparent) 82%, color-mix(in srgb, var(--nib-room) 92%, transparent) 94%);
  }
  /* fixed colour: the light along the cover's spine and edge, as on the picture under it */
  .cover {
    inset: 0;
    z-index: 1;
    border-radius: 3px;
  }
  .card {
    inset: 0;
  }
  /* (the whole of it: the sleeve is as tall as it, the record still in it to the right. In a narrower window it's the square one's) */
  @container (min-width: 1180.02px) {
    .cover {
      inset: 50% 0 auto auto;
      width: min(100%, 47vh);
      aspect-ratio: 9 / 16;
      translate: 0 -50%;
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
