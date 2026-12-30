// A whole stylesheet's rules, spread out as it's built (spreadRule.mjs says why).
import postcss from 'postcss';
import { commas, spread } from './spreadRule.mjs';

export function spreadSheet(css) {
  const sheet = postcss.parse(css);
  sheet.walkRules((rule) => {
    if (rule.parent?.type === 'atrule' && /keyframes$/.test(rule.parent.name)) return;
    const out = commas(rule.selector.replace(/\/\*[^]*?\*\//g, '')).flatMap(spread);
    rule.selector = out.join(',\n');
  });
  return sheet.toString();
}
