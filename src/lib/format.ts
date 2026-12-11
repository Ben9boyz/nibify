// Ported from nibify-old (src/renderer/src/lib/format.ts): what the sidebar needs so far.

/** 3:07 */
export function clock(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
