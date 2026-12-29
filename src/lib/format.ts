// Ported from nibify-old (src/renderer/src/lib/format.ts): what the sidebar needs so far.

/** 3:07 */
export function clock(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** How long a whole record or playlist is: 42:10, and from an hour up 1 h 30 min. */
export function lengthOf(ms: number): string {
  const min = Math.round(ms / 60_000);
  return ms < 3_600_000 ? clock(ms) : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`;
}

/** A large number, short: 950, 12.3K, 84.1M, 1.2B */
const COMPACT = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
export const compact = (n: number): string => COMPACT.format(n);
/** …and whole: 84,104,223 (one formatter for them all: toLocaleString looks one up each time) */
const FULL = new Intl.NumberFormat('en');
export const full = (n: number): string => FULL.format(n);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** When an album came out: 2021, Mar 2021 or Mar 4, 2021, by how much of it is known ("2021-03-04") */
export function outOn(date: string): string {
  const [y, m, d] = date.split('-');
  const month = m && MONTHS[Number(m) - 1];
  return month ? `${month} ${d ? `${Number(d)}, ` : ''}${y}` : y!;
}
/** A playlist song's Date added, as Spotify says it: "3 days ago" for the last four weeks, then "Mar 4, 2024". */
export function addedWhen(at: number, now = Date.now()): string {
  const ago = Math.max(0, now - at);
  const say = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'} ago`;
  if (ago < 60_000) return 'just now';
  if (ago < 3_600_000) return say(Math.floor(ago / 60_000), 'minute');
  if (ago < 86_400_000) return say(Math.floor(ago / 3_600_000), 'hour');
  if (ago < 7 * 86_400_000) return say(Math.floor(ago / 86_400_000), 'day');
  if (ago < 28 * 86_400_000) return say(Math.floor(ago / (7 * 86_400_000)), 'week');
  const d = new Date(at);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

/** A name in the middle of a sentence, so a very long one never pushes out what the sentence says: whole words, then …
 *  (a bracket's worth at the end of a title goes first: "Largo (Remastered 2017)") */
export function short(name: string, most = 48): string {
  if (name.length <= most) return name;
  const bare = name.replace(/\s*[([].*$/, '');
  if (bare && bare.length <= most) return bare;
  const cut = (bare || name).slice(0, most);
  return `${cut.replace(/\s+\S*$/, '').replace(/[\s,:;.\-–]+$/, '') || cut}…`;
}
