// The cover behind the room, toned for it (src/lib/grade.ts).
import { toned } from '../src/lib/grade';

const px = (r: number, g: number, b: number) => new Uint8ClampedArray([r, g, b, 255]);

it('a dark room: white comes down by half, dark is left nearly as it was', () => {
  expect([...toned(px(255, 255, 255), 'dark')]).toEqual([128, 128, 128, 255]);
  const dark = toned(px(40, 30, 50), 'dark');
  expect(dark[2]!).toBeGreaterThan(45);
});

it('a light room: black comes up by half, light is left nearly as it was', () => {
  expect([...toned(px(0, 0, 0), 'light')]).toEqual([128, 128, 128, 255]);
  expect(toned(px(230, 235, 240), 'light')[0]!).toBeGreaterThan(228);
});

it('the colour itself stays: its channels keep their order and proportions', () => {
  const [r, g, b] = toned(px(240, 120, 60), 'dark');
  expect(r! / g!).toBeCloseTo(2, 1);
  expect(g! / b!).toBeCloseTo(2, 1);
});
