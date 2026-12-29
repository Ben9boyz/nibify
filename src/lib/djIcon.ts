// Spotify's own DJ picture, taken from its button the first time the DJ is on (it's nowhere to be had before), and kept: its
// lines only, so it wears the bar's colours.
export interface DjIcon {
  box: string;
  paths: { d: string; rule?: 'evenodd' }[];
}
const LINES = /^[\d\s,.eEa-zA-Z+-]+$/;
const BOX = /^[\d\s.-]+$/;

const right = (i: DjIcon): DjIcon | null =>
  typeof i?.box === 'string' && BOX.test(i.box) && Array.isArray(i.paths) && i.paths.length > 0 && i.paths.length < 20 && i.paths.every((p) => typeof p?.d === 'string' && LINES.test(p.d) && p.d.length < 6000) ? i : null;

export function takeDjIcon(svg: Element): DjIcon | null {
  // (with other shapes in it, the lines alone would be half of it)
  if (svg.querySelector('circle, rect, ellipse, line, polygon, polyline, use, image')) return null;
  const rule = (el: Element) => (el.getAttribute('fill-rule') ?? svg.getAttribute('fill-rule')) === 'evenodd';
  return right({
    box: svg.getAttribute('viewBox') ?? '',
    paths: [...svg.querySelectorAll('path')].map((p) => ({ d: p.getAttribute('d') ?? '', ...(rule(p) ? { rule: 'evenodd' as const } : {}) })),
  });
}

export function readDjIcon(kept: string | null): DjIcon | null {
  try {
    return kept ? right(JSON.parse(kept)) : null;
  } catch {
    return null;
  }
}
