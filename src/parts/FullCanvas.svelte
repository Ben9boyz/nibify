<!--
  The song's Canvas in full screen (lib/canvasMirror), as Settings → Turntable → Canvas video says: in the middle, the song's name
  and the buttons on top of it, or on the left, melting into the room on every side; or on the cover itself. It
  fades in once it's there and out as the song goes; a song without one leaves everything as it was.
-->
<script lang="ts">
  import { mirrorCanvas, type Mirror } from '../lib/canvasMirror';
  import type { Track } from '../spotify/adapter';

  let { track, paused, on, quiet = false, shows = $bindable(false) }: { track: Track | null; paused: boolean; on: 'room' | 'beside' | 'cover'; /** the buttons on top of it have drawn back: its foot is lit a little more */ quiet?: boolean; shows?: boolean } = $props();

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

<div class="canvas {on}" class:shows class:quiet aria-hidden="true"><canvas bind:this={node} width="9" height="16"></canvas></div>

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
    left: 50%;
    /* (every Canvas is 9 by 16) */
    aspect-ratio: 9 / 16;
    width: min(56.25vh, 43%);
    transform: translate(-50%, -50%);
    --across: linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--nib-ink) 10%, transparent) 4.8%, color-mix(in srgb, var(--nib-ink) 35%, transparent) 10.1%, color-mix(in srgb, var(--nib-ink) 68%, transparent) 15.8%, color-mix(in srgb, var(--nib-ink) 92%, transparent) 20.6%, var(--nib-ink) 24%, var(--nib-ink) 76%, color-mix(in srgb, var(--nib-ink) 92%, transparent) 79.4%, color-mix(in srgb, var(--nib-ink) 68%, transparent) 84.2%, color-mix(in srgb, var(--nib-ink) 35%, transparent) 89.9%, color-mix(in srgb, var(--nib-ink) 10%, transparent) 95.2%, transparent 100%);
    --down: linear-gradient(180deg, transparent 0%, color-mix(in srgb, var(--nib-ink) 10%, transparent) 2.8%, color-mix(in srgb, var(--nib-ink) 35%, transparent) 5.9%, color-mix(in srgb, var(--nib-ink) 68%, transparent) 9.2%, color-mix(in srgb, var(--nib-ink) 92%, transparent) 12.0%, var(--nib-ink) 14%, var(--nib-ink) 86%, color-mix(in srgb, var(--nib-ink) 92%, transparent) 88.0%, color-mix(in srgb, var(--nib-ink) 68%, transparent) 90.8%, color-mix(in srgb, var(--nib-ink) 35%, transparent) 94.1%, color-mix(in srgb, var(--nib-ink) 10%, transparent) 97.2%, transparent 100%);
    -webkit-mask-image: var(--across), var(--down);
    mask-image: var(--across), var(--down);
    -webkit-mask-composite: source-in;
    mask-composite: intersect;
  }
  /* A vignette, as Spotify has on its own: the whole of it a little into the room, its sides and foot most, so what flashes in it
     is no brighter than a lamp behind the record. */
  .beside {
    left: 20.4%;
  }
  /* (under the name and the buttons while they're up: a white Canvas took the white name with it) */
  .room::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 1;
    background: linear-gradient(180deg, transparent 30%, color-mix(in srgb, var(--nib-room) 58%, transparent) 44%, color-mix(in srgb, var(--nib-room) 74%, transparent) 54%);
  }
  .room::before,
  .room::after {
    transition: opacity 0.6s ease;
  }
  .room.quiet::before {
    opacity: 0;
  }
  .room.quiet::after {
    opacity: 0.8;
  }
  .room::after,
  .beside::after {
    content: '';
    position: absolute;
    inset: 0;
    --shade: var(--nib-room);
    background:
      linear-gradient(180deg, color-mix(in srgb, var(--shade) 34%, transparent), transparent 30%, transparent 42%, color-mix(in srgb, var(--shade) 72%, transparent) 72%, color-mix(in srgb, var(--shade) 92%, transparent) 90%),
      radial-gradient(ellipse 58% 54% at 50% 44%, transparent 22%, color-mix(in srgb, var(--shade) 46%, transparent) 62%, color-mix(in srgb, var(--shade) 88%, transparent) 100%),
      color-mix(in srgb, var(--shade) 36%, transparent);
  }
  /* fixed colour: the light along the cover's spine and edge, as on the picture under it */
  .cover {
    inset: 0;
    z-index: 1;
    border-radius: 3px;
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
