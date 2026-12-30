// Nibify's full-screen player (#10, parts/FullScreen.svelte): opened from the sidebar's record, its ⤢ and its
// lyrics button, and from Spotify's own full-screen buttons; Esc or ✕ closes it. It is
// mounted only while open, so it reads Spotify only then. Closing, it sinks away (`nib-leaving`, its CSS) before it
// goes; opened again meanwhile, it goes at once. Once it covers the window, Spotify's views behind it sleep (`nib-asleep`:
// neither styled nor drawn), so a new song's colours aren't faded across a window nobody sees; they wake as it closes, just
// after it has begun to sink.
import { flushSync, mount, unmount } from 'svelte';
import { danceBack } from './dance';
import { bigViewSeen, bigViewUp, filmOn, leaveBigView, toBigView } from './film';
import { onceDrawn, typedIn } from './focus';
import { onTop } from './onTop';
import { startWhole, wholeClosed, wholeOn } from './whole';
import { settings } from './settings.svelte';
import FullScreen from '../parts/FullScreen.svelte';
import type { SpotifyAdapter, Unsubscribe } from '../spotify/adapter';

let opener: (() => void) | null = null;

/** Spotify's views that sleep behind it: those the window's own grid gives their size */
const BEHIND = '.Root__main-view, .Root__cinema-view, .Root__right-sidebar, .Root__nav-bar, .Root__now-playing-bar, .Root__globalNav, .Root__top-bar';

/** Settings fills the window (parts/Settings.svelte): Spotify's views fade out behind it and sleep, all of them, and only the
 *  room is left; what it returns brings them back. */
export function clearBehind(): () => void {
  const views = [...document.querySelectorAll<HTMLElement>(`${BEHIND}, body > .nib-pull, body > .nib-pull-dim`)];
  const fades = views.map((v) => v.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: CLEAR_MS, fill: 'forwards', easing: 'ease-out' }));
  const behind = sleeper();
  // (and the glass they lie on, which isn't in them: nibify.css)
  document.body.classList.add('nib-cleared');
  const t = setTimeout(() => behind.sleep(true), CLEAR_MS);
  return () => {
    clearTimeout(t);
    document.body.classList.remove('nib-cleared');
    behind.wake();
    for (const f of fades) f?.cancel();
    for (const v of views) v.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: CLEAR_MS, easing: 'ease-out' });
  };
}
const CLEAR_MS = 200;

/** Spotify's big view is put away behind the closing turntable for so long at most (it stood still for 0.5 to 0.9 s at a time
 *  meanwhile, in the owner's Report, and was seen after the 1.5 s this was) */
const COVERED_MS = 6000;
/** … and by then its page has to have been there, with nothing of the view, for so long */
const STILL_MS = 150;
/** a new song's record has flown in by then */
const SETTLED_MS = 1500;

const OURS = '.Root__right-sidebar .nib-np-deck';

/** under a music video in Spotify's own big view its main view is hidden, by Spotify */
const HIDDEN = '.Root__main-view';
/** all but the panel and Spotify's big view, where a music video is */
const NOT_PANEL = BEHIND.replace('.Root__cinema-view, .Root__right-sidebar, ', '');

/** Puts them to sleep, each held at the size it has, and wakes them: all, or all but some. */
function sleeper(): { sleep(all?: boolean): void; wake(but?: string): void } {
  const asleep = new Set<HTMLElement>();
  return {
    sleep(all = false) {
      // (Spotify's panel stays up where its Canvas is shown again here: asleep, it may hold it still. What's nibify's in it sleeps)
      const canvas = !all && settings.fullCanvas !== 'off';
      // (and what else is in Spotify's own whole screen, once this lies in it: lib/whole.ts)
      const host = document.getElementById('nibify-full');
      const beside = host && host.parentElement !== document.body ? [...(host.parentElement?.children ?? [])].filter((el): el is HTMLElement => el instanceof HTMLElement && el !== host) : [];
      const views = [...beside, ...document.querySelectorAll<HTMLElement>(canvas ? `${NOT_PANEL}, .Root__cinema-view, ${OURS}` : BEHIND)].filter((view) => !asleep.has(view)).map((view) => ({ view, size: `${view.clientWidth}px ${view.clientHeight}px` }));
      for (const { view, size } of views) {
        asleep.add(view);
        view.style.containIntrinsicSize = size;
        // (the one a music video is lifted out of stays up: asleep, the video isn't drawn either, lib/film.ts)
        view.dataset.nibBehind = '';
        if (!view.querySelector('.nib-film')) view.classList.add('nib-asleep');
      }
    },
    wake(but) {
      for (const view of asleep) {
        if (but && view.matches(but)) continue;
        asleep.delete(view);
        view.classList.remove('nib-asleep');
        delete view.dataset.nibBehind;
        view.style.containIntrinsicSize = '';
      }
    },
  };
}

