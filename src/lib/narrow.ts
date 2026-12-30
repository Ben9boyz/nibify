// The room's colours on Spotify's own pages, its library and its menus (nibify.css: the rules for everything in them but Spotify's
// coloured sets). Said to every element there, each got a set of variables of its own, and the browser had nothing to share
// between them: 17 of the 25 ms of a whole restyle, at every change of the room. They only need saying where some
// stylesheet says these variables anew; everything else inherits the very same. So Spotify's stylesheets are read for
// where that is, when there's a moment, and the rules are narrowed to it. Whatever can't be told leaves them wide.
import { every } from './beat';
import { rulesIn } from './sets';

/** a wide rule's part: ours, for everything in something (but Spotify's coloured sets) */
const WIDE = /^(?=.*body\.nibify)(.* )(?:\*$|\*?(?=:not\(:where\(:is\(\.encore-bright-accent-set))/;
const LOOK_MS = 1000;
/** on an element with such a variable in its own style (marked, as a selector may not ask for that: see `subject`) */
const OWN = 'data-nib-own';
/** a rule with no more than this many classes, attributes and states never wins over ours */
const WEAK = 1;

/** a selector list's parts, or one's compounds: cut at `at`, outside any brackets */
function cut(said: string, at: RegExp): string[] {
  const parts = [''];
  let deep = 0;
  let quote = '';
  for (let i = 0; i < said.length; i++) {
    const c = said[i]!;
    if (quote) quote = c === quote ? '' : quote;
    else if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') deep++;
    else if (c === ')' || c === ']') deep--;
    else if (!deep && at.test(c)) {
      parts.push('');
      continue;
    }
    parts[parts.length - 1] += c;
  }
  return parts.map((p) => p.trim()).filter(Boolean);
}

/** `name(…)` taken out of `said`, whatever is in the brackets */
function without(said: string, name: string): string {
  for (let at = said.indexOf(name); at >= 0; at = said.indexOf(name)) {
    let deep = 0;
    let to = at + name.length - 1;
    for (; to < said.length; to++) {
      if (said[to] === '(') deep++;
      else if (said[to] === ')' && !--deep) break;
    }
    said = said.slice(0, at) + said.slice(to + 1);
  }
  return said;
}

/** The elements a selector is for, as one compound (or a wider one). Null: the page's root, where nothing needs saying again.
 *  Undefined: can't be told. */
export function subject(selector: string): string | null | undefined {
  if (selector.includes('&') || selector.includes('\\')) return undefined;
  const last = cut(selector, /[\s>+~]/).at(-1) ?? '';
  // (one on ::before and the like: its own box's, nothing inherits it)
  if (/::|:(?:before|after)\b/.test(last)) return null;
  let bare = without(without(last, ':not('), ':has(');
  bare = bare.replace(/:(?:hover|active|focus(?:-visible|-within)?|enabled|disabled|checked|first-child|last-child)(?![\w-(])/g, '');
  // (asked of the style or the class as text, each change of either anywhere had all inside it styled again: 6 ms, not 0.1)
  bare = bare.replace(/\[(?:style|class)[^\]]*\]/g, '');
  if (/^(?::root|html|body|:host)/.test(bare)) return null;
  return bare.replace(/^\*/, '') || undefined;
}

const pieces = (compound: string): string[] => compound.match(/(?:^|(?<=[\])\w-])|(?=[.#[:]))(?:[.#]?[\w-]+|\[[^\]]*\]|:[\w-]+(?:\(.*\))?)/g) ?? [compound];
/** The same places or more, said in fewer: each is tried on every element there. Spotify's sets by their name
 *  alone, and none that another covers (`.a.b` where there's `.a`). */
export function fewer(places: Iterable<string>): string[] {
  const all = [...new Set([...places].map((p) => /^[^:(]*(\.encore-[\w-]+-set)(?![\w-])/.exec(p)?.[1] ?? p))].map((p) => ({ p, of: new Set(pieces(p)) }));
  return all.filter(({ of }, i) => !all.some((o, j) => i !== j && (o.of.size < of.size || (o.of.size === of.size && j < i)) && [...o.of].every((x) => of.has(x)))).map(({ p }) => p);
}

interface Found {
  /** where the variables are said anew */
  at: Set<string>;
  /** … and may win over ours there: what's right inside such a one has ours said again */
  strong: Set<string>;
}

/** from its `start`th rule on */
function* restOf(rules: CSSRuleList, start: number): Generator<CSSStyleRule> {
  if (!start) return yield* rulesIn(rules);
  for (let i = start; i < rules.length; i++) yield* rulesIn([rules[i]!]);
}

/** Reads one stylesheet's rules, a few at a time, from its `start`th. Returns why it can't be told, if it can't. */
function* read(rules: CSSRuleList, start: number, names: Set<string>, ours: Map<CSSStyleRule, string>, found: Found): Generator<undefined, string | undefined> {
  let n = 0;
  for (const rule of restOf(rules, start)) {
    if (++n % 200 === 0) yield undefined;
    if (ours.has(rule) || !rule.style?.length) continue;
    // (what it says is asked, not each of the names: a rule says a few things, and there are dozens of them)
    const said: string[] = [];
    for (let i = 0; i < rule.style.length; i++) if (names.has(rule.style[i]!)) said.push(rule.style[i]!);
    if (!said.length) continue;
    const loud = said.some((name) => rule.style.getPropertyPriority(name));
    for (const part of cut(rule.selectorText, /,/)) {
      const at = subject(part);
      if (at === undefined) return part.slice(0, 80);
      if (at === null) continue;
      found.at.add(at);
      if (loud || part.includes('#') || (part.match(/[.[]|(?<!:):(?!:)/g)?.length ?? 0) > WEAK) found.strong.add(at);
    }
  }
  return undefined;
}

let state = '(not yet)';
/** for the Report */
export const narrowReport = (): string => state;

export function startNarrow(): () => void {
  const ours = new Map<CSSStyleRule, string>();
  /** the variables they say, and those they're worked out from (worked out where they're said: said again where one differs) */
  const names = new Set<string>();
  const found: Found = { at: new Set(), strong: new Set() };
  /** how many rules each stylesheet had when read */
  const known = new Map<CSSStyleSheet, number>();
  let over = false;
  /** the places the rules say now */
  let placed = '';
  const rulesOf = (sheet: CSSStyleSheet): CSSRuleList | null => {
    try {
      return sheet.cssRules;
    } catch {
      return null; // (another site's stylesheet: not to be read)
    }
  };
  const widen = (why: string) => {
    over = true;
    state = `everywhere (${why})`;
    for (const [rule, was] of ours) if (rule.selectorText !== was) rule.selectorText = was;
  };
  const narrow = () => {
    // (a coloured set: left out by some of the rules, not by others)
    const sets = [...ours.values()].flatMap((was) => was.match(/\.encore-[\w-]+-set(?![\w-])/g) ?? []);
    const own = `[${OWN}]`;
    // (each place its own selector: the browser files it by its class, and doesn't try it on the thousands of other parts of
    // a page. What lies right inside one is one selector for them all: each is tried on every part whatever it says.)
    const places = [...fewer([...found.at, ...sets, own]).map((at) => `:where(${at})`), `:where(:is(${[...fewer(found.strong), own].join(', ')}) > *)`];
    // (another stylesheet, the same places: every rule said again is the whole page styled again)
    const now = places.join(', ');
    if (now === placed) return;
    placed = now;
    const said = (part: string): string[] => {
      const before = WIDE.exec(part)?.[1];
      return before === undefined ? [part] : places.map((at) => part.replace(WIDE, () => before + at));
    };
    for (const [rule, was] of ours) rule.selectorText = cut(was, /,/).flatMap(said).join(', ');
    const [first] = ours.keys();
    if (first && !first.selectorText.includes(OWN)) return widen('not taken');
    state = `${found.at.size} places, ${found.strong.size} strong`;
  };
  /** marks those with a variable in their own style */
  const mark = () => {
    if (document.hidden) return;
    const says = [...new Set([...names].map((name) => name.replace(/^(--[a-z]+-).*/, '$1')))].map((start) => `[style*="${start}"]:not([${OWN}])`).join(', ');
    for (const el of document.body.querySelectorAll<HTMLElement>(says)) if ([...names].some((name) => el.style.getPropertyValue(name))) el.setAttribute(OWN, '');
  };
  /** the stylesheets not read yet, or added to since */
  function* look(): Generator<undefined, void> {
    const before = found.at.size + found.strong.size;
    for (const sheet of [...document.styleSheets]) {
      const rules = rulesOf(sheet);
      if (!rules) {
        // (fonts say no colours)
        if (!known.has(sheet) && !/^https:\/\/fonts\./.test(sheet.href ?? '')) return widen('a stylesheet that may not be read');
        continue;
      }
      if (known.get(sheet) === rules.length) continue;
      // (one that has grown, grew at its end)
      const had = known.get(sheet) ?? 0;
      const count = rules.length;
      known.set(sheet, count);
      const why = yield* read(rules, had < count ? had : 0, names, ours, found);
      if (why) return widen(why);
    }
    // (each on its own: together with the last of the reading they were 60 ms at once, in the owner's Report)
    yield undefined;
    mark();
    yield undefined;
    if (state === '(not yet)' || found.at.size + found.strong.size !== before) narrow();
  }
  /** our own wide rules, first */
  function* first(): Generator<undefined, void> {
    let n = 0;
    for (const sheet of document.styleSheets) {
      const rules = rulesOf(sheet);
      if (!rules) continue;
      for (const rule of rulesIn(rules)) {
          if (++n % 200 === 0) yield undefined;
        if (!rule.selectorText.includes('body.nibify') || !/ \*|:not\(:where\(/.test(rule.selectorText)) continue;
        const says = [...rule.style];
        if (!says.length || says.some((name) => !name.startsWith('--')) || !cut(rule.selectorText, /,/).some((part) => WIDE.test(part))) continue;
        ours.set(rule, rule.selectorText);
        // (what they're for themselves: a menu in a page is in two of them)
        for (const part of cut(rule.selectorText, /,/)) {
          const at = WIDE.test(part) ? null : subject(part);
          if (at) {
            found.at.add(at);
            found.strong.add(at);
          }
        }
        for (const name of says) {
          names.add(name);
          for (const [, of] of rule.style.getPropertyValue(name).matchAll(/var\((--[\w-]+)/g)) names.add(of!);
        }
      }
    }
    if (!ours.size) return widen('none of ours');
    yield* look();
  }

  // the first time, in the window's spare moments; what comes later is mostly little, and read before it's drawn: as much of
  // it as there's time for, the rest in spare moments too (a page's whole stylesheet at once stood still for 74 ms)
  let going: Generator<undefined, void> | null = first();
  const idle = (deadline?: IdleDeadline) => {
    if (over || !going) return;
    const until = performance.now() + Math.min(6, Math.max(2, deadline?.timeRemaining() ?? 6));
    do {
      if (going.next().done) {
        going = null;
        return;
      }
    } while (performance.now() < until);
    soon();
  };
  const soon = () => (typeof requestIdleCallback === 'function' ? requestIdleCallback(idle, { timeout: 1000 }) : setTimeout(idle, 50));
  const again = () => {
    if (over || going) return;
    going = look();
    idle();
  };
  const came = new MutationObserver((all) => {
    for (const m of all)
      for (const el of m.addedNodes) {
        if (el instanceof HTMLLinkElement && el.rel === 'stylesheet') el.addEventListener('load', again, { once: true });
        else if (el instanceof HTMLStyleElement) again();
      }
  });
  came.observe(document.head, { childList: true });
  const timer = every(again, LOOK_MS);
  soon();
  return () => {
    came.disconnect();
    timer();
    if (!over) widen('stopped');
    state = '(not yet)';
    over = true;
  };
}
