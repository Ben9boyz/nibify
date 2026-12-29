// Songs into the queue, said with Undo beside it (undo.ts): dropped on the player, a song's ＋, the sidebar's menu.
import type { SpotifyAdapter } from '../spotify/adapter';
import { offer } from './undo';

/** Throws when Spotify refuses. `next`: before what's queued already, and what to say then. */
export async function queueUp(spotify: SpotifyAdapter, uris: string[], text: string, next?: string): Promise<void> {
  const had = new Set(spotify.queue().queued.map((q) => q.uid));
  await spotify.addToQueue(uris);
  let where = '';
  if (next && had.size) {
    const first = await toFront(spotify, uris.length, had);
    text = first ? next : `${text}, at the end`;
    where = first ? ', next' : `, couldn't be put first (${had.size} there)`;
  }
  offer({ what: `queued ${uris.length}${where}`, text, undone: 'Taken out of the queue again', sorry: "They're no longer in the queue", back: () => takeOut(spotify, uris, had) });
}

/** Spotify adds at the end, and shows it a moment later. Not all of them shown (a long queue): left where they are. */
export async function toFront(spotify: SpotifyAdapter, many: number, had: Set<string>): Promise<boolean> {
  for (let i = 0; i < 15; i++) {
    const mine = spotify.queue().queued.filter((q) => !had.has(q.uid)).map((q) => q.uid);
    if (mine.length >= many) {
      return spotify.moveInQueue(mine.slice(-many), 0).then(
        () => true,
        () => false,
      );
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  return false;
}

/** Takes out as many of each song as were put in, the last ones first, and none that were there before. Spotify shows
 *  only the beginning of a long queue: what's taken out makes room for the rest to show. */
async function takeOut(spotify: SpotifyAdapter, uris: string[], had: Set<string>): Promise<void> {
  const left = new Map<string, number>();
  for (const u of uris) left.set(u, (left.get(u) ?? 0) + 1);
  const mine = () => {
    const out: string[] = [];
    for (const q of [...spotify.queue().queued].reverse()) {
      const n = left.get(q.track.uri) ?? 0;
      if (!n || had.has(q.uid)) continue;
      left.set(q.track.uri, n - 1);
      out.push(q.uid);
    }
    return out;
  };
  let found = mine();
  if (!found.length) throw new Error('none of them there');
  for (let i = 0; found.length && i < 40; i++) {
    await spotify.removeFromQueue(found);
    for (const uid of found) had.add(uid); // (still shown for a moment, maybe)
    await new Promise((r) => setTimeout(r, 120));
    found = mine();
  }
}
