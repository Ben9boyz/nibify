// The clearer cover behind the room (Settings → Colours → Blur: Less, Almost none; src/lib/coverColours.ts coverBehind): the
// new song's colours never wait long for it.
import { flushSync } from 'svelte';
import type { Look } from '../src/lib/coverColours';
import { startRoom } from '../src/lib/room.svelte';
import { setCoverBlur, setLook } from '../src/lib/settings.svelte';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const clear = vi.hoisted(() => ({ give: (_: unknown) => {}, asked: 0 }));
const picture = (name: string) => ({ picture: `data:${name}`, shows: ['#303030', '#101010'] });
vi.mock('../src/lib/gradeAside', async (actual) => ({
  ...(await actual<object>()),
  graded: async (_: unknown, blur: string) => {
    if (blur === 'deep') return { dark: picture('deep'), light: picture('deep') };
    clear.asked++;
    return new Promise((done) => (clear.give = done));
  },
}));
class Pic {
  onload: () => void = () => {};
  set src(_: string) {
    queueMicrotask(() => this.onload());
  }
}
const root = document.documentElement;
const behind = () => (flushSync(), root.style.getPropertyValue('--nib-cover'));
let stop = () => {};
beforeEach(() => {
  clear.asked = 0;
  vi.stubGlobal('Image', Pic);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage() {}, getImageData: () => ({ data: new Uint8ClampedArray(24 * 24 * 4).fill(120) }) } as never);
});
afterEach(() => {
  stop();
  setCoverBlur('deep');
  setLook('album');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const play = (id: string) => {
  const spotify = createFakeSpotify();
  spotify.play([{ ...fakeTrack(id), coverUrl: `https://covers.test/${id}` }], null);
  stop = startRoom(spotify);
};

it('a slow one comes over the blurred one, which came with the colours', async () => {
  setCoverBlur('light');
  play('slow');
  await vi.waitFor(() => expect(behind()).toBe('url("data:deep")'));
  clear.give({ dark: picture('clear'), light: picture('clear') });
  await vi.waitFor(() => expect(behind()).toBe('url("data:clear")'));
});

it('one that’s there in time is the only one', async () => {
  setCoverBlur('light');
  play('quick');
  await vi.waitFor(() => expect(clear.asked).toBe(1));
  clear.give({ dark: picture('clear'), light: picture('clear') });
  await vi.waitFor(() => expect(behind()).not.toBe(''));
  expect(behind()).toBe('url("data:clear")');
});

it('isn’t made at all for a theme, which shows no cover', async () => {
  setCoverBlur('light');
  setLook('jazz');
  play('theme');
  await vi.waitFor(() => expect(root.style.getPropertyValue('--nib-amb')).not.toBe(''));
  await new Promise((r) => setTimeout(r, 50));
  expect(clear.asked).toBe(0);
});
