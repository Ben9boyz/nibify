// What the turntable stands on in each theme (Settings → Turntable → Base → Theme): walnut in Forest, brushed metal in Noir…
// A look that isn't here has none of its own, and keeps the one that was picked last.
import type { From } from './design';
import { settings, type Deck } from './settings.svelte';
import { sideOf } from './themes';

type Base = Exclude<Deck, 'none'>;
/** by night, and by day */
const BASES: Partial<Record<From, readonly [Base, Base]>> = {
  forest: ['wood', 'oak'],
  starlight: ['black', 'white'],
  sunset: ['rosewood', 'oak'],
  jazz: ['rosewood', 'wood'],
  noir: ['black', 'steel'],
  paper: ['wood', 'oak'],
  blossom: ['rosewood', 'white'],
  rain: ['black', 'steel'],
  dune: ['wood', 'oak'],
  graphite: ['steel', 'steel'],
  ink: ['black', 'white'],
  mist: ['acrylic', 'white'],
  sage: ['wood', 'oak'],
  sand: ['oak', 'oak'],
  rose: ['rosewood', 'white'],
};
export const baseOf = (from: string, scheme: 'dark' | 'light'): Base | null => BASES[from as From]?.[scheme === 'light' ? 1 : 0] ?? null;

/** The theme's own, as the look is now; null where it has none. */
export function themeBase(): Base | null {
  const { look, scheme, design } = settings;
  const [from, colours] = look === 'custom' ? [design.parts.panels, design.colours ?? ''] : [look, look];
  return baseOf(from, sideOf(colours, scheme)?.scheme ?? (scheme === 'light' ? 'light' : 'dark'));
}
/** What it stands on now: the theme's, as long as Settings leaves it to the theme and there is one; else what was picked. */
export const deckNow = (): Deck => (settings.deckTheme && themeBase()) || settings.deck;
