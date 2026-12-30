// Class names of Spotify's that the theme must know in full, completed from Spotify's own stylesheets: its coloured sets
// (encore-…-set), which keep their colours in the room, and its list rows' picture side, whose name carries a version.
// The theme names those known; one this Spotify has besides is put into the same rules. (Why in full: nibify.css, by the
// first `:not(…-set …)`.) Read once, when Spotify has a moment.

import { startNarrow } from './narrow';
import { inPieces } from './pieces';

const FAMILIES = [
  { known: '.encore-over-media-set', name: /\.encore-[a-z-]+-set(?![\w-])/g, but: '.encore-base-set' },
  { known: '.e-101111-legacy-list-row__header-side', name: /\.[\w-]*list-row__header-side(?:-flex)?(?![\w-])/g, but: '' },
];

export function* rulesIn(list: Iterable<CSSRule>): Generator<CSSStyleRule> {
  for (const rule of list) {
    if ('selectorText' in rule) yield rule as CSSStyleRule;
    const inner = (rule as CSSGroupingRule).cssRules;
    if (inner?.length) yield* rulesIn(inner);
  }
}

/** Puts the names the theme doesn't know into its rules; returns them. */
export function completeSets(sheets: Iterable<CSSStyleSheet> = document.styleSheets): string[] {
  const steps = completing(sheets);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

/** … a hundred rules at a time (all of Spotify's at once stood still for 60 ms, in the owner's Report) */
export function* completing(sheets: Iterable<CSSStyleSheet> = document.styleSheets): Generator<undefined, string[]> {
  let n = 0;
  const found = FAMILIES.map(() => new Set<string>());
  const ours = FAMILIES.map(() => [] as CSSStyleRule[]);
  for (const sheet of [...sheets]) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue; // (another site's stylesheet: not to be read)
    }
    for (const rule of rulesIn(rules)) {
      if (++n % 100 === 0) yield undefined;
      const said = rule.selectorText;
      FAMILIES.forEach(({ known, name, but }, i) => {
        // (a cheap look first: there are thousands of rules)
        if (!said.includes(known.slice(known.lastIndexOf('-')))) return;
        for (const [n] of said.matchAll(name)) if (n !== but) found[i]!.add(n);
        if (/\.nibify|\.acc-compact-rows/.test(said) && said.includes(known)) ours[i]!.push(rule);
      });
    }
  }
  const added: string[] = [];
  FAMILIES.forEach(({ known }, i) => {
    for (const rule of ours[i]!) {
      const more = [...found[i]!].filter((n) => !new RegExp(`\\${n}(?![\\w-])`).test(rule.selectorText));
      if (!more.length) continue;
      rule.selectorText = rule.selectorText.replace(new RegExp(`\\${known}(?![\\w-])`, 'g'), [known, ...more].join(', '));
      for (const n of more) if (!added.includes(n)) added.push(n);
    }
  });
  return added;
}

export function startSets(): void {
  // (then the rules they're in can be narrowed: src/lib/narrow.ts)
  inPieces(completing(), () => void startNarrow());
}
