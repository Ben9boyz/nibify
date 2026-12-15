// The 2D and 3D views' own settings, offered in Nibify's one ⚙ (the Settings panel) so their own buttons can go.
// Each view keeps its settings where it always has and is told about a change the way its own panel tells it, so
// it applies it live; their own panels stay reachable ("Everything else"). Only what still does something under
// Nibify is offered: the library sidebar, the shelf as Home and the bar's disc are Nibify's business now.
import type { SpotifyAdapter } from '../spotify/adapter';

/** A setting shown as a switch. */
export interface Toggle<K extends string> {
  key: K;
  label: string;
  hint?: string;
}
/** A setting shown as a row of choices. */
export interface Choice<K extends string> {
  key: K;
  label: string;
  hint?: string;
  options: [string, string][];
}

// ---- 2D (spicetify-compact's accueil): Spotify's storage, accueil:settings, then the window event accueil:settings

const TWOD_KEY = 'accueil:settings';
/** compact's SETTINGS_DEFAULTS (index.js) */
export const TWOD_DEFAULTS = { splitPlaylists: true, showPlays: true, showSidebar: false, seasons: true, updateCheck: true, recordPlays: true, chipAxis: 'styles' };
export type TwoD = typeof TWOD_DEFAULTS & Record<string, unknown>;
type TwoDSwitch = 'splitPlaylists' | 'showPlays' | 'recordPlays' | 'seasons';

/** A Settings heading. Every tab's headings come in this order (a heading with nothing under it is left out). */
export type Heading = 'look' | 'behaviour' | 'layout';
export const HEADINGS: [Heading, string][] = [
  ['look', 'Look'],
  ['behaviour', 'Behaviour'],
  ['layout', 'Layout'],
];

/** compact's switches, under the headings the 2D tab gives them (its own settings come first, in Settings itself) */
export const TWOD_GROUPS: Record<Heading, Toggle<TwoDSwitch>[]> = {
  look: [{ key: 'showPlays', label: 'Play counts on the covers', hint: 'How often you played a playlist or album, on its cover and under its name.' }],
  behaviour: [
    { key: 'recordPlays', label: 'Keep a note of my plays', hint: 'Every song you hear is noted on this computer for the Stats page. Off: nothing more is noted.' },
    { key: 'seasons', label: 'Seasons by themselves', hint: 'Makes and pins the new season’s playlist, and files the last one under SAISONS (if that folder exists).' },
  ],
  layout: [{ key: 'splitPlaylists', label: 'Playlists by owner', hint: 'Yours, other people’s and Spotify’s, in three columns. Off: one grid.' }],
};

export function read2D(spotify: SpotifyAdapter): TwoD {
  try {
    return { ...TWOD_DEFAULTS, ...(JSON.parse(spotify.stored(TWOD_KEY) || 'null') ?? {}) };
  } catch {
    return { ...TWOD_DEFAULTS };
  }
}

export function set2D(spotify: SpotifyAdapter, patch: Partial<TwoD>): TwoD {
  const next = { ...read2D(spotify), ...patch };
  spotify.store(TWOD_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(TWOD_KEY));
  return next;
}

// ---- 3D (spotify-reimagined's shelf): localStorage, cd-shelf:settings, then the CustomEvent cd-shelf:settings

const THREED_KEY = 'cd-shelf:settings';
/** spotify-reimagined's DEFAULTS (settings.js) */
export const THREED_DEFAULTS = {
  home: true,
  hideSidebar: true,
  discCover: true,
  tvCorner: true,
  dividers: true,
  pins: [] as string[],
  sort: 'recent',
  dust: true,
  sway: true,
  cursorLight: true,
  glints: true,
  daylight: false,
  wall: '',
  glass: 'classic',
  lyrics: 'write',
  size: 'normal',
  speed: 'normal',
  theme: 'walnut',
  lang: 'auto',
};
export type ThreeD = typeof THREED_DEFAULTS & Record<string, unknown>;
/** spotify-reimagined's WALLS: wall colours besides the look's own ('') */
export const WALLS = ['#141414', '#2a2f3a', '#23332b', '#3a2a2a', '#3b3346', '#5a4632', '#cfc6b8', '#ece8e1'];

type ThreeDSwitch = 'tvCorner' | 'dividers' | 'daylight' | 'sway' | 'cursorLight' | 'glints' | 'dust';
type ThreeDChoice = 'size' | 'theme' | 'glass' | 'speed' | 'lyrics';

