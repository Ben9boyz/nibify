<!--
  Nibify's full-screen player (#10), after nibify-old's Listening view: the whole window becomes the turntable. The
  sleeve and the record on the platter on the left, leaning after the mouse, the arm crossing the record as its side
  plays; the song, its bar, and the controls and the volume on one piece of glass in the middle, under them its record, a piece a song, and what comes next; and the words, lit line by
  line as they're sung, on the right. Esc or ✕ closes it (lib/fullscreen.ts).
  The record is pressed as Settings says (#11); with a lock on, its chip shows over the title and next and
  previous stay inside the record (#7). Pressing the sleeve brings it in front of the turntable;
  pressed again, it goes back beside it. Look (beside ✕, under the controls) changes the
  record and the player here, as Settings → Record does. Everything grows with the window. Space plays and pauses, ← →
  wind 5 s, ↑ ↓ turn the volume, M mutes, L likes. The controls stay where they are; only the pointer goes, at rest.
-->
<script lang="ts">
  import { canMove, ownBehind } from '../lib/room.svelte';
  import { themeOf } from '../lib/themes';
  import { afterLayout } from '../lib/afterLayout';
  import { fade } from 'svelte/transition';
  import { onDestroy, onMount, tick, untrack } from 'svelte';
  import { byDisc } from '../lib/byDisc';
  import { clock } from '../lib/format';
  import { say, tryTo } from '../lib/say';
  import { isSingle, onRecord } from '../lib/onRecord.svelte';
  import { wasHeard } from '../lib/heard.svelte';
  import { tiltFor, type Tilt } from '../lib/palette';
  import { createPlayer } from '../lib/player.svelte';
  import { createQueue } from '../lib/queue.svelte';
  import { settings } from '../lib/settings.svelte';
  import { keepInside, stepInto } from '../lib/focus';
  import { chipText, isOn } from '../lib/lock';
  import { locks, lockedStep } from '../lib/lock.svelte';
  import type { Album, Repeat, ShelfRecord, SpotifyAdapter, Track } from '../spotify/adapter';
  import Cover from './Cover.svelte';
  import { hasCanvas } from '../lib/canvases';
  import { patiently } from '../lib/patient';
  import { lookFor } from '../lib/pictures';
  import { dance } from '../lib/dance';
  import { byLine, sameName, sizeOf, titleOf } from '../lib/title';
  import { bigViewUp, fills, filmOn, filmShown, filmSwitch, filmTimed, onSongSwitch, pressFilm, songSwitch, toBigView, turnFilmOff } from '../lib/film';
  import { wholeOn } from '../lib/whole';
  import { every } from '../lib/beat';
  import Film from './Film.svelte';
  import { pressRepeat, pressShuffle, REPEAT_SAID, repeatNext } from '../lib/modes';
  import { playRecord, playSong } from '../lib/playRecord';
  import { WAY_SAID, wayNow } from '../lib/shuffleMemory.svelte';
  import Icon, { type IconName } from './Icon.svelte';
  import Deck from './Deck.svelte';
  import FullCanvas from './FullCanvas.svelte';
  import Words from './Words.svelte';
  import RecordLook from './RecordLook.svelte';
  import HeldSleeve from './HeldSleeve.svelte';
  import RecordPicker from './RecordPicker.svelte';

  let { spotify, tickMs = 250, onclose, onaside, onleaving }: { spotify: SpotifyAdapter; tickMs?: number; onclose: () => void; /** out of the way of Spotify's own view, a video in it; and back */ onaside?: (yes: boolean) => void; /** its ✕ is pointed at, or no longer: it may close in a moment; `video`: one was asked for */ onleaving?: (soon: boolean | 'video') => void } = $props();

  // svelte-ignore state_referenced_locally (fixed while it's open)
  const player = createPlayer(spotify, tickMs);
  // svelte-ignore state_referenced_locally (fixed while it's open)
  const queue = createQueue(spotify, 2000);
  onDestroy(() => {
    player.stop();
    queue.stop();
    clearTimeout(resting);
  });

  const now = $derived(player.now);
  const track = $derived(now.track);
  const next = $derived(queue.now.queued[0] ?? queue.now.nextFrom[0] ?? null);

  const sameRecord = $derived(!!track && !!next && (next.track.album?.uri ? next.track.album.uri === track.album.uri : !!track.coverUrl && next.track.coverUrl === track.coverUrl));

  // ── the record: the playing song's album, to place the song on its disc (the needle, the bar of songs) ──
  // svelte-ignore state_referenced_locally (fixed while it's open)
  const record = onRecord(spotify, () => player.now);
  const place = $derived(record.place);

  /** the songs of the side that's on: beside the player when the one playing has no words */
  const songs = $derived(place?.disc.tracks ?? []);
  const play = (uri: string) => {
    if (track) void tryTo('play that song', spotify.playAlbum(track.album.uri, uri), player.refresh);
  };
  // (the playing one kept in sight on a long record)
  const songAt = $derived(place?.index ?? -1);
  // ── the right-hand side: the words, or the queue, or neither (the one that's on, pressed again): the turntable and the controls
  // then have the whole width; as you left it ──
  type Side = 'words' | 'queue';
  const SIDES: [Side, string, IconName][] = [
    ['words', 'Lyrics', 'lyrics'],
    ['queue', 'Queue', 'queue'],
  ];
  const SIDE_KEY = 'nibify:full-side';
  // svelte-ignore state_referenced_locally (fixed while it's open)
  const kept = spotify.stored(SIDE_KEY);
  let side = $state<Side | null>(kept === 'none' ? null : (SIDES.find(([id]) => id === kept)?.[0] ?? 'words'));
  // (nothing on: neither words nor queue to show, but a record to choose. Between two songs there's none for a moment: not that)
  let makeWay = $state(false);
  let empty = $state(untrack(() => !track));
  $effect(() => {
    if (track) return untrack(() => void (!empty || (side && !makeWay ? moved(() => (empty = false)) : (empty = false))));
    const soon = setTimeout(() => (empty = true), 1500);
    return () => clearTimeout(soon);
  });
  // (the record picker takes the right side: with neither words nor queue there, turntable and controls make way for it,
  // till the record chosen there is laid down)
  $effect(() => {
    // (a narrow window has it on a panel over them, RecordPicker.svelte: moving would win nothing)
    const on = (picking && untrack(() => makeWay || !full?.clientWidth || full.clientWidth > 1180)) || ((holding || carried) && untrack(() => makeWay));
    untrack(() => {
      if (makeWay === on) return;
      if (side && !empty) makeWay = on;
      else void moved(() => (makeWay = on));
    });
  });
  /** a Canvas is on (or the next song's on its way), and the stage stands for it: how, below */
  let column = $state(false);
  /** how the stage stands for the Canvas that's on; null: there's none */
  const lay = $derived(column && settings.fullCanvas !== 'off' ? settings.fullCanvas : null);
  /** nothing on the right: turntable and controls have the whole width, and a Canvas in the middle goes right with them */
  const alone = $derived((!side || empty) && !makeWay && lay !== 'words' && lay !== 'under');
  /** (the words are under the song there, and the Canvas has the turntable's place) */
  let width = $state(0);
  const narrow = $derived(!!width && width <= 1180);
  /** the Canvas stands where the words are, till they're asked for: their button brings them over it, and it back */
  let peek = $state(false);
  const covered = $derived(lay === 'words' && !peek && !narrow);
  const turnTo = (pressed: Side) => {
    if (lay === 'words' && !narrow && (covered || side === pressed)) {
      peek = covered;
      if (peek && side !== pressed) spotify.store(SIDE_KEY, (side = pressed));
      return;
    }
    const to = side === pressed ? null : pressed;
    spotify.store(SIDE_KEY, to ?? 'none');
    if ((side && to) || lay === 'under') side = to;
    else void moved(() => (side = to));
  };
  const MOST = 60;
  interface Row {
    key: string;
    track: { uri: string; name: string; artists: { name: string }[]; durationMs: number; coverUrl?: string | null };
    /** its number on the record; without one, its cover is shown */
    no?: number;
    /** the first of this disc, on a record of more than one */
    disc?: number;
    now?: boolean;
    past?: boolean;
    go: () => void;
  }
  /** A record played in its order is its own queue: all its songs, with those you queued after the one playing. Anything else
   *  (a playlist, shuffled, a queued song from elsewhere): the one playing and what comes after it. */
  const inOrder = $derived(!!track && !now.shuffle && songs.length > 0 && now.contextUri === track.album.uri && songAt >= 0);
  /** how much of a song of the record has played: those before this one all have in its own order; else the ones heard */
  const played = (seg: { track: { uri: string }; fill: number }, i: number) => (inOrder || i === songAt ? seg.fill : wasHeard(now.contextUri, seg.track.uri) ? 1 : 0);
  const rows = $derived.by((): Row[] => {
    if (!track) return [];
    const entry = (e: { uid: string; track: Row['track'] }, i: number): Row => ({ key: `${e.uid} ${i}`, track: e.track, go: () => jump(e.uid) });
    const mine = queue.now.queued.map(entry);
    if (!inOrder) return [{ key: 'now', track, now: true, go: () => {} }, ...mine, ...queue.now.nextFrom.slice(0, MOST).map((e, i) => entry(e, mine.length + i))];
    // (all its discs, each song by its own number: the other discs' came from the queue, with covers where these have numbers)
    const all = byDisc(record.album?.songs ?? songs);
    const every = all.flatMap((d) => d.tracks.map((s, i) => ({ s, disc: all.length > 1 && i === 0 ? d.number : undefined })));
    const on = every.findIndex(({ s }) => s.uri === (track.songUri ?? track.uri));
    const line = every.map(({ s, disc }, i): Row => ({ key: `${s.uri} ${s.disc} ${s.n}`, track: s, no: s.n, disc, now: i === on, past: i < on, go: () => play(s.uri) }));
    return [...line.slice(0, on + 1), ...mine, ...line.slice(on + 1)];
  });
  const jump = (uid: string) => void tryTo('play that song', spotify.jumpTo(uid), () => (player.refresh(), queue.refresh()));

  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let tracklist = $state<HTMLElement>();
  const rowAt = $derived(rows.findIndex((x) => x.now));
  $effect(() => {
    const list = tracklist;
    const row = list?.children[rowAt] as HTMLElement | undefined;
    if (list && row) return afterLayout(list, () => list.scrollTo?.({ top: row.offsetTop - list.clientHeight / 2 + row.clientHeight / 2, behavior: calm ? 'auto' : 'smooth' }));
  });


  // ── the deck leans after the mouse, 10° at most; not at all when the system asks for less motion ──
  let deck = $state<HTMLElement>();
  let pointer = $state<{ x: number; y: number } | null>(null);
  let box = { left: 0, top: 0, width: 0, height: 0 };
  const measure = () => deck && (box = deck.getBoundingClientRect());
  /** the sleeve is taken up, to look at (parts/HeldSleeve) */
  let holding = $state(false);
  /** …or it's another record, from the right (parts/RecordPicker): where it was taken from, and its songs once they're read */
  let other = $state.raw<{ rec: ShelfRecord; from: Element | null } | null>(null);
  const tilt: Tilt = $derived(
    // (flat while a record is carried over to it: it's laid where it lies)
    calm || (holding && !!other)
      ? tiltFor(null, box, 0)
      : settings.tiltMode === 'static'
        ? { x: 0, y: 0, sheen: -30, live: false }
        : tiltFor(pointer, box, 10),
  );

  // ── a Canvas behind it: it's in the middle, the name and the buttons on top of it and the turntable on its left; or (Settings)
  // the left side is the video's, and turntable, name and buttons stand in one column beside it.
  // From one song with a Canvas to the next it stays so while the next one's is on its way ──
  // (one comes within 1.4 s of the song, in the owner's Reports; a song known to have none isn't waited for)
  const NONE_MS = 1700;
  const songOn = $derived(track?.uri);
  const roomy = $derived(settings.fullCanvas === 'room' || settings.fullCanvas === 'behind' || settings.fullCanvas === 'under' || settings.fullCanvas === 'beside');
  /** the whole of it on a card of its own, at one of the stage's places */
  const carded = $derived(settings.fullCanvas === 'over' || settings.fullCanvas === 'stand' || settings.fullCanvas === 'words' || settings.fullCanvas === 'deck');
  let canvasOn = $state(false);
  let deckcell = $state<HTMLElement>();
  let np = $state<HTMLElement>();
  const toColumn = (on: boolean) => (column === on ? undefined : moved(() => (column = on)));
  /** the turntable and the controls glide from where they stood to where `change` puts them */
  async function moved(change: () => void): Promise<void> {
    const parts = [deckcell, np].filter((el) => !!el);
    const from = parts.map((el) => el.getBoundingClientRect());
    change();
    await tick();
    if (calm) return;
    parts.forEach((el, i) => {
      const [a, b] = [from[i]!, el.getBoundingClientRect()];
      if (!el.animate || !a.width || !b.width) return;
      // (the words keep their size on the way, the turntable grows into its new one)
      const k = el === np ? 1 : a.width / b.width;
      el.animate([{ transformOrigin: '0 0', transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${k})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 520, easing: 'cubic-bezier(0.22, 0.8, 0.2, 1)' });
    });
  }
  $effect(() => {
    if (canvasOn) return untrack(() => void toColumn(true));
    if (settings.fullCanvas === 'off' || !songOn) return untrack(() => void toColumn(false));
    const sure = setTimeout(() => void toColumn(false), untrack(() => hasCanvas(track)) === false ? 0 : NONE_MS);
    return () => clearTimeout(sure);
  });

  // ── the bar: while it's dragged it shows where it will land; Spotify seeks only when it's let go ──
  let dragging = $state<number | null>(null);
  // (in half seconds: a pixel or two, and half the drawing)
  const at = $derived(dragging ?? Math.min(Math.floor(now.positionMs / 500) * 500, track?.durationMs ?? 0));
  const valueOf = (e: Event) => Number((e.currentTarget as HTMLInputElement).value);
  const act = (fn: () => void) => () => {
    fn();
    player.refresh();
  };
  const seekTo = (ms: number) => {
    spotify.seek(ms);
    player.refresh();
  };
  const like = () => {
    if (!track) return;
    // (by the L key alone, with no heart to show it: said)
    const on = !now.liked;
    void tryTo('change Liked Songs', spotify.setLiked(track.uri, on), () => (player.refresh(), say(on ? 'Added to Liked Songs' : 'Taken out of Liked Songs')));
  };
  const loudness = (v: number) => {
    if (now.muted) spotify.toggleMute();
    spotify.setVolume(Math.min(1, Math.max(0, v)));
  };

  // ── at rest: the mouse still for a while as the music plays, the pointer goes (the controls went too: they stay now) ──
  const REST_MS = 1600;
  let still = $state(false);
  /** gone about with Tab, till the mouse moves: what has the focus stays plain to see */
  let tabbed = $state(false);
  let full = $state<HTMLElement>();
  let resting: ReturnType<typeof setTimeout> | undefined;
  function wake(): void {
    still = false;
    clearTimeout(resting);
    resting = setTimeout(() => (still = true), REST_MS);
  }
  // (the buttons on a Canvas in the middle come up for the mouse there alone, the owner's ask: anywhere else the video stays
  // clear, and they leave soon after the mouse does)
  const LEFT_MS = 700;
  let near = $state(true);
  let leaves: ReturnType<typeof setTimeout> | undefined;
  let inside = false;
  function nearBy(there: boolean, ms = REST_MS): void {
    if (!there && !inside) return;
    inside = there;
    if (there) near = true;
    clearTimeout(leaves);
    leaves = setTimeout(() => (near = false), there ? ms : LEFT_MS);
  }
  function overMiddle(x: number): boolean {
    const r = np?.getBoundingClientRect();
    return !!r && x >= r.left - 24 && x <= r.right + 24;
  }
  $effect(() => {
    // (shown as a Canvas comes, then gone, wherever the mouse is)
    if (column) untrack(() => nearBy(true));
    return () => clearTimeout(leaves);
  });
  const volume = $derived(now.muted ? 0 : Math.round(now.volume * 100));

  // ── leaving: Esc (before anything else in Spotify takes it) or ✕. (A press on the empty room did too: it was hit by mistake, above the turntable) ──
  let x = $state<HTMLButtonElement>();
  /** the Look panel is open */
  let looking = $state(false);
  const quiet = $derived((column && settings.fullCanvas === 'room' ? !near : still) && !tabbed && !now.paused && dragging === null && !looking);
  /** how far the name and the bars go down as the buttons under them leave: the room those took (measured as they go) */
  let sink = $state(0);
  $effect(() => {
    if (!quiet || !np) return;
    sink = np.offsetHeight - (np.querySelector<HTMLElement>('.above')?.offsetHeight ?? 0);
  });
  /** another record is being chosen (parts/RecordPicker) */
  let picking = $state(false);
  let itsSongs = $state.raw<Album | null>(null);
  let unread = $state(false);
  $effect(() => {
    const uri = other?.rec.uri;
    itsSongs = null;
    unread = false;
    if (!uri) return;
    return patiently(() => (uri.includes(':playlist:') ? spotify.playlist(uri) : spotify.album(uri)), { got: (a) => ((itsSongs = a), (unread = false)), failed: () => (unread = true) }).stop;
  });
  const sleeveOn = () => deck?.querySelector('.slv:not(.spot, [inert]) .jacket');
  /** a record's place on the deck, by how many songs are on it (not known: as large as the one that's there) */
  const spotFor = (songs?: number) => deck?.querySelector(`.spot[data-size='${songs === undefined ? deck.querySelector<HTMLElement>('.slv:not(.spot, [inert])')?.dataset.size : settings.singles45 && isSingle(songs) ? '45' : 'lp'}']`);
  /** another record is on its way over to the deck: what's there stays till it's laid down */
  let carried = $state(false);
  function hold(rec: ShelfRecord, from: Element | null): void {
    looking = false;
    // (the one on the deck: taken up from there)
    other = track && rec.uri === track.album.uri ? null : { rec, from };
    holding = true;
  }
  /** the record in your hands begins, from a song or as a whole (as Spotify has it, shuffled or not); the crate goes back */
  function begin(uri?: string): void {
    const rec = other?.rec;
    if (!rec) return void (track && uri && tryTo('play that', spotify.playAlbum(track.album.uri, uri), player.refresh));
    picking = false;
    const done = () => (player.refresh(), queue.refresh());
    void (uri ? tryTo(`play ${rec.name}`, playSong(spotify, rec.uri, uri), done) : playRecord(spotify, rec.uri, done));
  }
  const title = $derived(titleOf(track?.name ?? 'The platter is empty.'));
  // ── the song's music video, when one is on: in Spotify's own big view, the smoothest there is, this one aside for as long
  // (Spotify's own Switch to audio is the way back, as is Esc). Where Spotify doesn't open that view, its video is lifted over this
  // (Film.svelte) ──
  let film = $state.raw<HTMLVideoElement | null>(null);
  /** the song has one, by Spotify's own switch */
  let hasFilm = $state(false);
  /** put away for this song, the video going on */
  let backFrom = $state<string | null>(null);
  let between = $state(false);
  /** it's being turned off: the record is shown, till Spotify has taken the video down (its song has another address by then) */
  let ending = $state(false);
  let endsBy = 0;
  const ENDS_MS = 5000;
  let lastFilm = 0;
  /** where it's shown: `ask` till Spotify's view is up */
  let where = $state<'ask' | 'spotify' | 'lifted'>('ask');
  let since = 0;
  let expanded = false;
  const EXPAND_MS = 500;
  /** the button was pressed: looked for often, and Spotify's panel woken meanwhile, unseen, or its own would come the later */
  let asked = $state(0);
  const ASKED_MS = 8000;
  $effect(() => {
    if (!asked) return;
    onleaving?.('video');
    const off = every(lookFilm, 60);
    const late = setTimeout(notComing, ASKED_MS);
    return () => (off(), clearTimeout(late));
  });
  const notComing = () => ((asked = 0), onleaving?.(false));
  const came = (what: string) => asked && filmTimed(`${what} ${Math.round(performance.now() - asked)} ms`);
  const LIFT_MS = 2200;
  const PUT_AWAY_MS = 1500;
  const lookFilm = () => {
    findFilm();
    if (!watching) return void ((where = 'ask'), (since = 0), (expanded = false));
    since ||= Date.now();
    if (where === 'lifted') return;
    const waited = Date.now() - since;
    if (bigViewUp() || (wholeOn() && (film ? fills(film) : where === 'spotify'))) {
      if (where === 'ask') {
        filmShown('in Spotify’s own view');
        came('its view');
      }
      where = 'spotify';
      asked = 0;
      since = Date.now();
    } else if (where === 'spotify') {
      // (you put its view away yourself, the video going on: you're in Spotify now)
      onleaving?.(true);
      if (film && waited > PUT_AWAY_MS) onclose();
    } else if (waited > LIFT_MS) (where = 'lifted'), asked && notComing();
    else if (!expanded && waited > EXPAND_MS && !wholeOn()) {
      expanded = true;
      toBigView();
    }
  };
  /** How long the screen is held with no video there: while Spotify still says one is on, till it comes; a while where the
   *  song has one, or is the one it was; with none to be had, hardly, or you looked at Spotify's own view of a cover. */
  const holdFor = () => (track?.isVideo || songSwitch() ? 5000 : track?.videoLink || track?.uri === filmOf || filmSwitch() ? 1200 : 600);
  let filmOf = '';
  const findFilm = () => {
    const found = track ? filmOn(track.isVideo) : null;
    // (down: no other is waited for either)
    if (ending && !found) return void ((film = null), (between = ending = false));
    if (ending && Date.now() > endsBy) ending = false;
    // (from one video to another Spotify has none for a moment: the screen is held for it, not given back to the record)
    if (found && !film) came('the video');
    if (found) (lastFilm = Date.now()), (filmOf = track!.uri);
    else if (watching && Date.now() - lastFilm < holdFor()) {
      film = null;
      return void (between = true);
    }
    between = false;
    film = found;
    // (its buttons are only there while the mouse is on Spotify's big view: by what's said of the song, then)
    hasFilm = !!film || !!filmSwitch() || ((wholeOn() || bigViewUp()) && !!track?.videoLink);
  };
  onDestroy(every(lookFilm, 250));
  onMount(lookFilm);
  const watching = $derived((!!film || between) && !ending && !!track && backFrom !== track.uri);
  const aside = $derived(watching && where === 'spotify');
  let was = false;
  $effect(() => {
    const gone = aside;
    if (gone === was) return;
    was = gone;
    untrack(() => {
      if (gone) (document.activeElement as HTMLElement | null)?.blur?.();
      onaside?.(gone);
      if (!gone) (wake(), x?.focus({ preventScroll: true }));
    });
  });
  function toFilm(): void {
    backFrom = null;
    ending = false;
    if (film || asked) return;
    asked = performance.now();
    filmTimed('');
    void pressFilm().then((did) => {
      if (did) return;
      notComing();
      say('Spotify’s switch to the video isn’t there.');
    });
  }
  /** the record is there at once, whatever Spotify takes to do it */
  const toRecord = () => ((backFrom = track?.uri ?? null), (ending = true), (endsBy = Date.now() + ENDS_MS));
  // (Spotify's own switch pressed, in its big view: that stayed up a while, with its lyrics and the cover)
  onDestroy(onSongSwitch(() => watching && toRecord()));
  function filmOff(): void {
    toRecord();
    void turnFilmOff(spotify).then(() => (player.refresh(), queue.refresh()));
  }
  let held = $state<{ back(): void }>();
  const putBack = () => {
    holding = carried = false;
    const was = other?.from?.closest('button');
    other = null;
    void tick().then(() => (picking && was?.isConnected ? was : deck?.querySelector<HTMLElement>('.take'))?.focus({ preventScroll: true }));
  };
  $effect(() => {
    if (!track && !other) holding = false;
  });
  /** Tab was used: the focus is where you put it, so Space presses that button, as anywhere */
  let tabbing = false;
  const WIND_MS = 5000;
  const KEYS: Record<string, () => void> = {
    ' ': () => spotify.togglePlay(),
    ArrowLeft: () => spotify.seek(Math.max(0, now.positionMs - WIND_MS)),
    ArrowRight: () => track && spotify.seek(Math.min(track.durationMs, now.positionMs + WIND_MS)),
    ArrowUp: () => loudness((now.muted ? 0 : now.volume) + 0.05),
    ArrowDown: () => loudness((now.muted ? 0 : now.volume) - 0.05),
    m: () => spotify.toggleMute(),
    l: like,
  };
  const onKey = (e: KeyboardEvent) => {
    // (closed, and sinking away: the keys are Spotify's again)
    if (x?.closest('.nib-leaving, .nib-closing')) return;
    // (Spotify's view is up, and has its own keys; Esc is out of a whole screen or a menu of its first)
    if (aside && (e.key !== 'Escape' || (document.fullscreenElement && !wholeOn()) || document.querySelector('[data-tippy-root], #context-menu'))) return;
    wake();
    nearBy(true);
    if (e.key === 'Tab') tabbing = tabbed = true;
    if (e.defaultPrevented) return;
    // (what's typed there is typed there)
    if (e.key !== 'Escape' && (e.target as Element | null)?.closest?.('.picker')) return;
    const press = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (press && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
      // (a slider and the Look panel keep their own arrows)
      const on = e.target as Element | null;
      if (e.key.startsWith('Arrow') && on?.closest?.('input, .lookpanel')) return;
      if (e.key === ' ' && tabbing && on?.closest?.('button')) return;
      // (on a song in a list, up and down go from song to song, as in Spotify)
      const songs = e.key === 'ArrowUp' || e.key === 'ArrowDown' ? on?.closest?.('.held .songs, .tracks') : null;
      if (songs && on?.matches('button')) {
        const all = [...songs.querySelectorAll<HTMLElement>('li > button')];
        const to = all[all.indexOf(on as HTMLElement) + (e.key === 'ArrowDown' ? 1 : -1)];
        e.preventDefault();
        e.stopPropagation();
        to?.focus();
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat && !e.key.startsWith('Arrow')) return;
      press();
      player.refresh();
      return;
    }
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    // (Esc closes what's open over it first)
    if (watching) filmOff();
    else if (held) held.back();
    else if (picking) picking = false;
    else if (looking) looking = false;
    else onclose();
  };
  // (Tab goes round in here: past the last button it went on into Spotify's panel, awake behind this for its Canvas, unseen.
  // The record held up keeps it to itself, and Spotify's own view, with a video, is its own.)
  $effect(() => (full && !aside && !holding ? keepInside(full) : undefined));
  // (the Look panel opened from the keyboard: the next Tab is its first button, and closed, you're back on the one that opened it)
  let lookBox = $state<HTMLElement>();
  let lookButton = $state<HTMLElement>();
  $effect(() => {
    if (!lookBox || !untrack(() => tabbed)) return;
    stepInto(lookBox);
    return () => {
      const on = document.activeElement;
      if ((!on || on === document.body) && lookButton?.isConnected) lookButton.focus({ preventScroll: true });
    };
  });
  onMount(() => {
    // (on the view itself, not on its ✕: opened by a key, that had a ring round it each time)
    if (full) stepInto(full);
    wake();
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });
  const outside = (e: MouseEvent) => {
    if (!(e.target === e.currentTarget || (e.target as Element).classList?.contains('stage'))) return;
    if (picking) picking = false;
    else looking = false;
  };

  // the cover, blurred, dancing behind it all (lib/dance.ts); or, in a room of your own colours (not Spotify's, which has no light in it), glowing behind the deck: the last song's stays until the new one is ready
  let glow = $state<string | null>(null);
  $effect(() => {
    const url = track?.coverUrl;
    if (!url || settings.coverGlow || ownBehind(settings)) return void (glow = null);
    return lookFor(url, (look) => (glow = look?.blur ?? null));
  });
</script>

{#snippet timeline(track: Track)}
  <span class="bar" class:mute={!track.durationMs} style:--done="{track.durationMs ? (at / track.durationMs) * 100 : 0}%">
    <input type="range" aria-label="Seek" disabled={!track.durationMs} min="0" max={track.durationMs} step="1000" value={at} oninput={(e) => (dragging = valueOf(e))}
      onchange={(e) => {
        seekTo(valueOf(e));
        dragging = null;
      }} />
  </span>
  <!-- (the DJ talking has no length: nothing to follow or to wind to) -->
  <span class="times"><span class:mute={!track.durationMs} aria-hidden="true">{clock(at)}</span>
    {#if isOn(locks.lock, locks.now)}<span class="lk" title="Locked to what’s playing. Its time left"><Icon name="lock" size={12} />{chipText(locks.lock, locks.now)}</span>{/if}
    <span class:mute={!track.durationMs} aria-hidden="true">{clock(track.durationMs)}</span></span>
{/snippet}

<!-- (a press on the empty room puts away what's open over it; Esc does the same from anywhere) -->
<!-- svelte-ignore a11y_click_events_have_key_events -->
<div class="full" bind:this={full} bind:clientWidth={width} class:aside class:rest={still && !now.paused && !looking && dragging === null} role="dialog" aria-modal="true" aria-label="Now playing" tabindex="-1" onclick={outside} onpointerenter={measure} onpointermove={(e) => {
    pointer = { x: e.clientX, y: e.clientY };
    tabbed = false;
    wake();
    if (column) nearBy(overMiddle(e.clientX));
  }} onpointerleave={() => ((pointer = null), nearBy(false))}>
  <!-- (one fades over the other: a fading background-image was drawn anew, this wide, on every frame) -->
  {#if canMove(settings) || themeOf(settings.look)}<div class="nib-dance" class:column={column && roomy} {@attach dance}></div>{/if}
  {#key glow}{#if glow}<div class="glow" class:column={column && roomy} transition:fade={{ duration: 900 }} style:background-image="url('{glow}')" aria-hidden="true"></div>{/if}{/key}
  {#if watching && where === 'lifted' && track}
    <Film video={film} name={track.name} by={track.artists.map((a) => a.name).join(', ')} paused={now.paused} onplay={act(() => spotify.togglePlay())} onoff={filmOff}>{#snippet bar()}{@render timeline(track)}{/snippet}</Film>
  {/if}
  {#if roomy}<FullCanvas {track} paused={now.paused} on={settings.fullCanvas === 'beside' || settings.fullCanvas === 'behind' || settings.fullCanvas === 'under' ? settings.fullCanvas : 'room'} over={(!!side && !empty) || picking} look={settings.canvasLook} {quiet} low={settings.canvasLow} aside={alone} bind:shows={canvasOn} />{/if}
  {#if looking}
    <div class="lookpanel" bind:this={lookBox} role="group" aria-label="The record and the player">
      <RecordLook cover={track?.coverUrl ?? null} />
    </div>
  {/if}

  <RecordPicker {spotify} still={still && !picking} now={track ? { uri: track.uri, artists: track.artists.map((a) => a.name), from: [now.contextUri, track.album.uri] } : null} bind:open={picking} onhold={hold} away={holding} />

  {#if holding && other}
    <HeldSleeve bind:this={held} rec={other.rec} album={itsSongs} {unread} {track} {now} from={() => other?.from} onto={spotFor} shows={() => sleeveOn()?.querySelector('img')?.src} songs={record.known ? record.album?.songs.length : undefined} oncarry={(on) => (carried = on)} onplay={begin} ontoggle={act(() => spotify.togglePlay())} onback={putBack} />
  {:else if holding && track}
    <HeldSleeve bind:this={held} rec={{ uri: track.album.uri, name: track.album.name, by: track.artists.map((a) => a.name).join(', '), imageUrl: track.coverUrl }} album={record.album} {track} {now} from={sleeveOn} onplay={begin} ontoggle={act(() => spotify.togglePlay())} onback={putBack} />
  {/if}

  <div class="stage" class:column={lay === 'beside'} class:middle={lay === 'room'} class:carded={carded && column} class:onvideo={lay === 'behind' || lay === 'under'} class:over={lay === 'over'} class:stand={lay === 'stand'} class:instead={lay === 'words'} class:taken={lay === 'deck'} class:high={carded && settings.canvasLook === 'tall'} class:low={settings.canvasLow} class:alone class:quiet inert={holding}>
    <div class="deckcell" bind:this={deckcell} class:lifted={holding && !other} class:tall={canvasOn && settings.fullCanvas === 'cover'} class:back={holding || carried || picking} class:plinth={settings.deck !== 'none'}><Deck bind:el={deck} {track} paused={now.paused} needle={record.needle} record={record.onDeck} size={settings.singles45 && record.single ? '45' : 'lp'} gaps={record.gaps} ready={!carried && (!settings.singles45 || record.known)} brought={holding && !!other} leaving={carried} {tilt} over={settings.fullCanvas === 'cover' ? onCover : undefined} ontake={() => ((looking = picking = false), (holding = true))} /></div>
    {#snippet onCover()}<FullCanvas {track} paused={now.paused} on="cover" look={settings.canvasLook} bind:shows={canvasOn} />{/snippet}
    {#if carded}
      <!-- (the cover under it: from one song's Canvas to the next's it isn't empty) -->
      <div class="card {settings.canvasLook}" class:off={!column || (lay === 'words' && !narrow && (peek || picking)) || (lay === 'deck' && (holding || carried))} aria-hidden="true">
        <Cover src={track?.coverUrl} title={track?.name ?? ''} class="pic" /><FullCanvas {track} paused={now.paused} on="card" look={settings.canvasLook} bind:shows={canvasOn} />
      </div>
    {/if}

    <div class="np" bind:this={np} class:idle={empty} style:--sink={sink}>
      <div class="above">
        <div class="head">
          <h1 title={track?.name} style:--fit={sizeOf(title.name)}>{track ? title.name : 'The platter is empty.'}{#if title.hung}<small>&nbsp;{title.hung}</small>{/if}</h1>
        </div>
        {#if track}
          <p class="by" title={[track.artists.map((a) => a.name).join(', '), track.album.name].filter(Boolean).join(' · ')}>{byLine(track.artists.map((a) => a.name), title.guests)}{#if track.album.name && !sameName(track.album.name, track.name)}<span>&nbsp;· {track.album.name}</span>{/if}</p>

          {#if place}
            <div class="segs" class:many={place.count > 40} role="group" aria-label={place.discs > 1 ? `Disc ${place.disc.number}` : 'The whole record'}>
              {#each place.segments as seg, i (i)}
                <button
                  type="button"
                  aria-current={i === place.index ? 'true' : undefined}
                  style:--f={seg.share}
                  style:--p="{Math.round(played(seg, i) * 200) / 2}%"
                  onclick={() => play(seg.track.uri)}
                  aria-label="Play {seg.track.name}"
                  title={seg.track.name}
                ></button>
              {/each}
            </div>
          {/if}

          {@render timeline(track)}
        {:else}
          <p class="by">Pick a record and it will spin here.</p>
        {/if}
      </div>
      {#if track}
        <div class="desk nib-lens">
          <div class="pill">
            <button class="cb sm" class:sel={now.shuffle} class:cant={now.cant?.shuffle} type="button" onclick={() => pressShuffle(spotify, player.refresh)} aria-label="Shuffle" aria-pressed={now.shuffle} title={WAY_SAID[wayNow(now)]}><Icon name={now.smart ? 'smart' : 'shuffle'} size={18} /></button>
            <button class="cb" type="button" onclick={act(() => lockedStep('previous') || spotify.previous())} aria-label="Previous"><Icon name="prev" size={20} /></button>
            <button class="cb big" type="button" onclick={act(() => spotify.togglePlay())} aria-label={now.paused ? 'Play' : 'Pause'}><Icon name={now.paused ? 'play' : 'pause'} size={22} /></button>
            <button class="cb" type="button" onclick={act(() => lockedStep('next') || spotify.next())} aria-label="Next"><Icon name="next" size={20} /></button>
            <button class="cb sm" class:sel={now.repeat !== 'off'} class:cant={!repeatNext(now)} data-one={now.repeat === 'track'} type="button" onclick={() => pressRepeat(spotify, player.refresh)} aria-label={REPEAT_SAID[now.repeat]} title={REPEAT_SAID[now.repeat]}><Icon name="repeat" size={18} /></button>
          </div>
        </div>
      {/if}

      <div class="below">
        <div class="foot">
          {#if empty}<button class="choose" type="button" onclick={() => (picking = true)}><Icon name="crate" size={18} />Choose a record</button>{/if}
          <span class="ways nib-lens">
            {#if !empty}<span class="sides" role="group" aria-label="Beside the record">
              {#each SIDES as [id, name, icon] (id)}<button class="cb sm" class:sel={side === id && !covered} type="button" aria-label={name} aria-pressed={side === id && !covered} title={side === id && !covered ? `Hide ${name.toLowerCase()}` : name} onclick={() => turnTo(id)}><Icon name={icon} size={18} /></button>{/each}
            </span>{/if}
            {#if track}
              <span class="vol" style:--part={volume / 100} onwheel={(e) => (loudness((volume - Math.sign(e.deltaY) * 4) / 100), player.refresh())}>
                <button class="cb sm" type="button" onclick={act(() => spotify.toggleMute())} aria-label={now.muted ? 'Unmute' : 'Mute'} aria-pressed={now.muted}><Icon name={now.muted || now.volume === 0 ? 'mute' : 'vol'} size={18} /></button>
                <input type="range" aria-label="Volume" min="0" max="100" step="1" value={volume} oninput={(e) => {
                    loudness(valueOf(e) / 100);
                    player.refresh();
                  }} />
              </span>
            {/if}
            <span class="ends" class:four={hasFilm}>
            {#if hasFilm}<button class="cb sm" type="button" class:coming={asked} aria-busy={!!asked} onclick={toFilm} aria-label="Music video" title={asked ? 'The video is on its way' : 'Watch the music video'}><Icon name="film" size={18} /></button>{/if}
            <button class="cb sm" class:sel={looking} bind:this={lookButton} type="button" onclick={() => (looking = !looking)} aria-label="Look" aria-expanded={looking} title="The record and the player"><Icon name="tune" size={18} /></button>
            <button class="cb sm" type="button" bind:this={x} onclick={onclose} onpointerenter={() => onleaving?.(true)} onpointerleave={() => onleaving?.(false)} aria-label="Close full screen" title="Close (Esc)"><Icon name="x" size={18} /></button>
            </span>
          </span>
          {#if track && next}
            <!-- (the queue beside the record has it already, as it does for a song without words: it fades away, its place kept) -->
            <button class="next" class:away={!covered && (side === 'queue' || !!tracklist)} type="button" onclick={() => jump(next.uid)} title="Play it now">
              <!-- (from the record that's on: its cover and its artist are there already, unless this song is another's, as on a collection) -->
              {#if !sameRecord}<Cover src={next.track.coverUrl} title={next.track.name} class="pic" />{/if}
              <span class="nt"><small>Up next</small><b>{next.track.name}</b>{#if !sameRecord || next.track.artists[0]?.name !== track.artists[0]?.name}<span>{next.track.artists.map((a) => a.name).join(', ')}</span>{/if}</span>
            </button>
          {/if}
        </div>
      </div>
    </div>

    {#if side && !empty}<div class="side" class:under={picking || covered} inert={picking || looking || covered}>
      <section class="words" aria-label={side === 'words' ? 'Lyrics' : 'Queue'}>
        {#if side === 'words'}
          <Words {spotify} {track} positionMs={now.positionMs} paused={now.paused} onseek={seekTo} instead={rows.length > 1 ? line : undefined} />
        {:else if rows.length}{@render line()}{:else}<p class="none">Nothing on.</p>{/if}
      </section>
    </div>{/if}
    {#snippet line()}
      <ol class="tracks" class:more={rows.length > 9} bind:this={tracklist} aria-label={inOrder ? 'On this record' : 'Now and next'}>
        {#each rows as { key, track: t, no, disc, now: on, past, go } (key)}
          <li class:past>
            {#if disc}<span class="disc">Disc {disc}</span>{/if}
            <button type="button" aria-current={on ? 'true' : undefined} onclick={go} title={on && no === undefined ? undefined : `Play ${t.name}`}>
              {#if no !== undefined}<span class="no">{no}</span>{:else}<Cover src={t.coverUrl} title={t.name} class="pic" />{/if}
              <span class="name">{t.name}{#if no === undefined}<small>{t.artists.map((a) => a.name).join(', ')}</small>{/if}</span><span class="len">{t.durationMs ? clock(t.durationMs) : ''}</span>
            </button>
          </li>
        {/each}
      </ol>
    {/snippet}
  </div>
</div>

<style>
  /* the whole window: the room's paint, held a little darker, the cover's colours glowing behind the deck */
  .full {
    outline: none;
    position: fixed;
    inset: 0;
    z-index: 9000;
    /* (not `hidden`: that can still be scrolled, and was, to what lies past the edge as it was tabbed to or pressed;
       everything then stood askew until it was closed) */
    overflow: clip;
    color: var(--nib-ink);
    font: 16px/1.5 'Manrope', system-ui, sans-serif;
    -webkit-font-smoothing: antialiased;
    container-type: inline-size;
    animation: rise 0.5s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  /* (each on a layer of its own: with the controls on it, the whole of it was painted again as they came and went) */
  /* (a music video, in Spotify's own view: this gives way to it, and is there again after) */
  .full {
    transition:
      opacity 0.4s ease,
      visibility 0s;
  }
  .full.aside {
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    transition:
      opacity 0.4s ease,
      visibility 0s 0.4s;
  }
  /* (and once it's faded it sleeps: out of sight, it was laid out with the window all the same, and its times went on) */
  .full.aside > .stage {
    content-visibility: hidden;
    transition: content-visibility 0.4s allow-discrete;
  }
  .full::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -2;
    background: var(--nib-paint, var(--nib-room));
    will-change: transform;
  }
  /* (over the moving cover: a little of the room's own colour under the words, and the corners a shade darker) */
  .full::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: -1;
    pointer-events: none;
    background:
      linear-gradient(90deg, transparent 22%, color-mix(in srgb, var(--nib-room) 26%, transparent) 46%),
      radial-gradient(120% 100% at 40% 45%, transparent 45%, color-mix(in srgb, var(--nib-shade) 26%, transparent));
    will-change: transform;
  }
  :global(:root:not([data-ground='light'])) .full {
    --nib-muted: color-mix(in srgb, var(--nib-ink) 80%, transparent);
  }
  :global(:root:not([data-ground='light'])) .full .glow {
    width: 56%;
  }
  .full :global(*) {
    box-sizing: border-box;
  }
  .full button {
    font: inherit;
    color: inherit;
    cursor: pointer;
  }
  .full :is(button, input):focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 3px;
  }
  /* (opacity alone: scaled, the whole window was drawn a second time once it had settled) */
  @keyframes rise {
    from {
      opacity: 0;
    }
  }
  /* (moved into Spotify's whole screen and out of it: it doesn't rise again for that) */
  :global(.nib-risen) > .full {
    animation: none;
  }
  /* (as that comes and goes: over any view of Spotify's in the window) */
  :global(.nib-cover) > .full {
    z-index: 2147483647;
  }
  /* closing from there: the room's bare colour, until your page is back behind it */
  :global(.nib-closing) > .full {
    pointer-events: none;
  }
  :global(.nib-closing) > .full > .stage {
    opacity: 0;
    transition: opacity 0.2s ease;
  }
  /* closing: the room sinks back into Spotify, the record drifting down (the words only fade: text doesn't fly) a little ahead of it */
  :global(.nib-leaving) > .full {
    animation: sink 0.32s cubic-bezier(0.35, 0, 0.6, 1) forwards;
    pointer-events: none;
  }
  :global(.nib-leaving) > .full .deckcell {
    animation: drift 0.32s cubic-bezier(0.35, 0, 0.6, 1) forwards;
  }
  @keyframes sink {
    to {
      opacity: 0;
    }
  }
  @keyframes drift {
    to {
      transform: translateY(14px);
    }
  }
  .glow {
    position: absolute;
    left: -10%;
    top: -10%;
    width: 70%;
    height: 120%;
    background-size: cover;
    background-position: center;
    /* (the picture is blurred already, once, small: a live blur this wide was the dearest thing in the window) */
    -webkit-mask-image: radial-gradient(closest-side, var(--nib-ink) 35%, transparent);
    mask-image: radial-gradient(closest-side, var(--nib-ink) 35%, transparent);
    opacity: 0.34;
    pointer-events: none;
    transition: opacity 0.9s;
  }
  /* (behind a Canvas, no brighter than its edges) */
  .nib-dance {
    transition: opacity 0.9s;
  }
  .nib-dance.column {
    opacity: 0.45;
  }
  .glow.column {
    opacity: 0.12;
  }
  .lookpanel {
    position: absolute;
    /* (to the right, clear of the record: you see it change; and under Spotify's own window buttons) */
    top: 72px;
    right: 24px;
    z-index: 5;
    box-sizing: border-box;
    width: min(480px, calc(100% - 48px));
    max-height: calc(100% - 96px);
    overflow: auto;
    padding: 14px 16px;
    border-radius: var(--sk-panel-r, 14px);
    border: 1px solid var(--nib-line);
    /* (solid, so its names read whatever is behind; and with no blur to work out) */
    background: var(--nib-panel);
    color: var(--nib-ink);
    box-shadow: 0 18px 40px rgba(0, 0, 0, 0.3);
    display: grid;
    gap: 12px;
    font-size: 15px;
    --set-said: color-mix(in srgb, var(--nib-ink) 80%, transparent);
  }
  .lookpanel :global(section) {
    display: grid;
    gap: 16px;
  }
  .lookpanel :global(h4) {
    margin: 4px 0 0;
    font: var(--sk-weight, 500) 19px/1.2 var(--nib-display, 'Fraunces'), serif;
  }
  /* three parts side by side on a wide screen; the words go under the song on a narrower one */
  .stage {
    /* one pixel of the design, growing with a large window (a 1500 × 820 one is its own size) */
    --px: clamp(1px, min(100cqi / 1500, 100vh / 820), 1.7px);
    position: relative;
    height: 100%;
    display: grid;
    grid-template-columns: minmax(0, 1.42fr) minmax(0, 1fr) minmax(0, 0.95fr);
    grid-template-areas: 'deck np words';
    gap: clamp(20px, 3vw, 92px);
    align-items: center;
    padding: clamp(28px, 5vh, 64px) clamp(24px, 4vw, 72px);
  }
  @keyframes settle {
    from {
      transform: translateY(18px);
    }
  }
  /* nibify-old's deck (parts/Deck.svelte), the whole rig tilting after the mouse */
  .deckcell.plinth {
    /* (its body reaches out past the record: not up to the words beside it) */
    padding-right: 4%;
  }
  /* (its sleeve is in your hands) */
  .lifted :global(.slv) {
    visibility: hidden;
  }
  .deckcell {
    animation: settle 0.6s cubic-bezier(0.2, 0.8, 0.2, 1);
    grid-area: deck;
    width: 100%;
    max-width: calc(800 * var(--px));
    justify-self: center;
  }

  /* the song */
  .np {
    grid-area: np;
    display: flex;
    flex-direction: column;
    gap: calc(14 * var(--px));
    min-width: 0;
  }
  /* The bar and the buttons stay at one height from song to song (and ⏭ under the mouse): a longer name grows upwards
     from them, and what's under them hangs down. */
  .above,
  .below,
  .head {
    display: flex;
    flex-direction: column;
    gap: inherit;
  }
  @container (min-width: 1180.02px) {
    .np {
      align-self: stretch;
    }
    .above {
      flex: 1.2 0 0;
      justify-content: flex-end;
    }
    .below {
      flex: 1 0 0;
    }
    /* (nothing on: in the middle) */
    .idle {
      align-self: center;
    }
    .idle :is(.above, .below) {
      flex: none;
    }
  }
  /* neither words nor queue: the turntable as large as the window lets it, and beside it a larger name and all the buttons on
     one glass: the volume, the music's own in the middle, the rest. (Two rows of them, drawn out, were mostly empty glass.) */
  @container (min-width: 1180.02px) {
    .stage.alone {
      --np: calc(590 * var(--px));
      grid-template-columns: minmax(0, calc(1010 * var(--px))) var(--np);
      grid-template-areas: 'deck np';
      justify-content: center;
      column-gap: clamp(16px, 2.2vw, 56px);
    }
    .alone .deckcell {
      max-width: min(100%, calc(80vh * 1.42));
    }
    .alone:not(.column, .middle) .np:not(.idle) {
      display: grid;
      isolation: isolate;
      grid-template: minmax(0, 1.6fr) calc(68 * var(--px)) minmax(0, 1fr) / minmax(0, 1fr) auto minmax(0, 1fr);
      gap: calc(20 * var(--px)) calc(8 * var(--px));
    }
    .alone:not(.column, .middle) .head {
      --title: clamp(40px, 4.6cqi, calc(76 * var(--px)));
    }
    .alone:not(.column, .middle) .by {
      font-size: calc(23 * var(--px));
    }
    .alone:not(.column, .middle) .np:not(.idle) {
      .above,
      .next {
        grid-column: 1 / -1;
      }
      .above {
        gap: calc(16 * var(--px));
      }
      /* (one glass under all three) */
      &::before {
        content: '';
        grid-area: 2 / 1 / 3 / -1;
        z-index: -1;
        border-radius: var(--sk-slab-r, 999px);
        background: var(--sk-slab, linear-gradient(180deg, color-mix(in srgb, var(--nib-ink) 9%, transparent), color-mix(in srgb, var(--nib-ink) 4%, transparent)));
        border: 1px solid var(--sk-slab-line, color-mix(in srgb, var(--nib-ink) 8%, transparent));
        box-shadow: var(--sk-slab-edge, 0 calc(14 * var(--px)) calc(30 * var(--px)) calc(-14 * var(--px)) rgba(0, 0, 0, 0.7));
      }
      .desk {
        grid-area: 2 / 2;
        align-self: center;
        padding: 0;
        border: 0;
        /* (nor Liquid Glass's own: one glass, not one in another) */
        background: none !important;
        box-shadow: none !important;
        backdrop-filter: none;
      }
      .pill {
        gap: calc(2 * var(--px));
      }
      .cb.big {
        width: calc(54 * var(--px));
        height: calc(54 * var(--px));
        margin-inline: calc(4 * var(--px));
        --i: 22;
      }
      .below,
      .foot,
      .ways {
        display: contents;
      }
      .vol {
        grid-area: 2 / 1;
        align-self: center;
        margin: 0 calc(10 * var(--px)) 0 calc(12 * var(--px));
      }
      .sides,
      .ends {
        grid-area: 2 / 3;
        justify-self: end;
        align-self: center;
      }
      .ends {
        margin-right: calc(12 * var(--px));
      }
      .sides {
        --ends: 2;
        margin-right: calc((15 + 34 * var(--ends)) * var(--px));
      }
      .sides:has(~ .four) {
        --ends: 3;
      }
      :is(.sides, .ends) .cb {
        width: calc(34 * var(--px));
      }
      .next {
        grid-row: 3;
        align-self: start;
      }
    }
    :global(:root[data-nib-look='glass']) .alone:not(.column, .middle) .np:not(.idle)::before {
      background: color-mix(in srgb, var(--nib-room) var(--nib-pane-veil, 38%), transparent);
      backdrop-filter: blur(5px) var(--nib-pane-tone, saturate(1.4));
      box-shadow:
        var(--nib-rim),
        0 8px 22px -8px rgba(0, 0, 0, 0.5);
    }
  }
  /* (a Canvas on the left: turntable, name and buttons one under the other beside it) */
  @container (min-width: 1180.02px) {
    .stage.column {
      grid-template-columns: minmax(0, 1.2fr) minmax(0, 1.15fr) minmax(0, 0.95fr);
      grid-template-rows: minmax(0, 1fr) auto;
      grid-template-areas: 'film deck words' 'film np words';
      row-gap: calc(26 * var(--px));
      padding-bottom: clamp(36px, 8vh, 120px);
    }
    .column .deckcell {
      align-self: end;
      justify-self: start;
      /* (as large as a name of two lines and all under it leave room for) */
      --under: 436;
      max-width: min(100%, calc((87vh - var(--under) * var(--px)) * 1.42));
    }
    .stage.column.alone {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr);
      grid-template-areas: 'film deck' 'film np';
    }
    .column .head {
      --title: calc(44 * var(--px));
    }
    .column .above,
    .column .below {
      flex: none;
    }
  }
  /* (a Canvas in the middle: the turntable on its left, the words on its right, and the name and the buttons on it. The mouse still, the buttons leave, and the name and the bars go down to its foot, so the video is what's
     seen; as the mouse moves there it all comes up to where it is without a Canvas; the records at the right edge, as it moves
     anywhere) */
  @container (min-width: 1180.02px) {
    .stage.middle {
      grid-template-columns: minmax(0, 1fr) min(calc(56.25vh * 0.86), 31%) minmax(0, 1fr);
      grid-template-areas: 'deck np words';
    }
    /* (no words: the video and what's on it go right, and the turntable has the rest) */
    .stage.middle.alone {
      --np: min(calc(56.25vh * 0.86), 29cqi);
      grid-template-columns: minmax(0, 1fr) var(--np);
      grid-template-areas: 'deck np';
      column-gap: clamp(20px, 3vw, 92px);
      /* (FullCanvas .aside: its middle) */
      padding-right: calc(27cqi - var(--np) / 2);
    }
    /* (or, if Settings says so, at its foot) */
    .middle.low .np {
      align-self: end;
    }
    .middle.low :is(.above, .below) {
      flex: none;
    }
    .middle .above {
      transition: translate 0.7s cubic-bezier(0.22, 0.8, 0.2, 1);
    }
    .middle .desk,
    .middle .below {
      transition:
        opacity 0.4s ease,
        translate 0.7s cubic-bezier(0.22, 0.8, 0.2, 1);
    }
    .middle .head {
      --title: calc(44 * var(--px));
    }
    .middle.quiet .above {
      translate: 0 calc(var(--sink) * 1px);
    }
    .middle.quiet .desk,
    .middle.quiet .below {
      opacity: 0;
      translate: 0 calc(26 * var(--px));
    }
  }
  /* (a lower window: Up next gives its room to the turntable) */
  @media (max-height: 940px) {
    @container (min-width: 1180.02px) {
      .column .deckcell {
        --under: 374;
      }
      .column .below .next {
        display: none;
      }
    }
  }
  /* (the whole Canvas, 9 by 16, on a card: as large as its place, and never less of it than Spotify's own panel shows) */
  .card {
    grid-area: deck;
    place-self: center;
    position: relative;
    width: min(100%, calc(62vh * 9 / 16));
    aspect-ratio: 9 / 16;
    border-radius: var(--sk-panel-r, calc(16 * var(--px)));
    overflow: hidden;
    box-shadow:
      0 0 0 1px color-mix(in srgb, var(--nib-ink) 12%, transparent),
      0 calc(28 * var(--px)) calc(60 * var(--px)) calc(-24 * var(--px)) rgba(0, 0, 0, 0.75);
    transition:
      opacity 0.6s ease,
      visibility 0s;
  }
  .card.off {
    opacity: 0;
    visibility: hidden;
    transition:
      opacity 0.35s ease,
      visibility 0s 0.35s;
  }
  .card.print {
    box-sizing: border-box;
    /* fixed colour: the paper of a print, on every background */
    border: calc(12 * var(--px)) solid #f3f0e9;
    border-radius: 3px;
  }
  /* (these have no edge of their own: the cover isn't under them, nor a shadow) */
  .card:is(.soft, .tall) {
    overflow: visible;
    box-shadow: none;
  }
  .card:is(.soft, .tall) > :global(.pic) {
    opacity: 0;
  }
  .stage:not(.carded) .card {
    position: absolute;
  }
  .card > :global(.pic) {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .deckcell {
    transition: opacity 0.4s ease;
  }
  .carded .deckcell:not(.back) {
    opacity: 0;
    pointer-events: none;
  }
  @container (min-width: 1180.02px) {
    .card {
      width: min(100%, calc(86vh * 9 / 16));
    }
    /* (its soft edges take some of it: larger, for as much of the picture) */
    .card.soft {
      width: min(108%, calc(94vh * 9 / 16));
      justify-self: center;
      margin: -8vh -4%;
    }
    .card.tall {
      width: 100%;
      height: 100vh;
      margin-block: -20vh;
      aspect-ratio: auto;
    }
    .stand .card {
      grid-area: film;
    }
    .instead .card {
      grid-area: words;
    }
    .stage:is(.over, .stand, .instead) .deckcell {
      opacity: 1;
      pointer-events: auto;
    }
    /* (the sleeve's own cover, square, gives way to the tall one that's over it by then) */
    .deckcell :global(.slv .jacket) {
      transition: opacity 0.2s ease;
    }
    .deckcell.tall :global(.slv .jacket) {
      opacity: 0;
      transition: opacity 0.4s ease 0.9s;
    }
    /* (the turntable down in front of its foot, and out to the right of it: more than the upper half of the video is clear) */
    .stage.over {
      --deck: min(calc(37vh * 1.42), 100%);
      grid-template-columns: min(calc(68vh), 40%) minmax(0, 1fr) minmax(0, 0.95fr);
    }
    .stage.over.alone {
      grid-template-columns: min(calc(70vh), 52%) var(--np);
      column-gap: clamp(40px, 4cqi, 110px);
    }
    .over .card {
      justify-self: start;
    }
    .over .deckcell {
      z-index: 1;
      align-self: end;
      justify-self: end;
      width: var(--deck);
      max-width: none;
      margin-bottom: 1vh;
    }
    .over .card.tall {
      width: min(56.25vh, 84%);
    }
    .stage.taken {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr) minmax(0, 0.95fr);
    }
    .stage.taken.alone {
      --np: calc(590 * var(--px));
      grid-template-columns: calc(86vh * 9 / 16) var(--np);
      column-gap: clamp(40px, 6cqi, 150px);
    }
    /* (the name and the buttons at the top, and the turntable down under them) */
    .stage.stand {
      grid-template-columns: min(calc(86vh * 9 / 16), 30%) minmax(0, 1.2fr) minmax(0, 0.95fr);
      grid-template-rows: auto auto;
      align-content: center;
      grid-template-areas: 'film np words' 'film deck words';
      row-gap: calc(34 * var(--px));
    }
    .stage.stand.alone {
      grid-template-columns: min(calc(86vh * 9 / 16), 34%) minmax(0, calc(900 * var(--px)));
      grid-template-areas: 'film np' 'film deck';
    }
    .stand .deckcell {
      align-self: start;
      justify-self: center;
      --under: 420;
      max-width: min(100%, calc((88vh - var(--under) * var(--px)) * 1.42));
    }
    /* (its rows as high as they are: the turntable comes right under the buttons, and larger, those being on one line) */
    .stand.alone .np:not(.idle) {
      grid-template-rows: auto calc(68 * var(--px));
    }
    .stand.alone .deckcell {
      --under: 350;
    }
    .stand .head {
      --title: calc(44 * var(--px));
    }
    .stand .np {
      align-self: end;
    }
    .stand :is(.above, .below) {
      flex: none;
    }
    .stand .below .next {
      display: none;
    }
  }
  @container (min-width: 1180.02px) {
    .stage.high.taken {
      grid-template-columns: min(56.25vh, 38%) minmax(0, 1.05fr) minmax(0, 0.95fr);
    }
    .stage.high.taken.alone {
      grid-template-columns: min(56.25vh, 44%) var(--np);
    }
    .stage.high.stand {
      grid-template-columns: min(56.25vh, 34%) minmax(0, 1.2fr) minmax(0, 0.95fr);
    }
    .stage.high.stand.alone {
      grid-template-columns: min(56.25vh, 38%) minmax(0, calc(900 * var(--px)));
    }
    .stage.high.instead {
      grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr) min(56.25vh, 34%);
    }
  }
  /* (words on a moving picture: a breath of the room round each) */
  .onvideo .side,
  .onvideo .np {
    text-shadow: 0 0 calc(18 * var(--px)) color-mix(in srgb, var(--nib-room) 70%, transparent);
  }
  .head {
    --title: clamp(32px, 3.6cqi, calc(58 * var(--px)));
    justify-content: flex-end;
  }
  /* (narrower, with the words under it: room for a name of two lines) */
  @media (min-height: 721px) {
    @container (max-width: 1180px) {
      .head {
        min-height: calc(2.18 * var(--title));
      }
    }
  }
  /* (between the two times, on a line that's there anyway) */
  .lk {
    display: inline-flex;
    align-items: center;
    gap: calc(6 * var(--px));
    color: color-mix(in srgb, var(--nib-brass) 58%, var(--nib-ink));
  }
  h1 {
    font: var(--sk-weight, 500) calc(var(--title) * var(--fit, 1))/1.06 var(--nib-display, 'Fraunces'), serif;
    letter-spacing: -0.02em;
    overflow-wrap: anywhere;
    text-wrap: balance;
    /* (a long name is set smaller, lib/title.ts, and takes three lines at most) */
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    overflow: hidden;
    /* (room for a capital Å's ring above the first line, and a g's tail under the last: the box trims both) */
    padding: 0.14em 0 0.13em;
    margin: -0.14em 0 -0.03em;
    /* (a layer of its own: in a light room Chromium filled whole tiles round it with its ink) */
    will-change: transform;
  }
  h1 small {
    margin-left: 0.25em;
    font: var(--sk-slant, italic) 400 max(0.36em, calc(19 * var(--px)))/1 var(--sk-aside, var(--nib-display, 'Fraunces')), serif;
    letter-spacing: 0;
    color: var(--nib-muted);
  }
  .by {
    font: var(--sk-slant, italic) 400 calc(20 * var(--px))/1.3 var(--sk-aside, var(--nib-display, 'Fraunces')), serif;
    color: var(--nib-muted);
    margin: calc(-4 * var(--px)) 0 calc(4 * var(--px));
    /* (a long name or many of them: two lines, and never out over the songs beside it) */
    overflow-wrap: anywhere;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
  }
  /* the record (this disc), one segment per song, filled as it plays; each drops the needle on its song */
  .segs {
    display: flex;
    gap: calc(3 * var(--px));
    margin: calc(-9 * var(--px)) 0;
  }
  .segs button {
    position: relative;
    flex: var(--f);
    min-width: calc(6 * var(--px));
    height: calc(24 * var(--px));
    padding: 0;
    border: 0;
    background: none;
  }
  .segs button::before {
    content: '';
    position: absolute;
    inset: calc(9 * var(--px)) 0;
    border-radius: calc(3 * var(--px));
    background: linear-gradient(90deg, var(--nib-brass) var(--p), color-mix(in srgb, var(--nib-ink) 13%, transparent) var(--p));
    transition: inset 120ms;
  }
  .segs.many {
    gap: 1px;
  }
  .segs.many button {
    min-width: 1px;
  }
  .segs button:hover::before,
  .segs button:focus-visible::before {
    inset: calc(7 * var(--px)) 0;
  }
  /* on a small piece of the same glass what isn’t the music itself: which side, the volume, Look and ✕; and what comes next under it */
  .foot {
    display: grid;
    gap: calc(8 * var(--px));
  }
  .idle .foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: calc(12 * var(--px));
    margin-top: calc(14 * var(--px));
  }
  .full .choose {
    display: flex;
    align-items: center;
    gap: calc(10 * var(--px));
    height: calc(52 * var(--px));
    padding: 0 calc(26 * var(--px)) 0 calc(20 * var(--px));
    border: 0;
    border-radius: var(--sk-pill-r, 999px);
    background: var(--sk-play, var(--nib-brass));
    color: var(--sk-play-ink, var(--nib-on-brass));
    box-shadow: var(--sk-play-edge, 0 calc(10 * var(--px)) calc(24 * var(--px)) calc(-12 * var(--px)) rgba(0, 0, 0, 0.6));
    font: 700 calc(16 * var(--px)) / 1 'Manrope', sans-serif;
    transition: filter 0.18s;
  }
  .choose:hover {
    filter: brightness(1.08);
  }
  .ways {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: calc(4 * var(--px)) calc(14 * var(--px));
    border-radius: var(--sk-slab-r, 999px);
    background: var(--sk-slab, linear-gradient(180deg, color-mix(in srgb, var(--nib-ink) 9%, transparent), color-mix(in srgb, var(--nib-ink) 4%, transparent)));
    border: 1px solid var(--sk-slab-line, color-mix(in srgb, var(--nib-ink) 8%, transparent));
    box-shadow: var(--sk-slab-edge, none);
  }
  /* the seek bar, and the volume over it */
  .bar,
  .vol input {
    display: block;
  }
  .bar input,
  .vol input {
    display: block;
    width: 100%;
    height: calc(18 * var(--px));
    margin: 0;
    appearance: none;
    background: transparent;
    cursor: pointer;
  }
  .bar input::-webkit-slider-runnable-track,
  .vol input::-webkit-slider-runnable-track {
    height: calc(4 * var(--px));
    border-radius: calc(4 * var(--px));
    background:
      var(--sk-fill, linear-gradient(var(--nib-cream), var(--nib-cream))) 0 0 / var(--done) 100% no-repeat,
      var(--sk-groove, color-mix(in srgb, var(--nib-ink) 14%, transparent));
  }
  /* (a theme may cut the song's line to a shape of its own: Tide's wave) */
  .bar input::-webkit-slider-runnable-track {
    height: var(--sk-cut-h, calc(4 * var(--px)));
    -webkit-mask: var(--sk-cut, none);
    mask: var(--sk-cut, none);
  }
  .bar input::-webkit-slider-thumb,
  .vol input::-webkit-slider-thumb {
    appearance: none;
    width: calc(14 * var(--px));
    height: calc(14 * var(--px));
    margin-top: calc(-5 * var(--px));
    border-radius: 50%;
    background: var(--nib-cream);
    opacity: 0;
    transition: opacity 120ms;
  }
  .bar:hover input::-webkit-slider-thumb,
  .vol:hover input::-webkit-slider-thumb,
  input:focus-visible::-webkit-slider-thumb {
    opacity: 1;
  }
  /* the volume: the bottom bar's (nibify.css), a groove with a mixer's knob on it, or the theme's own handle */
  .vol input {
    height: calc(24 * var(--px));
  }
  .vol input::-webkit-slider-runnable-track {
    --lit: calc(var(--sk-knob-w, 10) / 2 * var(--px) + (100% - var(--sk-knob-w, 10) * var(--px)) * var(--part));
    height: calc(var(--sk-vol-h, 6) * var(--px));
    background:
      var(--sk-vol-fill, var(--sk-fill, linear-gradient(var(--nib-brass), var(--nib-brass)))) 0 0 / var(--lit) 100% no-repeat,
      var(--sk-vol-groove, color-mix(in srgb, var(--nib-ink) 13%, transparent));
    box-shadow: var(--sk-vol-dent, inset 0 1px 1px color-mix(in srgb, var(--nib-shadow) 45%, transparent));
  }
  .vol input::-webkit-slider-thumb {
    width: calc(var(--sk-knob-w, 10) * var(--px));
    height: calc(var(--sk-knob-h, 20) * var(--px));
    margin-top: calc((var(--sk-vol-h, 6) - var(--sk-knob-h, 20)) / 2 * var(--px));
    border-radius: var(--sk-knob-r, calc(4 * var(--px)));
    background: var(
      --sk-knob,
      linear-gradient(var(--sk-play-ink, var(--nib-brass)), var(--sk-play-ink, var(--nib-brass))) center / 60% calc(2 * var(--px)) no-repeat,
      var(--sk-play, var(--nib-knob))
    );
    box-shadow: var(--sk-knob-edge, 0 0 0 1px var(--sk-knob-rim, color-mix(in srgb, var(--nib-ink) 42%, transparent)), 0 3px 8px -2px rgba(0, 0, 0, 0.7));
    clip-path: var(--sk-knob-cut, none);
    opacity: var(--sk-knob-rest, 1);
    transition:
      scale 160ms ease-out,
      opacity 120ms;
  }
  .vol:hover input::-webkit-slider-thumb {
    scale: 1.15;
    opacity: 1;
  }
  .vol input:focus-visible::-webkit-slider-thumb {
    opacity: 1;
  }
  .bar,
  .times {
    transition: opacity 0.35s;
  }
  .mute {
    opacity: 0;
    pointer-events: none;
  }
  .times {
    display: flex;
    justify-content: space-between;
    font-size: calc(13 * var(--px));
    color: var(--nib-muted);
    font-variant-numeric: tabular-nums;
    margin-top: calc(-10 * var(--px));
  }
  /* the controls, on a piece of glass */
  .desk {
    /* (its ends in line with those of the row under it) */
    padding: calc(6 * var(--px)) calc(14 * var(--px));
    border-radius: var(--sk-slab-r, 999px);
    background: var(--sk-slab, linear-gradient(180deg, color-mix(in srgb, var(--nib-ink) 9%, transparent), color-mix(in srgb, var(--nib-ink) 4%, transparent)));
    border: 1px solid var(--sk-slab-line, color-mix(in srgb, var(--nib-ink) 8%, transparent));
    box-shadow: var(--sk-slab-edge, 0 calc(14 * var(--px)) calc(30 * var(--px)) calc(-14 * var(--px)) rgba(0, 0, 0, 0.7));
  }
  /* (the same room between one and the next, whichever is the larger: play is in the middle of the glass) */
  .pill {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .cb {
    width: calc(42 * var(--px));
    height: calc(42 * var(--px));
    border-radius: var(--sk-btn-r, 50%);
    border: 0;
    padding: 0;
    background: none;
    color: var(--nib-ink);
    display: grid;
    place-items: center;
    position: relative;
  }
  .cb:hover {
    background: var(--nib-glass);
  }
  .cb.big {
    /* the play knob: dark in a dark room, cream in a light one (nibify.css --nib-knob) */
    width: calc(44 * var(--px));
    height: calc(44 * var(--px));
    border-radius: var(--sk-play-r, 50%);
    background: var(--sk-play, var(--nib-knob));
    color: var(--sk-play-ink, var(--nib-on-knob));
    box-shadow: var(
      --sk-play-edge,
      0 0 0 1px var(--nib-knob-rim),
      0 calc(6 * var(--px)) calc(16 * var(--px)) calc(-6 * var(--px)) rgba(0, 0, 0, 0.7),
      0 0 calc(20 * var(--px)) calc(-6 * var(--px)) color-mix(in srgb, var(--nib-amb) 45%, transparent)
    );
  }
  .cb.sm {
    width: calc(36 * var(--px));
    height: calc(36 * var(--px));
    color: var(--nib-muted);
  }
  /* (brighter under the mouse; the accent is only for what's on) */
  .cb.sm:hover {
    color: var(--nib-ink);
  }
  /* (the music video, asked for: Spotify takes a second or two to put it on) */
  .cb.coming {
    color: var(--nib-brass);
    animation: coming 0.7s ease-in-out infinite alternate;
  }
  @keyframes coming {
    from {
      opacity: 1;
    }
    to {
      opacity: 0.35;
    }
  }
  .cb.sel,
  .cb.sel:hover {
    color: var(--nib-brass);
  }
  /* (pale glass in a light room: a deeper accent) */
  :global(:root[data-ground='light']) .cb.sel,
  :global(:root[data-ground='light']) .cb.sel:hover {
    color: color-mix(in srgb, var(--nib-brass) 68%, var(--nib-ink));
  }
  /* (Spotify doesn't allow it for what's playing, lib/modes.ts) */
  .cb.cant {
    opacity: 0.38;
  }
  .cb.sel::after {
    content: '';
    position: absolute;
    bottom: 1px;
    left: 50%;
    width: 4px;
    height: 4px;
    margin-left: -2px;
    border-radius: 50%;
    background: currentColor;
  }
  .cb[data-one='true']::before {
    content: '1';
    position: absolute;
    top: 5px;
    right: 6px;
    font: 700 9px 'Manrope', sans-serif;
  }
  .np :global(svg) {
    width: calc(var(--i, 18) * var(--px));
    height: calc(var(--i, 18) * var(--px));
  }
  .cb:not(.sm) {
    --i: 20;
  }
  .cb.big {
    --i: 18;
  }
  /* what plays after this one; pressed, it plays now */
  .next {
    display: flex;
    align-items: center;
    gap: calc(12 * var(--px));
    min-width: 0;
    margin-left: calc(-8 * var(--px));
    padding: calc(8 * var(--px));
    padding-right: calc(18 * var(--px));
    max-width: 100%;
    justify-self: start;
    border: 0;
    border-radius: var(--sk-row-r, calc(12 * var(--px)));
    background: none;
    text-align: left;
    transition:
      opacity 0.35s ease,
      visibility 0s;
  }
  .next.away {
    opacity: 0;
    visibility: hidden;
    transition:
      opacity 0.35s ease,
      visibility 0s 0.35s;
  }
  .next:hover {
    background: var(--nib-glass);
  }
  .next :global(.pic) {
    flex: none;
    width: calc(46 * var(--px));
    height: calc(46 * var(--px));
    border-radius: calc(6 * var(--px));
    object-fit: cover;
    font-size: calc(20 * var(--px));
  }
  .nt {
    display: grid;
    min-width: 0;
    font-size: calc(13 * var(--px));
    line-height: 1.35;
    color: var(--nib-muted);
  }
  .nt > * {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
  }
  .nt b {
    color: var(--nib-ink);
    font-size: calc(14.5 * var(--px));
    font-weight: 600;
  }
  .nt small {
    font-size: calc(11.5 * var(--px));
  }
  /* (the pointer, at rest) */
  .rest {
    cursor: none;
  }
  .ends {
    display: flex;
    flex: none;
  }
  .ways .cb {
    flex: none;
  }
  .full .ways button:focus-visible {
    outline-offset: -3px;
  }
  .vol {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: calc(4 * var(--px));
    margin-right: calc(12 * var(--px));
  }

  /* the words: a column that fades out at its ends, the sung line large and bright, the ones gone by dimmer */
  /* (what moves with the time, on layers of their own: the whole room behind them was painted again with it) */
  .segs,
  .bar,
  .times {
    will-change: transform;
  }
  .side {
    grid-area: words;
    align-self: stretch;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: calc(12 * var(--px));
  }
  /* (records are being chosen over it: it isn't seen cut in half beside them) */
  .side :is(.tracks, .none) {
    animation: up 0.35s cubic-bezier(0.16, 1, 0.3, 1);
  }
  @keyframes up {
    from {
      opacity: 0;
      translate: 0 10px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .side :is(.tracks, .none) {
      animation: none;
    }
  }
  .side {
    transition:
      opacity 0.2s,
      visibility 0.2s;
  }
  .side.under {
    opacity: 0;
    visibility: hidden;
  }
  /* which it is, the words or the queue: two icons with Look and ✕, the one that's on marked as shuffle is */
  .sides {
    display: flex;
    margin-right: calc(3 * var(--px));
    padding-right: calc(3 * var(--px));
    /* (a hairline, shorter than the glass is high) */
    background: linear-gradient(color-mix(in srgb, var(--nib-ink) 16%, transparent) 0 0) 100% 50% / 1px 50% no-repeat;
  }
  .none {
    margin: 0;
    color: var(--nib-muted);
    font: var(--sk-slant, italic) 400 calc(20 * var(--px)) / 1.3 var(--sk-aside, var(--nib-display, 'Fraunces')), serif;
  }
  .words {
    flex: 1;
    position: relative;
    min-height: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }
  /* no words: the record's own songs, as on the back of its sleeve */
  .tracks {
    position: relative;
    list-style: none;
    margin: calc(22 * var(--px)) 0 0;
    padding: calc(10 * var(--px)) 0 0;
    border-top: 1px solid var(--nib-line);
    min-height: 0;
    max-height: calc(450 * var(--px));
    overflow-y: auto;
    scrollbar-width: none;
  }
  /* (more than there's room for: they fade out at the foot, and the last can be scrolled clear of it) */
  .tracks.more {
    padding-bottom: calc(48 * var(--px));
    mask-image: linear-gradient(currentColor calc(100% - 56 * var(--px)), transparent);
  }
  /* (alone there, under no words: no line over it, and as high as words and songs are together on a song without) */
  .words > .tracks:first-child {
    margin: 0;
    padding-top: 0;
    border: 0;
    max-height: min(100%, calc(550 * var(--px)));
  }
  .tracks :global(.pic) {
    display: grid;
    width: calc(38 * var(--px));
    height: calc(38 * var(--px));
    margin: calc(-3 * var(--px)) 0;
    border-radius: calc(5 * var(--px));
    object-fit: cover;
  }
  .tracks .disc {
    display: block;
    padding: calc(12 * var(--px)) calc(14 * var(--px)) calc(4 * var(--px)) calc(13 * var(--px));
    color: var(--nib-muted);
    font: var(--sk-slant, italic) 400 calc(16 * var(--px)) / 1.3 var(--sk-aside, var(--nib-display, 'Fraunces')), serif;
  }
  .tracks small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
    color: var(--nib-muted);
    font-size: calc(12.5 * var(--px));
    font-weight: 500;
  }
  .tracks::-webkit-scrollbar {
    display: none;
  }
  .tracks button {
    display: grid;
    grid-template-columns: calc(38 * var(--px)) minmax(0, 1fr) auto;
    gap: calc(12 * var(--px));
    align-items: center;
    width: 100%;
    min-height: calc(42 * var(--px));
    padding: calc(6 * var(--px)) calc(14 * var(--px)) calc(6 * var(--px)) calc(6 * var(--px));
    border: 0;
    border-radius: var(--sk-row-r, calc(12 * var(--px)));
    background: none;
    color: var(--nib-ink);
    font-size: calc(15 * var(--px));
    text-align: left;
  }
  .tracks button:hover {
    background: var(--nib-glass);
    color: var(--nib-ink);
  }
  .tracks button:hover .no {
    font-size: 0;
  }
  .tracks button:hover .no::before {
    content: '';
    display: inline-block;
    width: calc(11 * var(--px));
    height: calc(13 * var(--px));
    vertical-align: middle;
    background: var(--nib-ink);
    clip-path: polygon(0 0, 100% 50%, 0 100%);
  }
  .tracks button:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: -2px;
  }
  /* the one playing, on the theme's own row as in its library, or the room's own colour as in the sleeve; those before it have
     had their turn */
  .tracks [aria-current],
  .tracks [aria-current]:hover {
    font-weight: 700;
    background: var(--sk-row, color-mix(in srgb, var(--nib-brass) 14%, transparent));
  }
  .tracks .past button {
    color: var(--nib-muted);
  }
  .tracks [aria-current] .no {
    color: color-mix(in srgb, var(--nib-brass) 60%, var(--nib-ink));
  }
  .tracks .name {
    overflow: hidden;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
    white-space: nowrap;
  }
  .tracks :is(.no, .len) {
    color: var(--nib-muted);
    font-size: calc(13.5 * var(--px));
    font-variant-numeric: tabular-nums;
  }
  .tracks .no {
    text-align: center;
  }
  /* (after the rest, so they win) */
  @container (max-width: 1180px) {
    .stage {
      grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
      /* (never less than a few lines of them: lower than that, it scrolls) */
      grid-template-rows: auto minmax(180px, 1fr);
      grid-template-areas: 'deck np' 'deck words';
      align-items: start;
      overflow: auto;
    }
    .stage.alone {
      grid-template-rows: auto;
      grid-template-areas: 'deck np';
      align-content: center;
      align-items: center;
    }
    .deckcell {
      align-self: center;
    }
  }
  /* (a low window, wide enough: the words beside the controls after all, there's no room under them) */
  @media (max-height: 720px) {
    @container (min-width: 960px) and (max-width: 1180px) {
      .stage {
        grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr) minmax(0, 0.8fr);
        grid-template-rows: none;
        grid-template-areas: 'deck np words';
        align-items: center;
        overflow: visible;
      }
      .stage.alone {
        grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
        grid-template-areas: 'deck np';
      }
    }
  }
  @container (max-width: 760px) {
    .stage {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto auto 320px;
      grid-template-areas: 'deck' 'np' 'words';
      overflow: auto;
    }
    .stage.alone {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto auto;
      grid-template-areas: 'deck' 'np';
    }
    .deckcell {
      max-width: 420px;
      margin: 0 auto;
    }
  }
  /* a short window: a long title gives its room to the songs */
  @media (max-height: 700px) {
    h1 {
      -webkit-line-clamp: 2;
      line-clamp: 2;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .full,
    .full .deckcell,
    .full .np,
    :global(.nib-leaving) > .full,
    :global(.nib-leaving) > .full .deckcell {
      animation: none;
      transition: none;
    }
  }
</style>
