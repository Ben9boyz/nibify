import { drawn } from '../src/lib/shade';

it('waits for the card to be done, and goes on where it can’t be asked or is gone', async () => {
  let looks = 0;
  const gone = vi.fn();
  const card = (more = {}) => ({ flush: vi.fn(), isContextLost: () => false, ...more }) as unknown as WebGLRenderingContext;
  await drawn(card({ fenceSync: () => ({}), getSyncParameter: () => (++looks < 3 ? 0x9118 : 0x9119), deleteSync: gone }));
  expect(looks).toBe(3);
  expect(gone).toHaveBeenCalledTimes(1);
  await drawn(card());
  await drawn(card({ fenceSync: () => ({}), isContextLost: () => true, deleteSync: gone }));
  expect(gone).toHaveBeenCalledTimes(2);
});
