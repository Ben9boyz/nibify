// A song's name set large (full screen): the name itself, with what's hung on it taken off. Its guests, "(feat. …)", are told
// on the line under it with the other artists; "2011 Remaster" and the like stay beside it, small.

const GUESTS = /\s*[([]\s*(?:feat\.?|ft\.?|featuring|with)\s+([^)\]]+)[)\]]|\s+(?:feat\.|ft\.|featuring)\s+(.+?)(?=\s+[-–]\s|$)/i;
const HUNG = /\s+[-–]\s+((?:.*\b(?:remaster(?:ed)?|version|edit|mix|remix|live|mono|stereo|demo|acoustic|instrumental|soundtrack|recorded|from)\b.*))$/i;

export interface Title {
  name: string;
  /** "2011 Remaster" */
  hung: string;
  /** the guests its name tells of */
  guests: string;
}

export function titleOf(full: string): Title {
  const guests = GUESTS.exec(full);
  const rest = (guests ? full.replace(GUESTS, '') : full).trim();
  const hung = HUNG.exec(rest);
  const name = (hung ? rest.slice(0, hung.index) : rest).trim();
  // (a name that's nothing but that: as it is)
  return name ? { name, hung: hung?.[1]?.trim() ?? '', guests: (guests?.[1] ?? guests?.[2] ?? '').trim() } : { name: full, hung: '', guests: '' };
}

/** how large it's set, of the full size: a longer one smaller, so it takes two lines or three (`fits`: the letters it has room for
    at full size) */
export const sizeOf = (name: string, fits = 27): number => Math.min(1, Math.max(0.52, Math.sqrt(fits / Math.max(1, name.length))));

/** who it's by, in one line: three names, and how many more; a guest only its name tells of after them */
export function byLine(artists: readonly string[], guests: string): string {
  const extra = guests && !artists.slice(1).length ? ` feat. ${guests.length > 40 ? `${guests.split(/,|&| and /)[0]!.trim()} and more` : guests}` : '';
  return (artists.length > 4 ? `${artists.slice(0, 3).join(', ')} and ${artists.length - 3} more` : artists.join(', ')) + extra;
}

/** a single's record, named as its song: told once */
export const sameName = (record: string, song: string): boolean => titleOf(record).name.toLowerCase() === titleOf(song).name.toLowerCase();