/** Opens the full-screen player, where startFullScreen has put it in place (a no-op before). */
export const openFullScreen = (): void => opener?.();

export function startFullScreen(spotify: SpotifyAdapter, { tickMs = 250 } = {}): Unsubscribe {
  let shown: { host: HTMLElement; app: ReturnType<typeof mount>; back: Element | null } | null = null;
  let behind = sleeper();
  /** they've been put to sleep, once it had risen */
  let slept = false;
  let leaveWhole: (() => Promise<void>) | null = null;
  let leaving: (() => void) | null = null;
  const close = () => {
    if (!shown) return;
    const { host, app, back } = shown;
    shown = null;
    clearTimeout(soon);
    wanted = false;
    const was = behind;
    behind = sleeper();
    slept = false;
    let up = false;
    let later: (() => void) | undefined;
    const bringBack = () => {
      if (up) return;
      up = true;
      was.wake();
      document.body.classList.remove('nib-full', 'nib-watch');
      // back where you were, while it sinks away (last: it has the page laid out, once for all of the above)
      if (back instanceof HTMLElement && back.isConnected) back.focus({ preventScroll: true });
    };
    const gone = () => {
      if (leaving !== gone) return;
      leaving = null;
      later?.();
      bringBack();
      void unmount(app);
      // (nameless: it isn't put back, lib/whole.ts)
      host.id = '';
      host.remove();
    };
    leaving = gone;
    // (Spotify's big view left from a video: put away while this still covers it, or your page would be hidden behind nothing)
    const putAway = async () => void (!shown && bigViewUp() && !filmOn(spotify.nowPlaying().track?.isVideo) && (await leaveBigView(undefined, spotify)));
    const whole = leaveWhole;
    leaveWhole = null;
    danceBack();
    host.inert = true;
    const sink = () => {
      host.classList.add('nib-leaving');
      // (its own sinking alone: the record in it turns for as long as music plays, and would keep it here, unseen, for good)
      const sinking = host.firstElementChild?.getAnimations?.() ?? [];
      if (!sinking.length) return gone();
      // (it sinks first, on the graphics card, and the window behind it wakes once that has begun, still covered: all of the
      // window styled, laid out and drawn anew before its first step, nothing moved for a quarter of a second after the press)
      later = onceDrawn(bringBack);
      void Promise.all(sinking.map((a) => a.finished)).then(gone, gone);
    };
    // (a video's on in Spotify: there's nothing of this to be seen)
    if (host.classList.contains('nib-aside')) {
      if (whole) void whole().then(putAway);
      else void putAway();
      return sink();
    }
    const view = coming;
    if (!whole && !view && (!bigViewSeen() || filmOn(spotify.nowPlaying().track?.isVideo))) return sink();
    // Out of Spotify's whole screen first, and of whatever view it leaves you in, all behind the room's bare colour: your page
    // is the first thing seen again (the owner saw Spotify's big view before it)
    host.classList.add('nib-closing', 'nib-cover');
    void (async () => {
      const began = performance.now();
      const since = () => Math.round(performance.now() - began);
      const step = (ms: number) => new Promise((r) => setTimeout(r, ms));
      // (just asked for: not to come up after this has gone)
      await view;
      await whole?.();
      const off = since();
      // (your page sleeps on until Spotify shows it: it's laid out once then, and not for a view that is going)
      was.wake(HIDDEN);
      let up = 0;
      const theirs = () => bigViewSeen() && !filmOn(spotify.nowPlaying().track?.isVideo);
      for (let still = 0; still < STILL_MS && since() < off + COVERED_MS && leaving === gone; still += 50) {
        if (theirs()) {
          up++;
          still = -50;
          // (not waited for past the most: it goes on by itself)
          await Promise.race([putAway(), step(off + COVERED_MS - since())]);
        }
        await step(50);
      }
      wholeClosed(`; closing: left after ${off} ms, ${up ? 'the big view was up, ' : ''}clear after ${since()} ms${theirs() ? ', the big view STILL up' : ''}`);
      if (leaving !== gone) return;
      bringBack();
      later = onceDrawn(sink);
    })();
  };
  /** A music video is on, in Spotify's own big view: out of its way, Spotify awake again; and back once it's over. */
  const aside = (yes: boolean) => {
    if (!shown) return;
    const { host } = shown;
    document.body.classList.toggle('nib-full', !yes);
    document.body.classList.toggle('nib-watch', yes);
    host.classList.toggle('nib-aside', yes);
    // (Spotify's main view sleeps on: Spotify itself has it hidden for as long, and it would be laid out for nothing)
    if (yes) behind.wake(HIDDEN);
    else behind.sleep();
    slept = !yes;
  };
  /** Its ✕ is pointed at: the views behind wake then, under it and unseen, and it goes the quicker once it's pressed; the
   *  pointer gone again, they sleep on. `video`: one was asked for, which begins in Spotify's panel: that alone wakes. (All of
   *  them did, and the window with every cover in it was laid out again and again while Spotify was at it: some 0.75 to 1.1 s
   *  the window stood still, in the owner's Report.) */
  let early = false;
  const leavingSoon = (soon: boolean | 'video') => {
    // (Spotify's big view was put away in Spotify: the page is back)
    if (soon === true && shown?.host.classList.contains('nib-aside')) behind.wake();
    if (!shown || shown.host.classList.contains('nib-aside')) return void (early = false);
    // (in the whole screen: they'd be laid out for that, and once more for the window)
    if (soon === true && wholeOn()) return;
    if (soon && slept) {
      behind.wake(soon === 'video' ? NOT_PANEL : undefined);
      early = true;
    } else if (!soon && early) {
      early = false;
      behind.sleep();
    }
  };
  // Spotify's big view, ready behind the turntable where the song has a music video (the owner's ask): the video is then shown
  // and left in it, with nothing opened or closed at the press. Without its whole screen, which says "press F11 to exit"
  let wanted = false;
  let soon: ReturnType<typeof setTimeout> | undefined;
  let coming: Promise<unknown> | null = null;
  const ready = () => {
    clearTimeout(soon);
    const mine = shown;
    // (a Canvas shown in here is Spotify's panel's own, and stays there)
    if (!mine || !slept || !wanted || coming || settings.wholeScreen || settings.fullCanvas !== 'off' || bigViewUp()) return;
    mine.host.classList.add('nib-cover');
    if (!toBigView()) return mine.host.classList.remove('nib-cover');
    coming = (async () => {
      for (let i = 0; i < 40 && !bigViewUp(); i++) await new Promise((r) => setTimeout(r, 50));
      coming = null;
      if (shown !== mine) return;
      if (slept) behind.sleep();
      onceDrawn(() => shown === mine && mine.host.classList.remove('nib-cover'));
      if (!mine.host.classList.contains('nib-aside') && !mine.host.contains(document.activeElement)) mine.host.querySelector<HTMLElement>('.full')?.focus({ preventScroll: true });
    })();
  };
  const onfilm = (has: boolean) => {
    wanted = has;
    clearTimeout(soon);
    // (once the new record lies on the deck: Spotify stands still for it)
    if (has && slept) soon = setTimeout(ready, SETTLED_MS);
  };
  const open = () => {
    early = false;
    leaving?.();
    if (shown) return;
    const host = document.createElement('div');
    host.id = 'nibify-full';
    document.body.appendChild(host);
    document.body.classList.add('nib-full');
    shown = { host, back: document.activeElement, app: mount(FullScreen, { target: host, props: { spotify, tickMs, onclose: close, onaside: aside, onleaving: leavingSoon, onfilm } }) };
    // (now, so the focus is on its ✕ and Esc is caught before anything else can act on it)
    flushSync();
    // (once it has risen: until then they show through it)
    const mine = shown;
    // Spotify's whole screen is asked for once this covers the window, with all behind asleep: none of its coming is seen
    // (a dark bar of Spotify's was, through the turntable still rising), and the window isn't laid out anew for its size
    const risen = () => {
      if (shown !== mine) return;
      host.classList.add('nib-risen');
      if (host.classList.contains('nib-aside')) return;
      behind.sleep();
      slept = true;
      if (!settings.wholeScreen) return ready();
      const uncover = () => void (shown === mine && host.classList.remove('nib-cover'));
      host.classList.add('nib-cover');
      leaveWhole = startWhole(host, {
        there: () => {
          if (shown !== mine) return;
          onceDrawn(uncover);
          if (slept) behind.sleep();
          // (Spotify's own took the keys with it)
          if (!host.classList.contains('nib-aside') && !host.contains(document.activeElement)) host.querySelector<HTMLElement>('.full')?.focus({ preventScroll: true });
        },
        // (with a video on you're left with that, in Spotify)
        lost: () => void (shown === mine && close()),
        not: uncover,
      });
      if (!leaveWhole) uncover();
    };
    const rising = host.firstElementChild?.getAnimations?.() ?? [];
    void Promise.all(rising.map((a) => a.finished)).then(risen, () => {});
  };
  opener = open;
  const offButton = spotify.onFullScreenButton(() => (shown ? close() : open()));
  // T, from anywhere in Spotify, and T again: not where something is typed, and not under a menu or a window
  const onT = (e: KeyboardEvent) => {
    if (e.key?.toLowerCase() !== 't' || e.repeat || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || typedIn(e.target)) return;
    const over = onTop();
    if (over && over !== shown?.host) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (shown) close();
    else open();
  };
  window.addEventListener('keydown', onT, true);
  return () => {
    window.removeEventListener('keydown', onT, true);
    offButton();
    close();
    leaving?.();
    if (opener === open) opener = null;
  };
}
