// Spotify's own DJ picture, taken from its button the first time the DJ is on (it's nowhere to be had before), and kept: its
// lines only, so it wears the bar's colours.
export interface DjIcon {
  box: string;
  paths: { d: string; rule?: 'evenodd' }[];
}
/** as it was in the owner's Report 19 (Spotify 1.3.14), until this Spotify's own has been seen */
export const DJ_ICON: DjIcon = {
  box: '0 0 16 16',
  paths: [
    {
      d: 'M7.813 14.497A6.5 6.5 0 0 1 1.5 8.016c.008-3.553 2.71-5.744 5.043-6.078.85-.121 1.288.037 1.564.246.312.238.553.639.822 1.276q.115.277.239.602c.451 1.167 1.05 2.717 2.505 3.81 1.01.76 1.46 1.529 1.592 2.209.13.679-.037 1.375-.468 2.03-.88 1.34-2.793 2.388-4.844 2.388zm-.037 1.5A8 8 0 1 0 0 8.032c0 4.34 3.464 7.87 7.776 7.965m6.666-7.124c-.358-.788-.979-1.532-1.868-2.2-1.082-.813-1.51-1.9-1.967-3.06a31 31 0 0 0-.296-.736 6.3 6.3 0 0 0-.605-1.151 6.53 6.53 0 0 1 4.39 4.01 6.5 6.5 0 0 1 .346 3.137',
    },
  ],
};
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
