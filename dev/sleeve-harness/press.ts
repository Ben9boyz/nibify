// Every pressing side by side, large and at the bottom bar's size: press.html?covers=3&bg=111&glow=soft&size=300&albums=6&only=ink,halo
import { mount } from 'svelte';
import Vinyl from '../../src/parts/Vinyl.svelte';
import { PRESSES, setRecordGlow, type RecordGlow } from '../../src/lib/settings.svelte';
import type { Palette } from '../../src/lib/palette';

const q = new URLSearchParams(location.search);
const PALETTES: Palette[] = [
  ['#1d2350', '#2f7fc4', '#b9d0ff'],
  ['#4a1020', '#d2432f', '#f6d9a8'],
  ['#16301f', '#4f9a52', '#e8efb8'],
  ['#2a2420', '#8a7f74', '#efe6d6'],
];
document.body.style.cssText = `margin:0;background:#${q.get('bg') ?? '111'};display:grid;grid-template-columns:repeat(6,max-content);gap:44px;padding:44px;width:max-content`;
setRecordGlow((q.get('glow') as RecordGlow) ?? 'off');
const kinds = Number(q.get('albums') ?? 1);
const size = Number(q.get('size') ?? 300);
for (const c of (q.get('covers') ?? '0').split(',').map(Number))
  for (const press of PRESSES.filter((p) => !q.has('only') || q.get('only')!.split(',').includes(p))) for (let k = 0; k < kinds; k++) {
    const cell = document.createElement('div');
    cell.style.cssText = `width:${size}px`;
    document.body.append(cell);
    mount(Vinyl, { target: cell, props: { palette: PALETTES[c % 4]!, press, image: null, title: `Record ${c}${k || ''}`, label: 'SEA BAND ★ HARBOUR LIGHTS ★', spinning: q.has('spin') } });
  }
