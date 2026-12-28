// The line that says how far the playing song is (src/lib/along.ts): one motion for the whole song, set right only when it must be.
import { along } from '../src/lib/along';

function line() {
  const run = { currentTime: 0, playState: 'running', pause: vi.fn(() => void (run.playState = 'paused')), play: vi.fn(() => void (run.playState = 'running')), cancel: vi.fn() };
  const node = document.createElement('i');
  node.animate = vi.fn(() => run as unknown as Animation);
  return { node, run };
}

it('runs once for the whole song, however often the time is read', () => {
  const { node, run } = line();
  const { update } = along(node, { positionMs: 5000, durationMs: 200_000, paused: false });
  expect(run.currentTime).toBe(5000);
  run.currentTime = 5700;
  update({ positionMs: 5650, durationMs: 200_000, paused: false });
  expect(run.currentTime).toBe(5700); // (left alone: near enough)
  expect(node.animate).toHaveBeenCalledTimes(1);
});

it('follows a wind, a pause and the next song', () => {
  const { node, run } = line();
  const { update, destroy } = along(node, { positionMs: 0, durationMs: 200_000, paused: false });
  update({ positionMs: 90_000, durationMs: 200_000, paused: false });
  expect(run.currentTime).toBe(90_000);
  update({ positionMs: 90_300, durationMs: 200_000, paused: true });
  expect(run.playState).toBe('paused');
  update({ positionMs: 90_300, durationMs: 200_000, paused: false });
  expect(run.playState).toBe('running');
  update({ positionMs: 0, durationMs: 180_000, paused: false });
  expect(node.animate).toHaveBeenCalledTimes(2);
  destroy();
  expect(run.cancel).toHaveBeenCalled();
});

it('simply stands where the song is without animations', () => {
  const node = document.createElement('i');
  Object.assign(node, { animate: undefined });
  along(node, { positionMs: 50, durationMs: 200, paused: false });
  expect(node.style.transform).toBe('scaleX(0.25)');
});
