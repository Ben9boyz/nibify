// Rules the browser can file. It keeps a stylesheet's rules by the class (id, attribute, tag) of what each is for, and
// tries on a part of the window only those filed under one of its own. A rule for `:is(.a, .b)` has two and is filed under
// none: it's tried on every part there is, in Spotify's window thousands, each time one is drawn or a colour changes.
// Written out as `:is(.a)` and `:is(.b)` it means the same, weighs the same, and is filed. The theme is written the short
// way, and spread out as it's built (build.mjs).
import postcss from 'postcss';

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
const commas = (text) => split(text, (c) => c === ',').map((s) => s.trim());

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

/** one selector as the ones it stands for: more than one only where its last part is `:is(…)` or `:where(…)` and nothing
 *  else in it could be filed by, and where each weighs what they weighed together */
export function spread(selector) {
  const at = lastAt(selector);
  const last = simples(selector.slice(at));
  if (last.some((s) => /^[.#[a-z]/i.test(s))) return [selector];
  const i = last.findIndex((s) => /^:(is|where)\(/.test(s));
  if (i < 0) return [selector];
  const [, kind, inside] = /^:(is|where)\((.*)\)$/s.exec(last[i]);
  const each = commas(inside);
  if (each.length < 2) return [selector];
  if (kind === 'is' && new Set(each.map((e) => weight(e).join())).size > 1) return [selector];
  if (each.some((e) => weight(e).some(Number.isNaN))) return [selector];
  return each.map((e) => selector.slice(0, at) + last.map((s, j) => (j === i ? `:${kind}(${e})` : s)).join(''));
}

/** a whole stylesheet so */
export function spreadSheet(css) {
  const sheet = postcss.parse(css);
  sheet.walkRules((rule) => {
    if (rule.parent?.type === 'atrule' && /keyframes$/.test(rule.parent.name)) return;
    const out = commas(rule.selector.replace(/\/\*[^]*?\*\//g, '')).flatMap(spread);
    rule.selector = out.join(',\n');
  });
  return sheet.toString();
}
