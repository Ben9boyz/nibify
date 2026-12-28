// How far the playing song is, along a line's length, as one motion as long as the song: the graphics card draws it by
// itself. Moved a little on every tick instead, the line had the list round it styled and drawn again each time.
export interface Along {
  positionMs: number;
  durationMs: number;
  paused: boolean;
}

/** the line may be this far off before it's set right (wound, or held up for a moment) */
const OFF_MS = 1200;

/** use:along={…} on a line that grows from its left end (`transform-origin: 0 50%`). */
export function along(node: HTMLElement, song: Along) {
  let run: Animation | undefined;
  let lasts = 0;
  const update = ({ positionMs, durationMs, paused }: Along) => {
    if (!(durationMs > 0) || !node.animate) return void (node.style.transform = `scaleX(${durationMs > 0 ? Math.min(1, positionMs / durationMs) : 0})`);
    if (!run || lasts !== durationMs) {
      run?.cancel();
      lasts = durationMs;
      run = node.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: durationMs, fill: 'both' });
      run.currentTime = positionMs;
    } else if (paused !== (run.playState === 'paused') || Math.abs(Number(run.currentTime) - positionMs) > OFF_MS) run.currentTime = positionMs;
    if (paused) run.pause();
    else if (run.playState === 'paused') run.play();
  };
  update(song);
  return { update, destroy: () => run?.cancel() };
}
