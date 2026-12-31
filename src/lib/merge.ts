// Two computers' versions of one saved thing (pins, "listen later", settings) made into one: what each has done to it since
// `base`, the version they last shared, is done to it. With no base (the first time they meet) nothing of either is lost, and
// where they simply differ it's `theirs`, what's on niben.no already.

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => same(v, b[i]));
  if (!isObject(a) || !isObject(b)) return false;
  const [x, y] = [a, b].map((o) => Object.keys(o).filter((k) => o[k] !== undefined));
  return x!.length === y!.length && x!.every((k) => same(a[k], b[k]));
}

/** what an item of a list is known by from version to version */
const nameOf = (v: unknown): string => (isObject(v) ? String(v.id ?? v.uri ?? JSON.stringify(v)) : JSON.stringify(v));

export function merge(base: unknown, mine: unknown, theirs: unknown): unknown {
  if (same(mine, theirs) || same(theirs, base)) return mine;
  if (same(mine, base)) return theirs;
  if (Array.isArray(mine) && Array.isArray(theirs)) {
    const [was, own, their] = [Array.isArray(base) ? base : [], mine, theirs].map((l) => new Map(l.map((v) => [nameOf(v), v])));
    const kept = [...their!].filter(([k]) => own!.has(k) || !was!.has(k)).map(([k, v]) => (own!.has(k) ? merge(was!.get(k), own!.get(k), v) : v));
    return [...kept, ...[...own!].filter(([k]) => !their!.has(k) && !was!.has(k)).map(([, v]) => v)];
  }
  if (isObject(mine) && isObject(theirs)) {
    const was = isObject(base) ? base : {};
    const all: Record<string, unknown> = {};
    for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
      const v = merge(was[k], mine[k], theirs[k]);
      if (v !== undefined) all[k] = v;
    }
    return all;
  }
  // (both changed it: this computer's, the one being used; with nothing shared before, what's there)
  return base === undefined && theirs !== undefined ? theirs : mine;
}
