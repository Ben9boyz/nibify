// The next song's cover, read before it plays (src/lib/ahead.ts).
import { startAhead } from '../src/lib/ahead';
import { createFakeSpotify, fakeTrack } from '../src/spotify/fake';

const song = (n: number, cover: string) => ({ ...fakeTrack(`Song ${n}`), coverUrl: cover });
const songs = [song(1, 'cover:a'), song(2, 'cover:a'), song(3, 'cover:b'), song(4, 'cover:c')];

describe('the next cover', () => {
  let stop = () => {};
  const read = vi.fn(async (_: string) => null);
  beforeEach(() => {
    vi.useFakeTimers();
    read.mockClear();
  });
  afterEach(() => {
    stop();
    vi.useRealTimers();
  });
  const begin = (at: number) => {
    const spotify = createFakeSpotify();
    spotify.play(songs, null, at);
    stop = startAhead(spotify, { read, waitMs: 1000 });
    return spotify;
  };

  it('is read once the song has settled, and the one after it', async () => {
    const spotify = begin(1);
    expect(read).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);
    expect(read.mock.calls).toEqual([['cover:b'], ['cover:c']]);
    expect(spotify.nowPlaying().track?.coverUrl).toBe('cover:a');
  });

  it('of a song you point at in a list is read too, once you rest on it', async () => {
    begin(1);
    await vi.advanceTimersByTimeAsync(1000);
    read.mockClear();
    const of = (id: string) => `https://i.scdn.co/image/ab67616d00004851${id}`;
    document.body.innerHTML = `<div data-testid="tracklist-row"><img src="${of('aa')}"><b></b></div><div class="nib-pull"><div class="song"><img src="${of('bb')}"><b></b></div><div class="song"><b></b></div></div>`;
    const [theirs, ours, bare] = document.querySelectorAll('b') as unknown as Element[];
    const over = (el: Element) => el.dispatchEvent(new MouseEvent('pointerover', { bubbles: true }));
    over(theirs!);
    await vi.advanceTimersByTimeAsync(40);
    over(ours!); // (the first was only passed over)
    await vi.advanceTimersByTimeAsync(200);
    over(ours!.parentElement!);
    over(bare!);
    await vi.advanceTimersByTimeAsync(200);
    expect(read.mock.calls).toEqual([['https://i.scdn.co/image/ab67616d0000b273bb']]);
    document.body.innerHTML = '';
  });

  it('of anything pressed that plays is read at once: a recommended song, a card; not what has several pictures', async () => {
    begin(1);
    await vi.advanceTimersByTimeAsync(1000);
    read.mockClear();
    const of = (id: string) => `https://i.scdn.co/image/ab67616d00004851${id}`;
    document.body.innerHTML = `<div class="nib-pull"><ul><li id="a"><img src="${of('aa')}"><button></button></li></ul></div><div class="acc-card" id="b"><img src="${of('bb')}"><button></button></div><div class="acc-card" id="c"><img src="${of('cc')}"><img src="${of('dd')}"><button></button></div>`;
    for (const id of ['a', 'b', 'c']) document.querySelector(`#${id} button`)!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    expect(read.mock.calls).toEqual([['https://i.scdn.co/image/ab67616d0000b273aa'], ['https://i.scdn.co/image/ab67616d0000b273bb']]);
    document.body.innerHTML = '';
  });

  it('is left alone while you skip through songs; a record that goes on is passed by', async () => {
    const spotify = begin(0);
    await vi.advanceTimersByTimeAsync(1000);
    expect(read.mock.calls[0]).toEqual(['cover:b']); // (song 2 is of the same record)
    read.mockClear();
    spotify.next();
    await vi.advanceTimersByTimeAsync(500);
    spotify.next();
    await vi.advanceTimersByTimeAsync(1000);
    expect(read).toHaveBeenCalledExactlyOnceWith('cover:c');
  });
});