/** the shelf's Quality, kept apart from its other settings (cd-shelf:quality), told by the event cd-shelf:quality (#25) */
export interface QualityItem {
  key: 'quality';
  label: string;
  hint: string;
}
export type ThreeDItem = Toggle<ThreeDSwitch> | Choice<ThreeDChoice> | { key: 'wall'; label: string } | QualityItem;
/** the shelf's settings, under the headings the 3D tab gives them */
export const THREED_GROUPS: Record<Heading, ThreeDItem[]> = {
  look: [
    { key: 'size', label: 'Case size', hint: 'Ctrl + scroll zooms where the pointer is; Esc zooms back out.', options: [['small', 'Small'], ['normal', 'Normal'], ['large', 'Large'], ['huge', 'Huge']] },
    { key: 'theme', label: 'Wood', options: [['walnut', 'Walnut'], ['birch', 'Birch'], ['minimal', 'Minimal']] },
    { key: 'wall', label: 'Wall' },
    { key: 'glass', label: 'Case plastic', options: [['clear', 'Clear'], ['classic', 'Classic'], ['smoky', 'Smoky'], ['blue', 'Blue']] },
    { key: 'daylight', label: 'Light follows the time of day', hint: 'Morning daylight, warm evenings, picture lights glowing at night.' },
    { key: 'cursorLight', label: 'A lamp follows the pointer' },
    { key: 'glints', label: 'Star glints on the case' },
    { key: 'dust', label: 'Dust in the light' },
    { key: 'lyrics', label: 'Lyrics on the whiteboard', options: [['write', 'Written out'], ['line', 'Whole lines'], ['karaoke', 'Karaoke']] },
    { key: 'quality', label: 'Quality', hint: 'Auto picks a level for your graphics card. Low is lightest.' },
  ],
  behaviour: [
    { key: 'speed', label: 'Speed', options: [['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast']] },
    { key: 'sway', label: 'Sway', hint: 'The camera and the open case drift and lean toward the pointer. Off if the glass shimmers.' },
  ],
  layout: [
    { key: 'dividers', label: 'Dividers', hint: 'Record-store sections by the sort: months, A–Z…; pinned discs first.' },
    { key: 'tvCorner', label: 'The TV corner', hint: 'The TV, the console and the lyrics whiteboard under the shelf.' },
  ],
};

export function read3D(): ThreeD {
  try {
    return { ...THREED_DEFAULTS, ...(JSON.parse(localStorage.getItem(THREED_KEY) || '{}') ?? {}) };
  } catch {
    return { ...THREED_DEFAULTS };
  }
}

export function set3D(patch: Partial<ThreeD>): ThreeD {
  const next = { ...read3D(), ...patch };
  try {
    localStorage.setItem(THREED_KEY, JSON.stringify(next));
  } catch {
    // (no storage: it just won't be remembered)
  }
  window.dispatchEvent(new CustomEvent(THREED_KEY, { detail: next }));
  return next;
}

// ---- 3D's Quality: localStorage, cd-shelf:quality, then the CustomEvent cd-shelf:quality (the shelf's listener, #25)

const QUALITY_KEY = 'cd-shelf:quality';
export type Quality = 'auto' | 'high' | 'medium' | 'low';
/** the shelf's own choices, in its order */
export const QUALITIES: [Quality, string][] = [
  ['auto', 'Auto'],
  ['high', 'High'],
  ['medium', 'Medium'],
  ['low', 'Low'],
];

export function readQuality(): Quality {
  try {
    const v = localStorage.getItem(QUALITY_KEY);
    return QUALITIES.some(([q]) => q === v) ? (v as Quality) : 'auto';
  } catch {
    return 'auto';
  }
}

export function setQuality(quality: Quality): Quality {
  try {
    localStorage.setItem(QUALITY_KEY, quality);
  } catch {
    // (no storage: the shelf still hears it, for now)
  }
  window.dispatchEvent(new CustomEvent(QUALITY_KEY, { detail: quality }));
  return quality;
}

// ---- the views' own panels, behind their hidden buttons (stats import, the shelf's quality and diagnostics…)

/** compact's ⚙: the last button at the end of its tab row */
export const TWOD_OWN_BUTTON = '.acc-subnav-end > .acc-icon-btn:last-child';
/** the shelf's settings chip: the one in its header that opens something but isn't a menu */
export const THREED_OWN_BUTTON = '.cds-head .cds-chip[aria-expanded]:not([aria-haspopup])';

/** Clicks a view's own (hidden) settings button; false when that view isn't open. */
export function openOwnPanel(selector: string): boolean {
  const b = document.querySelector<HTMLElement>(selector);
  b?.click();
  return !!b;
}

/** Opens the 2D view on one of its Music tabs (the library's Albums row, #15): asked once, for the view about to be
 *  drawn, and told to one already open (compact's `nibAsked`, NIBIFY-CHANGES.md). */
export function openTwoDOn(spotify: SpotifyAdapter, tab: 'albums' | 'playlists'): void {
  try {
    sessionStorage.setItem('nibify:accueil-open', tab);
  } catch {
    // (no storage: the view opens where it was)
  }
  window.dispatchEvent(new Event('nibify:accueil-open'));
  if (spotify.location() !== '/accueil') spotify.navigate('/accueil');
}
