// Liquid Glass: the panes under the window's parts (src/lib/liquid.ts).
import { bends, glassDrawn, glassLooks, glassSpots, inside, layGlass } from '../src/lib/liquid';

it('bends at the rim only, inward from whichever side is near', () => {
  expect(inside(0, 50, 200, 100, 18)).toEqual({ deep: 0, nx: 1, ny: 0 });
  expect(inside(199, 50, 200, 100, 18)).toMatchObject({ deep: 1, nx: -1 });
  expect(inside(100, 98, 200, 100, 18)).toMatchObject({ deep: 2, ny: -1 });
  // (round at the corner: the corner itself is outside)
  expect(inside(0, 0, 200, 100, 18).deep).toBeLessThan(0);
  expect(bends(0)).toBe(1);
  expect(bends(40)).toBe(0);
});

it('a pane under each part there is, and none left once the look is another', () => {
  document.body.className = 'nibify nib-bar';
  document.body.innerHTML = '<div class="Root__top-container"><div class="Root__main-view"></div><div class="Root__right-sidebar"></div><aside data-testid="now-playing-bar"></aside></div>';
  const off = layGlass();
  expect(document.querySelectorAll('.Root__top-container > .nib-pane')).toHaveLength(3);
  expect(document.querySelectorAll('.nib-lenses filter')).toHaveLength(3);
  off();
  expect(document.querySelectorAll('.nib-pane, .nib-lenses')).toHaveLength(0);
});

it('has the room’s picture of its own, and looks through only while the room fades over', () => {
  document.body.className = 'nibify nib-bar';
  document.body.innerHTML = '<div class="Root__top-container"><div class="Root__main-view"></div></div>';
  const off = layGlass();
  const pane = document.querySelector('.nib-pane')!;
  expect(pane.querySelector('.nib-still > i')).not.toBeNull();
  const through = () => pane.hasAttribute('data-through');
  expect(through()).toBe(false);
  // (one song after another: until the last of them is there)
  const [first, second] = [glassLooks(), glassLooks()];
  first();
  first();
  expect(through()).toBe(true);
  second();
  expect(through()).toBe(false);
  off();
});

it('leaves the bending to the moving art where the graphics card draws it, and says where the panes are', () => {
  document.body.className = 'nibify nib-bar';
  document.body.innerHTML = '<div class="Root__top-container"><div class="Root__main-view"></div><div class="Root__right-sidebar"></div></div>';
  // (the panel is closed: no pane to see, none to draw)
  document.querySelector('.Root__main-view')!.getBoundingClientRect = () => new DOMRect(8, 60, 900, 500);
  glassDrawn(true);
  const off = layGlass();
  expect(glassSpots()).toEqual([8, 60, 900, 500]);
  const drawn = () => document.querySelectorAll('.nib-pane[data-drawn]').length;
  expect(drawn()).toBe(2);
  glassDrawn(false);
  expect(drawn()).toBe(0);
  off();
  expect(glassSpots()).toEqual([]);
});
