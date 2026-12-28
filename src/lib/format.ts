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

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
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
