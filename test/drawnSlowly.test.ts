// Where no graphics card draws Spotify, the records turn in fewer steps (src/lib/drawnSlowly.ts); and blur only where it's paid
// for: full screen.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

it('marks a Spotify the processor draws, a while after the start, and one the graphics card draws never', async () => {
  vi.useFakeTimers();
  for (const slow of [true, false]) {
    vi.resetModules();
    vi.doMock('../src/lib/drawnBy', () => ({ drawnSlowly: () => slow }));
    const stop = (await import('../src/lib/drawnSlowly')).startDrawnSlowly();
    vi.advanceTimersByTime(5000);
    expect(document.body.classList.contains('nib-drawn-slowly')).toBe(false);
    vi.advanceTimersByTime(10_000);
    expect(document.body.classList.contains('nib-drawn-slowly')).toBe(slow);
    stop();
    expect(document.body.classList.contains('nib-drawn-slowly')).toBe(false);
  }
  vi.doUnmock('../src/lib/drawnBy');
  vi.useRealTimers();
});

const PARTS = join(__dirname, '../src/parts');
const css = (path: string) => readFileSync(path, 'utf8').replace(/\/\*[^]*?\*\//g, '');
const sheets = [
  ...readdirSync(PARTS)
    .filter((f) => f.endsWith('.svelte'))
    .map((file) => ({ file, css: css(join(PARTS, file)).split('<style>')[1] ?? '' })),
  { file: 'nibify.css', css: css(join(__dirname, '../src/theme/nibify.css')) },
];

it.each(sheets.filter((s) => s.file !== 'FullScreen.svelte'))('$file has no filter blur outside full screen', (sheet) => {
  expect(sheet.css.match(/(?<![-\w])filter:[^;]*blur\(/g) ?? []).toEqual([]);
});

it('the records turn in 30 steps a second there', () => {
  expect(sheets.find((s) => s.file === 'Vinyl.svelte')!.css).toMatch(/:global\(body\.nib-drawn-slowly\) \.on \.turn \{\s*animation-timing-function: steps\(54\)/);
});
