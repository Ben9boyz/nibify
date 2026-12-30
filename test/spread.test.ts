// The built theme's rules, spread out so the browser can file them: they must mean and weigh the same.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
// @ts-expect-error (a script of the build's, plain JavaScript)
import { spreadSheet } from '../scripts/spread.mjs';
import { spread, weight } from '../scripts/spreadRule.mjs';

it.each([
  ['.p :is(.a, .b)', ['.p :is(.a)', '.p :is(.b)']],
  ['.p :is(.a, .b):hover::after', ['.p :is(.a):hover::after', '.p :is(.b):hover::after']],
  ['.p > :where(.a, #b)', ['.p > :where(.a)', '.p > :where(#b)']],
  ['.p :is(.x .a, i)', ['.p :is(.x .a)', '.p :where(i):not(.nibify-none):not(.nibify-none)']], // (not the same weight: made the same)
  ['.p :is(.a, [data-b="a, (b"])', ['.p :is(.a)', '.p :is([data-b="a, (b"])']],
  ['.p :is(.a, #b)', ['.p :where(.a):not(#nibify-none)', '.p :is(#b)']],
  ['.p .c:is(.a, .b)', ['.p .c:is(.a, .b)']], // (filed under .c)
  [':is(.p, .q) > .a', [':is(.p) > .a', ':is(.q) > .a']],
  ['.o  :is(.p, .q):hover > :is(.a, .b)', ['.o  :is(.p):hover > :is(.a)', '.o  :is(.p):hover > :is(.b)', '.o  :is(.q):hover > :is(.a)', '.o  :is(.q):hover > :is(.b)']],
  ['.p:is(.q, .r) .a', ['.p:is(.q, .r) .a']],
  [':is(.p, .q, .r, .s, .t) .a', [':is(.p, .q, .r, .s, .t) .a']], // (too many)
  ['.p :not(.a, .b)', ['.p :not(.a, .b)']],
  ['.p *', ['.p *']],
])('%s', (one, all) => expect(spread(one)).toEqual(all));

it('weighs selectors as the browser does', () => {
  expect(weight('body.nibify .a:hover > li::before')).toEqual([0, 3, 3]);
  expect(weight(':is(.a, #b .c) :where(#x) :not(.a, div)')).toEqual([1, 2, 0]);
  expect(weight('[data-x="a.b#c"]')).toEqual([0, 1, 0]);
});

it('leaves keyframes and everything inside a rule alone, and picks out the same parts', () => {
  const css = "@keyframes k { 0%, 50% { top: 0 } } @media (min-width: 1px) { .p :is(.a, .b), i { color: red } }";
  expect(spreadSheet(css).replace(/\s+/g, ' ')).toBe('@keyframes k { 0%, 50% { top: 0 } } @media (min-width: 1px) { .p :is(.a), .p :is(.b), i { color: red } }');
  document.body.innerHTML = '<div class="p"><b class="a"></b><b class="b"></b><b class="c"></b></div>';
  const theme = readFileSync(join(__dirname, '../src/theme/nibify.css'), 'utf8');
  // (each weighs what the one it came from did)
  for (const one of ['.p :is(.a, #b) i', ':is(p, .q) > :is(#a, i.b)', '.p :is(.x .a, i)::before']) for (const o of spread(one)) expect(weight(o)).toEqual(weight(one));
  const count = (s: string) => s.match(/[{}]/g)!.length;
  expect(count(spreadSheet(theme))).toBe(count(theme));
  expect(document.querySelectorAll(spread('.p :is(.a, .b)').join())).toHaveLength(2);
});
