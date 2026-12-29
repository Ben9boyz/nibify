// Playlists moved into folders, put back where they were. Spotify keeps no note of where that was, so it's taken down
// before the move; and its library says nothing when a move fails, so each is looked for afterwards.
import type { Unsubscribe } from '../spotify/adapter';

export interface Row {
  uri: string;
  type?: string;
  items?: Row[];
}
type Where = { after: { uri: string } | 'end' } | { before: { uri: string } };
/** as much of Spotify's RootlistAPI as this needs */
export interface Rootlist {
  getContents(o: object): Promise<{ items?: Row[] }>;
  move(items: { uri: string }[], where: Where): Promise<unknown>;
}

interface Place {
  uri: string;
  folder: string | null;
  before: Row[];
  after: Row[];
}

function placeOf(rows: Row[], uri: string, folder: string | null = null): Place | null {
  const i = rows.findIndex((r) => r.uri === uri);
  if (i >= 0) return { uri, folder, before: rows.slice(0, i), after: rows.slice(i + 1) };
  for (const r of rows) {
    const found = r.items && placeOf(r.items, uri, r.uri);
    if (found) return found;
  }
  return null;
}
const order = (rows: Row[]): string[] => rows.flatMap((r) => [r.uri, ...order(r.items ?? [])]);

/** Takes down where these are now. What it comes to puts them back there; that rejects when one couldn't be. */
export async function rememberPlaces(R: Rootlist, uris: string[]): Promise<() => Promise<void>> {
  const tree = (await R.getContents({})).items ?? [];
  // (from the top down: the one before has its place again when the next asks for it)
  const all = order(tree);
  const places = [...uris].sort((a, b) => all.indexOf(a) - all.indexOf(b)).map((u) => placeOf(tree, u)).filter((p): p is Place => !!p);
  return async () => {
    let lost = 0;
    // (the library as the last look at it found it: a big one isn't read more than once a move)
    let now = (await R.getContents({})).items ?? [];
    for (const p of places) {
      const r = await putBack(R, p, now);
      now = r.now;
      if (!r.there) lost++;
    }
    if (lost) throw new Error(`${lost} couldn't be put back`);
  };
}

async function putBack(R: Rootlist, { uri, folder, before, after }: Place, tree: Row[]): Promise<{ there: boolean; now: Row[] }> {
  const still = (r: Row | undefined): r is Row => !!r && r.uri !== uri && placeOf(tree, r.uri)?.folder === folder;
  // (after a folder is inside it, for Spotify: only after a playlist does it stay beside it)
  const beside = (r: Row | undefined): r is Row => still(r) && r.type !== 'folder';
  const last = before.at(-1);
  const ways: Where[] = [];
  if (beside(last)) ways.push({ after: { uri: last.uri } });
  if (!last && folder) ways.push({ after: { uri: folder } });
  // (the first one after it that's there: those between, moved too, come back in their turn)
  const next = after.find(still);
  if (next) ways.push({ before: { uri: next.uri } });
  // (as near as can be, in the right folder at least)
  const near = [...before].reverse().find(beside) ?? after.find(beside);
  if (near) ways.push({ after: { uri: near.uri } });
  ways.push(folder ? { after: { uri: folder } } : { after: 'end' });
  let now = tree;
  for (const way of ways) {
    await R.move([{ uri }], way);
    now = (await R.getContents({})).items ?? [];
    if (placeOf(now, uri)?.folder === folder) return { there: true, now };
  }
  return { there: false, now };
}

/** The 2D view asks, as it's about to move some ('nibify:moving'): `detail.back` is what puts them back. */
export function startPlaces(remember: (uris: string[]) => Promise<() => Promise<void>>): Unsubscribe {
  const on = (e: Event) => {
    const d = (e as CustomEvent<{ uris: string[]; back?: Promise<() => Promise<void>> }>).detail;
    d.back = remember(d.uris);
  };
  window.addEventListener('nibify:moving', on);
  return () => window.removeEventListener('nibify:moving', on);
}
