// The new song's name in Spotify's bottom bar and its Now Playing panel as soon as Spotify says the song changed. Spotify
// writes them itself 0.6 to 1.2 s later on a slow computer (the owner's Report: long after nibify's own record and colours),
// so the old song's name stood beside the new one's cover.
// Written into the text that's there, no element touched: Spotify's React then sets the same words on the same text. That
// holds for the name, which each song has one of. Its artists are links, some kept from one song to the next and not
// written again: one of nibify's there could stay for good. So the old song's go out of sight instead, till Spotify has
// written the new one's.
import type { SpotifyAdapter, Track, Unsubscribe } from '../spotify/adapter';

const PLACES = '.Root__now-playing-bar, .Root__right-sidebar';
/** Spotify's event can come before its player has the new song: looked at again this long after it */
const AGAIN_MS = [40, 120, 300];
/** the old artists are out of sight no longer than this */
const WAIT_MS = 2000;

/** the text of a link that holds nothing but one */
function onlyText(link: Element): Text | null {
  const texts = document.createTreeWalker(link, NodeFilter.SHOW_TEXT);
  const first = texts.nextNode() as Text | null;
  return first && !texts.nextNode() ? first : null;
}
const people = (t: Track) => t.artists.map((a) => a.uri).join();

/** the artists out of sight, till they change (or it has been long enough), and whose they are */
const hidden = new Map<Element, { whose: string; show: () => void }>();
function hide(artists: Element, whose: string): void {
  hidden.get(artists)?.show();
  const show = () => {
    clearTimeout(enough);
    watch.disconnect();
    hidden.delete(artists);
    artists.removeAttribute('data-nib-waits');
  };
  const watch = new MutationObserver(show);
  watch.observe(artists, { childList: true, characterData: true, subtree: true });
  const enough = setTimeout(show, WAIT_MS);
  hidden.set(artists, { whose, show });
  artists.setAttribute('data-nib-waits', '');
}

/** what stands under the song's name, saying the old song's artists and no more (or out of sight already, skipped on
 *  before Spotify wrote any): beside the name, or beside what holds it */
function under(name: Element, place: Element, of: Track): Element | null {
  const said = of.artists.map((a) => a.name);
  // (an E for explicit, and what stands between them)
  const most = said.join(', ').length + 12;
  const theirs = (el: Element) => hidden.has(el) || (el.textContent!.length <= most && el.textContent!.includes(said[0]!));
  for (let el: Element | null = name; el && el !== place; el = el.parentElement)
    for (let next = el.nextElementSibling; next; next = next.nextElementSibling) if (theirs(next)) return next;
  return null;
}

/** (found by what they say: what Spotify calls the parts round them is scrambled, and new in each version) */
function writeNames(now: Track, before: Track | null): void {
  if (!before?.name || !before.artists[0]?.name || !now.name) return;
  for (const place of document.querySelectorAll(PLACES)) {
    for (const link of place.querySelectorAll('a')) {
      // (nibify's own player says its own)
      if (link.textContent !== before.name || link.closest('[id^="nibify"]')) continue;
      const name = onlyText(link);
      // (nothing under it: an album or a playlist of the same name, in the panel's top line)
      const artists = name && under(link, place, before);
      if (!artists) continue;
      if (name.data !== now.name) name.data = now.name;
      // (skipped on before Spotify wrote any: the ones there are an earlier song's, and right again if it's gone back to)
      const was = hidden.get(artists);
      const whose = was?.whose ?? people(before);
      if (people(now) !== whose) hide(artists, whose);
      else was?.show();
      break;
    }
  }
}

export function startNamesAtOnce(spotify: SpotifyAdapter): Unsubscribe {
  let shown = spotify.nowPlaying().track;
  let later: ReturnType<typeof setTimeout>[] = [];
  const look = () => {
    const now = spotify.nowPlaying().track;
    if (!now || now.uri === shown?.uri) return;
    const before = shown;
    shown = now;
    // (an ad or an episode has its words elsewhere)
    if (/^spotify:(track|local):/.test(now.uri)) writeNames(now, before);
  };
  const off = spotify.onSongChange(() => {
    for (const t of later) clearTimeout(t);
    look();
    later = AGAIN_MS.map((ms) => setTimeout(look, ms));
  });
  return () => {
    off();
    for (const t of later) clearTimeout(t);
    for (const { show } of [...hidden.values()]) show();
  };
}
