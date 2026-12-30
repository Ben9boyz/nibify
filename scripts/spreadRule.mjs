// Rules the browser can file. It keeps a stylesheet's rules by the class (id, attribute, tag) of what each is for, and
// tries on a part of the window only those filed under one of its own. A rule for `:is(.a, .b)` has two and is filed under
// none: it's tried on every part there is, in Spotify's window thousands, each time one is drawn or a colour changes.
// Written out as `:is(.a)` and `:is(.b)` it means the same, weighs the same, and is filed. The theme is written the short
// way, and spread out as it's built (build.mjs).
// (the sheet of a theme of your own is spread as it's made: src/lib/own.svelte.ts)

/** splits at `sep` where it stands outside every bracket and string */
function split(text, isSep) {
  const out = [];
  let depth = 0;
  let quote = '';
  let from = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '\\') i++;
    else if (quote) quote = c === quote ? '' : quote;
    else if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (!depth && isSep(c)) {
      out.push(text.slice(from, i));
      from = i + 1;
    }
  }
  out.push(text.slice(from));
  return out;
}
export const commas = (text) => split(text, (c) => c === ',').map((s) => s.trim());

/** a compound's simple selectors: `.a:is(.b, .c)::after` → `.a`, `:is(.b, .c)`, `::after` */
function simples(compound) {
  const out = [];
  let depth = 0;
  let quote = '';
  for (let i = 0; i < compound.length; i++) {
    const c = compound[i];
    if (!depth && !quote && (/[.#[]/.test(c) || (c === ':' && compound[i - 1] !== ':') || !out.length)) out.push('');
    out[out.length - 1] += c;
    if (c === '\\') out[out.length - 1] += compound[++i] ?? '';
    else if (quote) quote = c === quote ? '' : quote;
    else if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
  }
  return out;
}

/** where the last compound starts (after the last space, >, + or ~) */
function lastAt(selector) {
  let at = 0;
  let seen = 0;
  for (const part of split(selector, (c) => /[\s>+~]/.test(c))) {
    if (part) at = seen;
    seen += part.length + 1;
  }
  return at;
}

const add = (a, b) => a.map((n, i) => n + b[i]);
const heavier = (a, b) => (a[0] - b[0] || a[1] - b[1] || a[2] - b[2]) >= 0;
/** what a selector weighs (CSS specificity) */
export function weight(selector) {
  let sum = [0, 0, 0];
  for (const compound of split(selector.trim(), (c) => /[\s>+~]/.test(c)).filter(Boolean))
    for (const s of simples(compound)) {
      const inner = /^:(is|not|has|matches|-webkit-any)\((.*)\)$/s.exec(s);
      if (inner) sum = add(sum, commas(inner[2]).map(weight).reduce((a, b) => (heavier(a, b) ? a : b)));
      else if (/^:where\(/.test(s) || s === '*') continue;
      // (these take selectors too, in ways not needed here: heavier than anything, so nothing with one is touched)
      else if (/^:(nth-(last-)?child\(.* of |host|slotted)|^::(slotted|part|cue)\(/.test(s)) sum = add(sum, [NaN, 0, 0]);
      else if (s[0] === '#') sum = add(sum, [1, 0, 0]);
      else if (s[0] === '.' || s[0] === '[' || /^:(?!:|before$|after$|first-line$|first-letter$)/.test(s)) sum = add(sum, [0, 1, 0]);
      else sum = add(sum, [0, 0, 1]);
    }
  return sum;
}

/** each of a list as one that weighs what the heaviest does, by leaving out what isn't there: `.a, #b` → `:where(.a):not(#…)`, `:where(#b):not(#…)`.
 *  Null where it can't be, or would be too long. */
function even(kind, each) {
  if (kind === 'where') return each.map((e) => `:where(${e})`);
  const weights = each.map(weight);
  if (weights.some((w) => w.some(Number.isNaN))) return null;
  if (new Set(weights.map((w) => w.join())).size === 1) return each.map((e) => `:is(${e})`);
  const most = weights.reduce((a, b) => (heavier(a, b) ? a : b));
  if (most[0] + most[1] + most[2] > 3) return null;
  const pad = ':not(#nibify-none)'.repeat(most[0]) + ':not(.nibify-none)'.repeat(most[1]) + ':not(nibify-none)'.repeat(most[2]);
  return each.map((e, i) => (weights[i].join() === most.join() ? `:is(${e})` : `:where(${e})${pad}`));
}

/** a compound with nothing the browser could go by but a list, `:is(.a, .b)`: as one for each, else as it is */
function each(compound) {
  const parts = simples(compound);
  if (parts.some((s) => /^[.#[a-z]/i.test(s))) return [compound];
  const i = parts.findIndex((s) => /^:(is|where)\(/.test(s));
  if (i < 0) return [compound];
  const [, kind, inside] = /^:(is|where)\((.*)\)$/s.exec(parts[i]);
  const list = commas(inside);
  const as = list.length > 1 ? even(kind, list) : null;
  return as ? as.map((one) => parts.map((s, j) => (j === i ? one : s)).join('')) : [compound];
}

/** what a part may lie in: no more than this many of them, or the rules would be too many to be worth it */
const MOST_IN = 4;

/** One selector as the ones it stands for, which mean and weigh the same. Its last part is what a rule is filed under;
 *  the parts before it are what the browser rules a part of the window out by at a glance, where each is one class. */
export function spread(selector) {
  const at = lastAt(selector);
  let before = [''];
  let from = 0;
  for (const c of [...split(selector.slice(0, at), (c) => /[\s>+~]/.test(c))]) {
    const sep = selector.slice(from + c.length, from + c.length + 1);
    let as = c ? each(c) : [c];
    if (as.length > MOST_IN || as.length * before.length > MOST_IN) as = [c];
    before = before.flatMap((b) => as.map((a) => b + a + (from + c.length < at ? sep : '')));
    from += c.length + 1;
  }
  return before.flatMap((b) => each(selector.slice(at)).map((l) => b + l));
}
