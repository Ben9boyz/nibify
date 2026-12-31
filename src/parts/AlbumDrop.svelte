<!--
  #9: the iTunes drop-down, opened under an album or playlist card in the 2D view (src/twod/drop.ts places it), and the
  back of nibify's own sleeve (src/twod/pull.ts, variant 'sleeve'). In its cover's own colours: the sleeve large on the
  left (its record peeking out, turning while it plays, if Settings → 2D says so), its cover, blurred, behind it, and its songs on the right:
  an album's in columns by disc (lib/byDisc.ts, ported), a playlist's in Spotify's own columns. The playing song shows
  how far it is. An artist's name opens their discography (lib/discography.ts); a song's and an album's their pages.
  Beside Play is Spotify's own Shuffle, on or off as in the player's bar: on, Play plays it in any order. A song's ＋ puts it in the queue; a long playlist has a field to find a song in it, and a
  button to the one playing. Long playlists are put in a few songs at a time, and only what's in sight is drawn.
-->
<script lang="ts">
  import { pressShuffle } from '../lib/modes';
  import { patiently, type Patient } from '../lib/patient';
  import { searchable, wordsOf } from '../lib/finds';
  import { doubles } from '../lib/doubles';
  import { onDestroy, onMount, tick, untrack } from 'svelte';
  import { coverSizes, tinyCover } from '../lib/imageUrl';
  import Cover from './Cover.svelte';
  import { onceDrawn, typedIn } from '../lib/focus';
  import { onFind } from '../lib/findKey';
  import { linksHere } from '../lib/links';
  import { heardKey, onTop } from '../lib/onTop';
  import Menu, { type MenuEntry } from './Menu.svelte';
  import { intoNewPlaylist, intoPlaylist, playlistsFor } from '../lib/intoPlaylist';
  import { byDisc, discHeadings } from '../lib/byDisc';
  import { discographyOf, hrefOf, warmDiscography } from '../lib/discography';
  import { pointedAt, pointedAway } from '../lib/pointed';
  import { compact, full, outOn, addedWhen, clock, lengthOf, short } from '../lib/format';
  import { createPlayer } from '../lib/player.svelte';
  import { plays as toPlay } from '../lib/twice';
  import { playCounts, playsOf, type PlayCounts } from '../lib/plays';
  import { forgetRecord, lastRead, readRecord } from '../lib/records';
  import { queueUp } from '../lib/queueUp';
  import { goOn, leftOff, onPlaces } from '../lib/leftOff';
  import { playRecord, playSong } from '../lib/playRecord';
  import { nextWay, WAY_SAID, wayNow, wayOf } from '../lib/shuffleMemory.svelte';
  import { say, tryTo } from '../lib/say';
  import { every } from '../lib/beat';
  import { keepSort, nextSort, runs, sorted, sortOf, type Column, type Sort } from '../lib/sorted';
  import { spotifyMenu, within } from '../lib/menu';
  import { arranged, moveInPlaylist, outOfPlaylist } from '../lib/outOfPlaylist';
  import { pageOf } from '../lib/uri';
  import { editDetails, showCover } from '../lib/bigCover';
  import type { Album, AlbumSong, SpotifyAdapter } from '../spotify/adapter';
  import type { Flip } from '../twod/pull';
  import BackTo from './BackTo.svelte';
  import Icon from './Icon.svelte';
  import { along } from '../lib/along';
  import Sleeve from './Sleeve.svelte';
  import Faces from './Faces.svelte';
  import Recommended from './Recommended.svelte';
  import MoreBy from './MoreBy.svelte';
  import { canKeep, inLibrary } from '../lib/inLibrary.svelte';
  import { sizeOf } from '../lib/title';
  import { flipColumn, LIST_COLUMNS, settings, type SongColumn } from '../lib/settings.svelte';

  let {
    spotify,
    uri,
    shown = { name: '', coverUrl: null },
    onclose,
    onfill,
    onready,
    variant = 'drop',
    onartist,
    onrecord,
    onback,
    backTo = '',
    start = 0,
    flip,
  }: {
    spotify: SpotifyAdapter;
    uri: string;
    /** the card's own name and picture, until (or where) Spotify says better */
    shown?: { name: string; coverUrl: string | null };
    /** `leaving`: a page was opened from it, so there's nothing to go back to */
    onclose: (leaving?: boolean) => void;
    /** just before its songs are put in, and once they are */
    onfill?: () => void;
    onready?: () => void;
    /** 'sleeve': the back of a record turned over (src/twod/pull.ts), filling its box, no notch */
    variant?: 'drop' | 'sleeve';
    /** an artist's name was pressed: their discography opens over it (parts/RecordStack.svelte), else its page */
    onartist?: (uri: string, name: string) => void;
    /** another of the artist's records was pressed, under its songs: it opens over this one, among those it stood with */
    onrecord?: (uri: string, shown: { name: string; coverUrl: string | null }, among: readonly { uri: string; name: string; coverUrl: string | null }[]) => void;
    /** it was opened from an artist's discography, or from another record: back there */
    onback?: () => void;
    /** what's under it, where Back leads */
    backTo?: string;
    /** its songs scrolled this far from the start: it was open so when you left for a page */
    start?: number;
    /** to the cover before (-1) or after (1) this one */
    flip?: Flip;
  } = $props();

  /** whether there's a cover before and after this one (asked once it's in its place, and as they're pointed at) */
  let ends = $state([true, true]);
  const lookBeside = () => flip && (ends = [flip.can(-1), flip.can(1)]);
  onMount(() => (flip ? onceDrawn(lookBeside) : undefined));
  const reach = (way: -1 | 1) => () => {
    lookBeside();
    flip?.ahead(way);
  };

  const isList = $derived(uri.startsWith('spotify:playlist:'));
  const what = $derived(isList ? 'playlist' : 'album');
  /** past this many songs, the list reads row by row (it will scroll) */
  const LONG = 40;
  /** the songs have come in one after another by then */
  const SETTLED_MS = 700;
  /** the rows whose covers are fetched at once, the rest as they come near */
  const FIRST = 14;

  // svelte-ignore state_referenced_locally (fixed for the drop-down's life)
  const player = createPlayer(spotify, 700);
  onDestroy(() => player.stop());

  let album = $state.raw<Album | null>(null);
  /** its songs weren't there yet as it opened: they come in where their places were drawn */
  let came = $state(false);
  let failed = $state(false);
  let reading: Patient | undefined;
  const again = () => {
    if (!failed) return;
    failed = false;
    reading?.again();
  };
  const opened = performance.now();
  $effect(() => {
    const wanted = uri;
    // (a playlist opened before is there at once, as it was; it's read again once it has opened, below)
    const last = lastRead(spotify, wanted);
    reading = patiently((fresh) => {
      if (last && !fresh) return Promise.resolve(last);
      if (fresh) forgetRecord(spotify, wanted);
      return readRecord(spotify, wanted);
    }, {
      got: (a) => {
        onfill?.();
        failed = false;
        came = !album && performance.now() - opened > 120;
        album = a;
        void tick().then(() => onready?.());
      },
      failed: () => (failed = true),
    });
    return reading.stop;
  });
  // An open playlist follows what happens to it: a song added or taken out here is heard at once, one changed on
  // another device is looked for as Spotify is come back to. Its rows stay where they are; what's new glows a moment.
  const NEW_MS = 2600;
  let added = $state.raw<Set<string>>(new Set());
  $effect(() => {
    if (!isList) return;
    const mine = uri;
    let gone = false;
    let calm: ReturnType<typeof setTimeout> | undefined;
    // (several at once, songs added one after another: an older answer that comes last isn't taken)
    let asked = 0;
    let taken = 0;
    const reread = async (fresh = true) => {
      const n = ++asked;
      if (fresh) forgetRecord(spotify, mine);
      const now = await readRecord(spotify, mine).catch(() => null);
      const was = album;
      if (gone || !now || !was || n < taken) return;
      taken = n;
      if (now === was) return;
      const id = (a: Album) => a.name + a.coverUrl + a.songs.map((s) => s.uri).join();
      if (id(now) === id(was)) return;
      const had = new Set(was.songs.map((s) => s.uri));
      added = new Set(now.songs.filter((s) => !had.has(s.uri)).map((s) => s.uri));
      clearTimeout(calm);
      calm = setTimeout(() => (added = new Set()), NEW_MS);
      stayPicked(was.songs, now.songs);
      album = now;
    };
    const stop = spotify.onPlaylistChange((u) => u === mine && void reread());
    const back = () => void reread();
    window.addEventListener('focus', back);
    const edited = (e: Event) => (e as CustomEvent).detail === mine && void reread();
    window.addEventListener('nibify:edited', edited);
    // (shown as it was when it was last open: what has come since glows. Read a moment ago, it isn't again)
    const behind = lastRead(spotify, mine) ? setTimeout(() => void reread(false), SETTLED_MS) : undefined;
    return () => {
      window.removeEventListener('nibify:edited', edited);
      gone = true;
      clearTimeout(behind);
      clearTimeout(calm);
      stop();
      window.removeEventListener('focus', back);
    };
  });
  // ── find a song in a long playlist: by its name, its artists or its album ──
  const FINDS = 15;
  const empty = $derived(album?.songs.length === 0);
  /** (Ctrl+F in a shorter one, or in a record that fills the view, brings the field) */
  let asked = $state(false);
  const canFind = $derived((isList && (album?.songs.length ?? 0) > FINDS) || asked);
  let find = $state('');
  /** (worked out at the first letter typed, and kept: a playlist can have thousands) */
  const texts = $derived((album?.songs ?? []).map((s) => searchable(`${s.name} ${s.artists.map((a) => a.name).join(' ')} ${s.album.name}`)));
  // ── the songs in there more than once: the line under the name says so, and pressed it shows only them ──
  const twice = $derived(isList && album ? doubles(album.songs) : null);
  let onlyTwice = $state(false);
  /** (a search comes before it) */
  const showsTwice = $derived(onlyTwice && !find.trim());
  const found = $derived.by(() => {
    const words = wordsOf(find);
    if (!words.length || !album) return onlyTwice && twice?.count ? twice.songs : null;
    return album.songs.filter((_, i) => words.every((w) => texts[i]!.includes(w)));
  });
  // Of a playlist only the songs in sight are there, with some to spare above and below, however long it is: the list is
  // as tall as all of them, and as it's scrolled the ones that come near are put in and the ones left behind taken out.
  const ROW = 56;
  /** put in this many at a time: more at once is a frame too long on a slow computer */
  const STEP = 5;
  const SPARE = 12;
  /** the first song in sight, in steps */
  let seen = $state(0);
  /** the opening is over: rows put in later just are there */
  let settled = $state(false);
  // your plays of each song (the 2D view's play log): in all under the name, and a playlist you've played from gets the
  // Plays column
  let plays = $state.raw<PlayCounts>(new Map());
  // how much everyone plays a playlist's songs: asked for once they're there, and only if the column is wanted
  let streamed = $state.raw<ReadonlyMap<string, number>>(new Map());
  let asking = $state(true);
  $effect(() => {
    if (!isList || !album?.songs.length || !(has('streams') || has('bar'))) return;
    const closed = new AbortController();
    spotify
      .playlistStreams(uri, album.songs, closed.signal)
      .then((found) => !closed.signal.aborted && (streamed = found))
      .catch(() => {})
      .finally(() => !closed.signal.aborted && (asking = false));
    return () => closed.abort();
  });
  const has = (column: SongColumn) => !settings[isList ? 'listWithout' : 'albumWithout'].includes(column);
  // ── by a column: its heading is pressed ──
  // svelte-ignore state_referenced_locally (fixed for the drop-down's life)
  let sort = $state.raw<Sort | null>(sortOf(uri));
  const listed = $derived(sorted(found ?? album?.songs ?? [], sort, plays, streamed));
  function sortBy(by: Column | null): void {
    sort = by && nextSort(sort, by);
    keepSort(uri, sort);
    settled = true;
    const list = rows?.parentElement;
    if (list) list.scrollTop = 0;
    seen = 0;
  }
  const TALL = Math.ceil((globalThis.innerHeight || 1000) / ROW);
  const FULL = 2 * SPARE + STEP + TALL;
  /** the spare ones put in so far: none as it opens (the room is busy moving), then a few a frame once it has settled */
  let spared = $state(0);
  /** a song is being dragged: none of the rows is taken out meanwhile (its own gone, the drag would never end) */
  let hold = $state.raw<{ from: number; to: number } | null>(null);
  const span = $derived(hold ? hold.to - hold.from : seen || found ? FULL : Math.min(FULL, TALL + spared));
  $effect(() => {
    if (!settled || TALL + spared >= FULL) return;
    const more = requestAnimationFrame(() => (spared += STEP));
    return () => cancelAnimationFrame(more);
  });
  const from = $derived(hold ? hold.from : Math.max(0, Math.min(seen - SPARE, listed.length - span)));
  /** this many songs since the last look is flung, and it then looks so many ahead */
  const FLUNG = 5;
  const LEAD = SPARE - 4;
  let lookedAt = 0;
  const look = (list: Element) => {
    // (flung: most of the spare ones lie where it's heading, or it would run past them)
    const went = (list.scrollTop - lookedAt) / ROW;
    lookedAt = list.scrollTop;
    const lead = Math.abs(went) < FLUNG ? 0 : Math.sign(went) * LEAD;
    const now = Math.floor((list.scrollTop / ROW + lead) / STEP) * STEP;
    // (held near its edge, the list scrolls under a still hand)
    if (slot !== null) aim(overY);
    if (hold) return void (hold = { from: Math.max(0, Math.min(hold.from, now - SPARE)), to: Math.min(listed.length, Math.max(hold.to, now - SPARE + FULL)) });
    seen = now;
    // (scrolled before it has settled: the spare ones are needed now)
    if (list.scrollTop > 0) spared = FULL;
    clearTimeout(resting);
    resting = setTimeout(() => sharpen(list), REST_MS);
  };
  // A song's cover is 42 pixels, and Spotify's smallest is 64: enough on most screens, but on one with twice the dots the
  // browser takes the 300 one, for every song that flies by. There the small one comes first, and the sharp one once
  // you've stopped at it.
  const REST_MS = 260;
  const FINE = (globalThis.devicePixelRatio || 1) > 1.5;
  let resting: ReturnType<typeof setTimeout> | undefined;
  onDestroy(() => clearTimeout(resting));
  /** (no small copy of it, or it wouldn't load: the whole one) */
  const whole = (e: Event, song: AlbumSong) => {
    const img = e.currentTarget as HTMLImageElement;
    delete img.dataset.fine;
    img.removeAttribute('srcset');
    if (song.coverUrl && img.src !== song.coverUrl) img.src = song.coverUrl;
  };
  function sharpen(list: Element): void {
    if (!FINE) return;
    const view = list.getBoundingClientRect();
    for (const img of list.querySelectorAll<HTMLImageElement>('img[data-fine]')) {
      const { top, bottom } = img.getBoundingClientRect();
      if (bottom < view.top || top > view.bottom) continue;
      const fine = coverSizes(img.src);
      delete img.dataset.fine;
      if (fine) img.srcset = fine;
    }
  }
  $effect(() => {
    if (!settled || !rows?.parentElement) return;
    const list = rows.parentElement;
    resting = setTimeout(() => sharpen(list), REST_MS);
  });
  function begin(list: HTMLElement): void {
    if (!start) return;
    settled = true;
    const there = () => {
      list.scrollTop = start;
      look(list);
    };
    there();
    // (a drop-down is told how tall it may be a moment later: until then there's nothing to scroll)
    requestAnimationFrame(() => requestAnimationFrame(() => Math.abs(list.scrollTop - start) > 1 && there()));
  }
  $effect(() => {
    if (!album) return;
    const timer = setTimeout(() => (settled = true), SETTLED_MS);
    return () => clearTimeout(timer);
  });
  // (hidden behind another page and shown again, or another height: looked at anew)
  $effect(() => {
    const list = rows?.parentElement;
    if (!list || typeof ResizeObserver !== 'function') return;
    const sized = new ResizeObserver(() => list.clientHeight && look(list));
    sized.observe(list);
    return () => sized.disconnect();
  });

  function findKey(e: KeyboardEvent): void {
    // (Spotify's own keys stay out of the field; Esc empties it before it closes anything)
    e.stopPropagation();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      rows?.querySelector<HTMLElement>('.song')?.focus();
      return;
    }
    if (e.key === 'Enter' && found?.length && !e.isComposing) {
      e.preventDefault();
      play(listed[0]);
      return;
    }
    if (e.key !== 'Escape') return;
    e.preventDefault();
    if (find) find = '';
    else (onback ?? onclose)();
  }

  // ── a song's ＋: into the queue; it turns into a tick for a moment ──
  let queued = $state<string | null>(null);
  let queuedTimer: ReturnType<typeof setTimeout> | undefined;
  onDestroy(() => clearTimeout(queuedTimer));
  function enqueue(e: MouseEvent, song: AlbumSong): void {
    e.stopPropagation();
    if (picked.size > 1 && picked.has(song)) return queuePicked();
    void tryTo('add it to the queue', queueUp(spotify, [song.uri], `${short(song.name)} added to the queue`), () => {
      queued = song.uri;
      clearTimeout(queuedTimer);
      queuedTimer = setTimeout(() => (queued = null), 1600);
    });
  }

  /** ✓: the songs in Liked Songs, and the album in the library, as Spotify's own pages show it */
  const mine = inLibrary(
    // svelte-ignore state_referenced_locally (fixed for the drop-down's life)
    spotify,
    () => (album ? [uri, ...album.songs.map((s) => s.uri)] : []),
  );
  /** Spotify's name for records by many: no artist of whom there'd be more */
  const VARIOUS = 'spotify:artist:0LyfQWJT6nXafLPZqxe9Of';
  /** whose other records stand under its songs */
  const maker = $derived(!isList && onrecord && !empty ? album?.artists.find((a) => a.uri.startsWith('spotify:artist:') && a.uri !== VARIOUS) : undefined);

  const discs = $derived(album && !isList ? byDisc(album.songs) : []);
  $effect(() => {
    let current = true;
    const read = () => void playCounts().then((p) => current && (plays = p));
    read();
    const again = () => setTimeout(read);
    window.addEventListener('accueil:stats', again);
    return () => {
      current = false;
      window.removeEventListener('accueil:stats', again);
    };
  });
  const counted = $derived(!!album?.songs.some((x) => plays.get(x.uri)));
  /** an album's songs next to its most played one, by everyone */
  const loudest = $derived((isList ? [...streamed.values()] : (album?.songs ?? []).map((s) => s.streams ?? 0)).reduce((most, n) => Math.max(most, n), 0));
  /** the playlist's column for them stands there while they're asked for, so nothing moves as they come */
  const popular = $derived((has('streams') || has('bar')) && (asking || !!loudest));
  const streams = $derived(isList ? 0 : (album?.songs ?? []).reduce((sum, s) => sum + (s.streams ?? 0), 0));
  const heard = $derived(counted ? playsOf(album!.songs, plays) : null);
  /** a playlist whose songs say when they were added gets the Date added column */
  const dated = $derived(has('added') && !!album?.songs.some((x) => x.addedAt));
  /** those with the song looked for */
  const inView = $derived(isList || !found ? discs : discs.map((d) => ({ ...d, tracks: d.tracks.filter((s) => found.includes(s)) })).filter((d) => d.tracks.length));
  /** one song, in the sleeve: it's all about the cover and the name */
  const single = $derived(variant === 'sleeve' && !isList && album?.songs.length === 1);
  const headed = $derived(discHeadings(discs));
  const playingHere = $derived(player.now.contextUri === uri || player.now.track?.album.uri === uri);
  const playingSong = $derived(player.now.track?.songUri ?? player.now.track?.uri ?? null);
  /** the record itself is what plays (not a song of it from somewhere else): the button then pauses it */
  const playsThis = $derived(player.now.contextUri === uri);
  const going = $derived(playsThis && !player.now.paused);
  /** where you left off in it, while something else plays (or nothing): in the order it plays in */
  const order = $derived(isList ? (album?.songs ?? []) : discs.flatMap((d) => d.tracks));
  let places = $state(0);
  $effect(() => onPlaces(() => places++));
  const left = $derived((void places, playsThis ? null : leftOff(uri, order)));
  const total = $derived(album?.songs.reduce((sum, s) => sum + s.durationMs, 0) ?? 0);
  const name = $derived(album?.name || shown.name);
  const cover = $derived(album?.coverUrl ?? shown.coverUrl);
  /** on an album, those on a song who aren't the album's own: its guests (or whose it is, on a split or a collection). Not
   *  one its name tells already: "Tidal (feat. Guest Star)" */
  const featured = (song: { name: string; artists: { name: string; uri: string }[] }) => {
    const told = song.name.toLowerCase().split(/[([]| - |\bfeat\b|\bft\b/).slice(1).join(' ');
    return song.artists.filter((a) => !album?.artists.some((own) => own.uri === a.uri) && !told.includes(a.name.toLowerCase()));
  };

  // names open their pages (an artist's, the discography), a right-click opens Spotify's own menu for what's under it
  function go(e: MouseEvent, uri: string): void {
    e.preventDefault();
    // (⌘ or Shift on a name in a row picks the song)
    if (picks(e) && (e.currentTarget as Element).closest('.song')) return;
    e.stopPropagation();
    if (!hrefOf(uri)) return;
    unpick();
    const artist = discographyOf(uri);
    if (artist && onartist) return onartist(uri, (e.currentTarget as Element).textContent ?? '');
    openRecord(uri, (e.currentTarget as Element).textContent?.trim());
  }
  /** another record, a playlist's song's album: over this one, where links lead into nibify */
  function openRecord(to: string, called = ''): void {
    // (a recommended song's isn't among these: its name is on the link)
    const from = album?.songs.find((s) => s.album.uri === to);
    if (to === uri || !onrecord || !linksHere(to)) return leaveFor(to);
    onrecord(to, { name: from?.album.name ?? called, coverUrl: from?.coverUrl ?? null }, []);
  }
  /** the cover, pressed: as on Spotify's own page, large, or your own playlist's details to change */
  const own = $derived(isList && !!album?.own);
  let editing = $state(false);
  async function onCover(e: Event): Promise<void> {
    const box = (e.currentTarget as Element).querySelector('.jacket') ?? (e.currentTarget as Element);
    if (!own) return void (cover && showCover(cover, name, box));
    // (Spotify takes a moment to open it: so the press is seen to have landed)
    if (editing) return;
    editing = true;
    const opened = await editDetails(spotify, uri, box, name).finally(() => (editing = false));
    if (!opened) say('Spotify didn’t open its Edit details. Press the cover on the playlist’s own page.');
  }
  /** (it just opens: names don't fly) */
  function leaveFor(uri: string): void {
    if (!hrefOf(uri)) return;
    spotify.navigate(hrefOf(uri)!);
    onclose(true);
  }
  // dragged out: a song onto a playlist, the queue or a page; the record (by its sleeve) up to the pins, or a folder
  const drag = (uri: string, name: string) => (e: DragEvent) => spotify.dragLibraryItem(e, uri, name);
  // ── several songs at once: ⌘ (Ctrl) picks one more, Shift all as far as there; dragged or queued together, in the
  // record's order ──
  let picked = $state.raw<ReadonlySet<AlbumSong>>(new Set());
  let anchor: AlbumSong | null = null;
  /** the one selected by a plain press: marked, with nothing to do with it asked yet */
  let alone = $state(false);
  const several = $derived(picked.size > (alone ? 1 : 0));
  let before: ReadonlySet<AlbumSong> = new Set();
  const picks = (e: MouseEvent | KeyboardEvent) => e.metaKey || e.ctrlKey || e.shiftKey;
  /** as they're listed */
  const inOrder = $derived(isList || found ? listed : order);
  const unpick = () => {
    alone = false;
    anchor = null;
    before = new Set();
    lists = null;
    if (picked.size) picked = new Set();
  };
  /** the playlist changed under them: the same songs (each its own copy) stay picked, the ones taken out don't */
  function stayPicked(was: AlbumSong[], now: AlbumSong[]): void {
    if (!picked.size) return;
    const copies = (songs: AlbumSong[]) => {
      const n = new Map<string, number>();
      return songs.map((s) => {
        const c = n.get(s.uri) ?? 0;
        n.set(s.uri, c + 1);
        return [`${s.uri} ${c}`, s] as const;
      });
    };
    const there = new Map(copies(now));
    const next = new Map(copies(was).map(([k, s]) => [s, there.get(k)]));
    picked = new Set([...picked].map((s) => next.get(s)).filter((s) => !!s));
    before = picked;
    anchor = (anchor && next.get(anchor)) ?? null;
    if (!picked.size) unpick();
  }
  // (another record: they aren't its songs)
  $effect(() => {
    void uri;
    untrack(unpick);
  });
  /** all from where it began as far as `song`, with those picked before: nearer again, fewer */
  function pickTo(song: AlbumSong): void {
    alone = false;
    const [from, to] = [inOrder.indexOf(anchor!), inOrder.indexOf(song)];
    picked = new Set([...before, ...inOrder.slice(Math.min(from, to), Math.max(from, to) + 1)]);
  }
  function pick(e: MouseEvent | KeyboardEvent, song: AlbumSong): void {
    alone = false;
    if (e.shiftKey && anchor && inOrder.includes(anchor)) return pickTo(song);
    const now = new Set(picked);
    if (!now.delete(song)) now.add(song);
    anchor = song;
    picked = before = now;
  }
  /** one press selects it, as in Spotify (from there Shift and ⌘ go on); the second plays it */
  const press = (e: MouseEvent, song: AlbumSong) => {
    if (picks(e)) return pick(e, song);
    if (toPlay(e)) {
      if (!alone) unpick();
      return play(song);
    }
    lists = null;
    anchor = song;
    picked = before = new Set([song]);
    alone = true;
  };
  /** out of this playlist (with Undo): gone at once, and back when Spotify wouldn't */
  async function takeOut(songs: AlbumSong[]): Promise<void> {
    const was = album;
    if (!isList || !was?.editable || !songs.length) return;
    const gone = new Set(songs);
    const rest = { ...was, songs: was.songs.filter((s) => !gone.has(s)).map((s, i) => ({ ...s, n: i + 1 })) };
    // (opened by a menu before the playlist changed: found again by its row)
    if (rest.songs.length === was.songs.length) {
      const rows = new Set(songs.map((s) => s.uid));
      songs = was.songs.filter((s) => s.uid && rows.has(s.uid));
      return songs.length ? takeOut(songs) : undefined;
    }
    stayPicked(was.songs.filter((s) => !gone.has(s)), rest.songs);
    album = rest;
    if (!(await outOfPlaylist(spotify, { uri, name, songs: was.songs }, songs)) && album === rest) album = was;
  }
  // ── moved to another place in it: dragged, or Alt and the arrows. Only in its own order, all of it shown ──
  const moves = $derived(isList && !!album?.editable && !sort && !found && album.songs.length > 1);
  /** the ones being dragged, and before which song they'd be put */
  let held = $state.raw<ReadonlySet<AlbumSong> | null>(null);
  let slot = $state<number | null>(null);
  function over(e: DragEvent): void {
    if (!moves || !held || !rows || !album || !e.dataTransfer) return;
    e.preventDefault();
    e.stopPropagation();
    // (whichever Spotify's own drag allows)
    e.dataTransfer.dropEffect = /^(all|move|copyMove|linkMove|uninitialized)$/.test(e.dataTransfer.effectAllowed) ? 'move' : 'copy';
    aim((overY = e.clientY));
  }
  let overY = 0;
  function aim(y: number): void {
    if (!held || !rows || !album) return;
    const at = Math.max(0, Math.min(album.songs.length, Math.round((y - rows.getBoundingClientRect().top) / ROW)));
    slot = arranged(album.songs, held, at) ? at : null;
  }
  function drop(e: DragEvent): void {
    if (!moves || !held) return;
    e.preventDefault();
    e.stopPropagation();
    aim(e.clientY);
    const [songs, at] = [held, slot];
    held = slot = null;
    if (at !== null) void moveTo(songs, at);
  }
  async function moveTo(moving: ReadonlySet<AlbumSong>, at: number): Promise<void> {
    const was = album;
    const to = was && arranged(was.songs, moving, at);
    if (!was || !to) return;
    const now = { ...was, songs: to.songs.map((s, i) => (s.n === i + 1 ? s : { ...s, n: i + 1 })) };
    const at2 = new Map(to.songs.map((s, i) => [s, now.songs[i]!]));
    const same = (s: AlbumSong) => at2.get(s)!;
    if (picked.size) picked = before = new Set([...picked].map(same));
    if (anchor) anchor = same(anchor);
    album = now;
    const ok = await moveInPlaylist(spotify, { uri, name, songs: was.songs }, to.songs.filter((s) => moving.has(s)), to.after);
    if (!ok && album === now) (unpick(), (album = was));
  }
  /** one place up or down, the focus with it */
  async function nudge(song: AlbumSong, way: 1 | -1): Promise<void> {
    if (!moves || !album) return;
    const moving = new Set(picked.has(song) ? pickedSongs() : [song]);
    const places = album.songs.flatMap((s, i) => (moving.has(s) ? [i] : []));
    const at = way < 0 ? places[0]! - 1 : places.at(-1)! + 2;
    if (at < 0 || at > album.songs.length) return;
    const to = arranged(album.songs, moving, at)!.songs.indexOf(song);
    void moveTo(moving, at);
    await tick();
    const row = rows?.querySelectorAll<HTMLElement>('.song')[to - from];
    row?.focus({ preventScroll: true });
    row?.scrollIntoView?.({ block: 'nearest' });
  }
  const pickedSongs = () => order.filter((s) => picked.has(s));
  function queuePicked(first = false): void {
    const uris = pickedSongs().map((s) => s.uri);
    const many = uris.length === 1 ? 'The song' : `${uris.length} songs`;
    void tryTo('add them to the queue', queueUp(spotify, uris, `${many} added to the queue`, first ? (uris.length === 1 ? 'Plays next' : `${uris.length} songs play next`) : undefined), unpick);
  }
  // (…or into one of your playlists: in the sleeve their covers are behind it, not there to drop on)
  let lists = $state.raw<MenuEntry[] | null>(null);
  let toList = $state<HTMLButtonElement>();
  async function chooseList(): Promise<void> {
    if (lists) return void (lists = null);
    const songs = pickedSongs().map((s) => s.uri);
    const { lately, all } = await playlistsFor(spotify, isList ? uri : undefined).catch(() => ({ lately: [], all: [] }));
    if (!picked.size) return;
    lists = [...lately, ...all].map((p, i) => ({
      label: p.name,
      icon: 'crate',
      separated: !!lately.length && i === lately.length,
      run: async () => void ((await intoPlaylist(spotify, p, songs)) && unpick()),
    }));
  }
  const inNew = (name: string): MenuEntry => {
    const songs = pickedSongs().map((s) => s.uri);
    return { label: `New playlist “${name}”`, icon: 'plus', run: async () => void ((await intoNewPlaylist(spotify, name, songs)) && unpick()) };
  };
  /** a menu goes on the page itself (the record would cut it off), in the record's own colours */
  let heads = $state.raw<HTMLElement | null>(null);
  /** the headings right-clicked: which columns are there, as in Spotify */
  function chooseColumns(e: MouseEvent): void {
    e.preventDefault();
    e.stopPropagation();
    lists = null;
    heads = (e.target as Element).closest<HTMLElement>('[role=columnheader]') ?? (e.currentTarget as HTMLElement);
  }
  const columns = $derived<MenuEntry[]>(LIST_COLUMNS.map(([c, label]) => ({ label, checked: has(c), stays: true, run: () => flipColumn('listWithout', c) })));
  const onPage = (node: HTMLElement) => {
    for (let up = (heads ?? toList)?.parentElement ?? null; up && up !== document.body; up = up.parentElement)
      for (const k of up.style) if (k.startsWith('--nib-') && !node.style.getPropertyValue(k)) node.style.setProperty(k, up.style.getPropertyValue(k));
    document.body.appendChild(node);
    return { destroy: () => node.remove() };
  };
  /** a right-click on one of several: Spotify's own menu is for one song only, so what can be done with them all */
  const songMenu = (song: AlbumSong) => (e: MouseEvent) => {
    if (picked.size < 2 || !picked.has(song)) return void spotifyMenu(song.uri, e, isList && album ? within({ uri, name }, song, album.editable ? () => takeOut([song]) : undefined, () => openRecord(song.album.uri)) : undefined);
    e.preventDefault();
    e.stopPropagation();
    if (!lists) void chooseList();
  };
  /** a row dragged: with the others, when it's one of those picked */
  const dragSong = (song: AlbumSong) => (e: DragEvent) => {
    if (picked.size < 2 || !picked.has(song)) {
      held = new Set([song]);
      return spotify.dragLibraryItem(e, song.uri, song.name);
    }
    const songs = pickedSongs();
    held = new Set(songs);
    const many = `${songs.length} songs`;
    spotify.dragLibraryItem(e, songs.map((s) => s.uri), many);
    // (under the pointer: how many, not the one row)
    const tag = Object.assign(document.createElement('div'), { className: 'nib-many', textContent: many });
    document.body.appendChild(tag);
    e.dataTransfer?.setDragImage?.(tag, -12, -8);
    setTimeout(() => tag.remove());
  };
  const menu = (uri: string) => (e: MouseEvent) => void spotifyMenu(uri, e);
  function rowKey(e: KeyboardEvent, song: AlbumSong): void {
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // (to the next song, from anywhere on this one; up from the first is the search)
      const row = e.currentTarget as HTMLElement;
      const songs = [...row.closest('.songs')!.querySelectorAll<HTMLElement>('.song')];
      e.preventDefault();
      e.stopPropagation();
      const to = songs.indexOf(row) + (e.key === 'ArrowDown' ? 1 : -1);
      if (e.shiftKey) {
        // (…picking as it goes, from the one it began on)
        const next = inOrder[inOrder.indexOf(song) + (e.key === 'ArrowDown' ? 1 : -1)];
        if (!next || !songs[to]) return;
        if (!anchor || !inOrder.includes(anchor)) [anchor, before] = [song, picked];
        pickTo(next);
        songs[to].focus();
        return;
      }
      (to < 0 ? field : songs[to])?.focus();
      return;
    }
    if (e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp') && moves) {
      e.preventDefault();
      e.stopPropagation();
      return void nudge(song, e.key === 'ArrowDown' ? 1 : -1);
    }
    if (e.target !== e.currentTarget) return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && album?.editable && !e.repeat) {
      e.preventDefault();
      return void takeOut(several ? pickedSongs() : [song]);
    }
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (picks(e)) return pick(e, song);
    unpick();
    play(song);
  }
  let rows = $state<HTMLElement>();
  let field = $state<HTMLInputElement>();
  let section = $state<HTMLElement>();
  /** Ctrl+F (⌘F) finds a song in the playlist that's open, as on Spotify's own pages */
  function findHere(e: KeyboardEvent): void {
    // (Esc empties the field before it closes anything: heard here, as Spotify can keep the key on its way in)
    if (e.key === 'Escape' && e.target === field && find) {
      e.preventDefault();
      e.stopPropagation();
      find = '';
      return;
    }
    // (Esc lets go of the picked songs first; the record closes with the next)
    if (e.key === 'Escape' && several && !lists && !onTop()) {
      e.preventDefault();
      e.stopPropagation();
      return unpick();
    }
    if (e.key.toLowerCase() === 'a' && (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && picked.size && !lists && !typedIn(e.target)) {
      e.preventDefault();
      e.stopPropagation();
      picked = before = new Set(inOrder);
      anchor = null;
      return;
    }
  }
  function findSong(): boolean {
    // (not one under another sheet, on a view behind another page, or under full screen or Settings)
    const here = section;
    if (!here || here.closest('[inert], .sheet.under') || here.checkVisibility?.() === false || onTop()) return false;
    // (a short record in a drop-down: the key is the 2D view's own search, twod/arrows.ts)
    if (!field && !((variant === 'sleeve' || isList) && (album?.songs.length ?? 0) > 1)) return false;
    heardKey('find', 'in the record');
    asked = true;
    void tick().then(() => (field?.focus(), field?.select()));
    return true;
  }
  $effect(() => onFind(findSong));
  /** where the playing song is in a long playlist (-1: it isn't) */
  const playingAt = $derived(isList && canFind && playingSong ? album!.songs.findIndex((s) => s.uri === playingSong) : -1);
  const NEAR = 600;
  async function toPlaying(): Promise<void> {
    find = '';
    onlyTwice = false;
    await tick();
    const at = listed.findIndex((s) => s.uri === playingSong);
    const list = rows?.parentElement;
    if (!rows || !list) return;
    const to = Math.max(0, rows.offsetTop + at * ROW - list.clientHeight / 2 + ROW / 2);
    const still = matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    // (from far off it jumps close and glides the rest, so it's there as fast from anywhere)
    const away = to - list.scrollTop;
    if (Math.abs(away) > NEAR) list.scrollTop = to - Math.sign(away) * NEAR;
    settled = true;
    seen = Math.floor(at / STEP) * STEP;
    await tick();
    const row = rows.children[at - from] as HTMLElement | undefined;
    if (!row) return;
    list.scrollTo?.({ top: to, behavior: still ? 'auto' : 'smooth' });
    row.querySelector<HTMLElement>('.song')?.focus({ preventScroll: true });
  }
  const play = (from?: AlbumSong) => {
    // (in a playlist twice: from the one that was pressed)
    const copy = from ? order.slice(0, Math.max(0, order.indexOf(from))).filter((s) => s.uri === from.uri).length : 0;
    void tryTo(from ? 'play that song' : `play this ${what}`, from ? playSong(spotify, uri, from.uri, ...(copy ? [copy] : [])) : spotify.playAlbum(uri), player.refresh);
  };
  const goBack = () => left && void tryTo('go on from there', goOn(spotify, uri, left), player.refresh);
  const toggle = () => {
    spotify.togglePlay();
    player.refresh();
  };
  /** Continue goes on in its own order: Shuffle is turned off (lib/leftOff.ts does so too) */
  const goOnHere = async () => {
    if (player.now.shuffle) await spotify.setShuffle(false).catch(() => {});
    toggle();
  };
  /** shuffled or not: as it plays now, or as it's to be played */
  const way = $derived(playsThis ? wayNow(player.now) : wayOf(uri));
  const mix = () => (playsThis ? void pressShuffle(spotify, player.refresh) : nextWay(uri));
  /** Play: always from its start, or in any order when that's how Spotify has it. Where you were has a button of its own */
  const begins = () => {
    void playRecord(spotify, uri, player.refresh);
  };
  /** that button: paused in this one, its song goes on; else where you left off in it */
  const resumes = $derived(playsThis && !going && player.now.track ? player.now.track.name : null);
  /** the song it stands at, marked in the list */
  const stoppedAt = $derived(left ? order[left.index] : null);
</script>

<!-- (the network's back: it's read by itself) -->
<svelte:window ononline={again} onkeydowncapture={findHere} />

{#snippet link(uri: string, text: string)}<a class="lnk" href={hrefOf(uri) ?? undefined} title={discographyOf(uri) ? `${text}: full discography` : undefined} onclick={(e) => go(e, uri)} draggable="false" onpointerenter={() => pointedAt(() => warmDiscography(spotify, uri))} onpointerleave={pointedAway} onfocus={() => warmDiscography(spotify, uri)} oncontextmenu={menu(uri)}>{text}</a>{/snippet}
{#snippet artistLinks(artists: { name: string; uri: string }[])}{#each artists as a, i (i)}{#if i}{', '}{/if}{#if a.uri}{@render link(a.uri, a.name)}{:else}{a.name}{/if}{/each}{/snippet}
{#snippet heading(by: Column, text: string, called: string, cls = '')}
  <span class={cls} role="columnheader" aria-sort={sort?.by === by ? runs(sort) : undefined}>
    <button class="col" class:on={sort?.by === by} type="button" onclick={() => sortBy(by)} aria-label={text || 'Duration'} title="Sort by {called}">{#if text}{text}{:else}<Icon name="clock" size={15} />{/if}{#if sort?.by === by}<i class="way" class:down={runs(sort) === 'descending'}></i>{/if}</button>
  </span>
{/snippet}
{#snippet explicit(song: AlbumSong)}{#if song.explicit}<abbr class="e" title="Explicit">E</abbr>{/if}{/snippet}
{#snippet popularity(n: number | undefined)}<span class="known" aria-hidden="true" title={!n ? undefined : n === loudest ? `The most played song in this ${what}` : `Played ${Math.max(1, Math.round((n / loudest) * 100))}% as much as this ${what}’s most played song`}><i style:width="{n ? Math.max(3, (n / loudest) * 100) : 0}%"></i></span>{/snippet}
{#snippet figure(n: number | undefined)}<span class="all" title={n ? `Played ${full(n)} times on Spotify` : undefined}>{n ? compact(n) : ''}</span>{/snippet}
{#snippet adder(song: AlbumSong)}<button class="q" class:done={queued === song.uri} type="button" onclick={(e) => enqueue(e, song)} onkeydown={(e) => e.stopPropagation()} aria-label="Add {song.name} to the queue" title={queued === song.uri ? 'In the queue' : 'Add to queue'}><Icon name={queued === song.uri ? 'check' : 'queue'} size={15} /></button>{/snippet}
{#snippet keeper(of: { uri: string; name: string }, where: string, size: number)}{@const on = mine.has(of.uri)}<button class="keep" class:on type="button" aria-pressed={on} onclick={(e) => (e.stopPropagation(), mine.toggle(of.uri, short(of.name)))} onkeydown={(e) => e.stopPropagation()} aria-label="{of.name} in {where}" title={on ? `In ${where}: press to take it out` : `Add to ${where}`}><Icon name={on ? 'kept' : 'keep'} {size} /></button>{/snippet}
{#snippet progress(song: { uri: string })}{#if song.uri === playingSong}<i class="far" aria-hidden="true" use:along={{ positionMs: player.now.positionMs, durationMs: player.now.track?.durationMs ?? 0, paused: player.now.paused }}></i>{/if}{/snippet}
{#snippet number(song: AlbumSong)}{#if song === stoppedAt}<span class="n on"><button class="goon" type="button" onclick={(e) => (e.stopPropagation(), goBack())} onkeydown={(e) => e.stopPropagation()} aria-label="Go on from here, {clock(left!.ms)}" title="You stopped here, at {clock(left!.ms)}: go on" style:--at="{Math.min(1, left!.ms / song.durationMs)}turn"><i></i></button></span>{:else}<span class="n" class:on={song.uri === playingSong}>{#if song.uri === playingSong}<span class="eq" class:still={player.now.paused}><i></i><i></i><i></i></span>{:else}{song.n}{/if}</span>{/if}{/snippet}

<!-- (a middle click on a name would open its bare address in a window of its own, where there's no Spotify) -->
<section bind:this={section} class="drop" class:sleeve={variant === 'sleeve'} class:single class:picking={several} class:nested={!!onback} class:bare={!settings.recordPeeks} aria-label={name ? `${name}, its songs` : what} onauxclick={(e) => e.button === 1 && e.preventDefault()}>
  <button class="x" type="button" onclick={() => onclose()} aria-label="Close" title="Close (Esc)"><Icon name="x" size={17} /></button>
  {#if onback}<BackTo to={backTo} {onback} />{/if}
  {#if flip}
    <div class="pair">
    <button class="flip" type="button" disabled={!ends[0]} onpointerenter={reach(-1)} onclick={() => flip.go(-1, true)} aria-label="Previous {what}" title="Previous {what} (←)"><Icon name="back" size={16} /></button>
    <button class="flip next" type="button" disabled={!ends[1]} onpointerenter={reach(1)} onclick={() => flip.go(1, true)} aria-label="Next {what}" title="Next {what} (→)"><Icon name="forward" size={16} /></button>
    </div>
  {/if}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex (it's a button wherever there's a cover to press) -->
  <div
    class="slv"
    class:goes={own || !!cover}
    class:own
    draggable="true"
    ondragstart={drag(uri, name)}
    role="button"
    tabindex={own || cover ? 0 : -1}
    aria-label={own ? `Edit details of ${name}` : `Show the cover of ${name} large`}
    title={own ? 'Edit details' : cover ? 'Show the cover large' : undefined}
    onclick={onCover}
    onkeydown={(e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      e.stopPropagation();
      void onCover(e);
    }}
  >
    <Sleeve image={cover} title={name} record={settings.recordPeeks} spinning={playingHere && !player.now.paused} label={name ? `${album?.artists[0]?.name ?? ''} ★ ${name} ★` : ''} />
    {#if own}<span class="edits" class:editing aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1-4.500L16.500 4a2.100 2.100 0 0 1 3 0l.500.500a2.100 2.100 0 0 1 0 3L8.500 19z" /></svg>{editing ? 'Opening…' : 'Edit details'}</span>{/if}
  </div>
  <!-- svelte-ignore a11y_no_static_element_interactions (the right-click is a shortcut to Spotify's menu) -->
  <header oncontextmenu={menu(uri)}>
    <h3 style:--fit={sizeOf(name, 48)}>{#if pageOf(uri)}<a class="title" href={pageOf(uri)} title="Open the {what}’s page" onclick={(e) => go(e, uri)} draggable="false">{name}</a>{:else}{name}{/if}</h3>
    {#if album}
      {#if album.artists.length}<p class="by" class:came><Faces {spotify} artists={album.artists} asks={!isList} onopen={go} />{isList ? 'By ' : ''}{@render artistLinks(album.artists)}</p>{/if}
      <p class="meta" class:came>{#if album.date}<span title="Out {outOn(album.date)}{album.label ? `, on ${album.label}` : ''}">{album.date.slice(0, 4)}</span>&nbsp;·{' '}{/if}{album.songs.length} {album.songs.length === 1 ? 'song' : 'songs'}{#if !empty}&nbsp;· {lengthOf(total)}{/if}{#if heard}&nbsp;· <span title="How often you’ve played its songs{heard.most && album.songs.length > 1 ? `. Most played: ${heard.most} (${heard.times.toLocaleString('en')})` : ''}">{heard.all.toLocaleString('en')} {heard.all === 1 ? 'play' : 'plays'} by you</span>{/if}{#if streams}<span class="more">&nbsp;· {compact(streams)} on Spotify</span>{/if}{#if album.label}<span class="more">&nbsp;· {album.label}</span>{/if}{#if twice?.count}&nbsp;· <button class="twice" type="button" aria-pressed={showsTwice} title={showsTwice ? 'Show all the songs again' : 'Show only the songs that are in here more than once'} onclick={() => ((onlyTwice = !showsTwice), (find = ''))}>{twice.count} {twice.count === 1 ? 'song' : 'songs'} more than once</button>{/if}</p>
    {:else if !failed}
      <!-- (their lines kept free, so the buttons under them stay where they are as the songs come) -->
      <p class="by" aria-hidden="true">&nbsp;<i class="line" style:width="8em"></i></p>
      <p class="meta" aria-hidden="true">&nbsp;<i class="line" style:width="11em"></i></p>
    {/if}
    <div class="acts">
      <button class="pri" type="button" disabled={empty} onclick={going ? toggle : begins} title={going || empty ? undefined : way === 'off' ? 'From the start' : `${WAY_SAID[way]}: in any order`}><Icon name={going ? 'pause' : 'play'} size={16} /> {going ? 'Pause' : single ? 'Play' : `Play ${what}`}</button>
      {#if !single}<button class="mix" class:on={way !== 'off'} class:cant={playsThis && player.now.cant?.shuffle} type="button" disabled={empty || album?.songs.length === 1} onclick={mix} aria-label="Shuffle" aria-pressed={way !== 'off'} title={album?.songs.length === 1 ? 'It has one song' : WAY_SAID[way]}><Icon name={way === 'smart' ? 'smart' : 'shuffle'} size={20} /></button>{/if}
      {#if album && mine.known && canKeep(uri)}{@render keeper({ uri, name }, 'your library', 22)}{/if}
      {#if resumes}<button class="ghost" type="button" onclick={goOnHere} title="Where you are: {resumes}, {clock(player.now.positionMs)}"><Icon name="turntable" size={16} /> Continue: {short(resumes, 28)}</button>
      {:else if left}<button class="ghost" type="button" onclick={goBack} title="Where you left off: {order[left.index]!.name}, {clock(left.ms)}"><Icon name="turntable" size={16} /> Continue: {short(order[left.index]!.name, 28)}</button>{/if}
      {#if playingAt >= 0}<button class="ghost playing" type="button" onclick={toPlaying} aria-label="Go to the song playing" title="Go to the song playing"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="6" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /></svg></button>{/if}
      {#if canFind}
        <label class="find"><Icon name="search" size={15} /><input type="text" placeholder="Find a song" aria-label="Find a song in {name}" bind:value={find} bind:this={field} title="Find a song (Ctrl+F or ⌘F)" onkeydown={findKey} spellcheck="false" autocomplete="off" />{#if find}<button type="button" onclick={() => (find = '')} aria-label="Empty the field"><Icon name="x" size={13} /></button>{/if}</label>
      {/if}
    </div>
  </header>
  <div class="body">
    {#if empty}
      <p class="calm">{isList ? 'No songs in here yet.' : 'No songs on this one.'}</p>
      {#if isList && album?.editable}<div class="songs table alone"><div class="besides"><Recommended {spotify} {uri} {name} songs={album.songs} {playingSong} onlink={go} /></div></div>{/if}
    {:else if album}
      {#if isList}
        <!-- a playlist: Spotify's own columns, # · Title (its cover, its artists) · Album · Date added · ⏱ -->
        <div class="songs table" class:rise={!came} use:begin class:dated class:popular role="table" aria-label="{name}, its songs" onscroll={(e) => look(e.currentTarget)} data-moves={moves ? '' : undefined} ondragstart={() => (hold = { from, to: Math.min(listed.length, from + span) })} ondragend={(e) => ((hold = null), (held = null), (slot = null), look(e.currentTarget))} ondragenter={over} ondragover={over} ondragleave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && (slot = null)} ondrop={drop}>
          <!-- svelte-ignore a11y_interactive_supports_focus (its own buttons take the keyboard; Settings has the same choice) -->
          <div class="th" role="row" oncontextmenu={chooseColumns}>
            <span class="n" role="columnheader">{#if sort}<button class="col" type="button" onclick={() => sortBy(null)} aria-label="The playlist's own order" title="The playlist's own order">#</button>{:else}#{/if}</span>
            {@render heading(sort?.by === 'artist' ? 'artist' : 'title', sort?.by === 'artist' ? 'Artist' : 'Title', 'title or artist')}
            {#if has('album')}{@render heading('album', 'Album', 'album', 'alb')}{/if}
            {#if dated}{@render heading('added', 'Date added', 'date added', 'when')}{/if}
            {#if popular}{@render heading('streams', 'Spotify plays', 'how much everyone plays it', 'st')}{/if}
            {#if counted && has('plays')}{@render heading('plays', 'Your plays', 'your plays', 'pl')}{/if}
            {#if has('length')}{@render heading('length', '', 'length', 'd')}{:else}<span class="d" role="columnheader" aria-label="Queue"></span>{/if}
          </div>
          <!-- (as tall as all its songs from the start, so the scrollbar doesn't shift as they're put in) -->
          <ol class="rows" bind:this={rows} style:min-height="{listed.length * ROW}px" style:padding-top="{from * ROW}px">
            {#if slot !== null}<li class="here" role="presentation" style:top="{slot * ROW}px"></li>{/if}
            {#each listed.slice(from, from + span) as song, k (from + k)}
              {@const i = from + k}
              <li class:held={held?.has(song)} class:came={came && !settled}>
                <div role="button" tabindex="0" class="song" class:new={added.has(song.uri)} draggable="true" ondragstart={dragSong(song)} aria-pressed={picked.size ? picked.has(song) : undefined} aria-current={song.uri === playingSong} onclick={(e) => press(e, song)} onmousedown={(e) => e.shiftKey && e.preventDefault()} onkeydown={(e) => rowKey(e, song)} oncontextmenu={songMenu(song)} title="Play from {song.name}">
                  {@render number(song)}{@render progress(song)}
                  <span class="tt">
                    {#if song.coverUrl}{@const tiny = tinyCover(song.coverUrl)}{#if tiny}<img class="cover" src={tiny} data-fine={FINE ? '' : undefined} sizes="42px" loading={i < FIRST ? 'eager' : 'lazy'} decoding="async" alt="" draggable="false" onerror={(e) => whole(e, song)} />{:else}<Cover src={song.coverUrl} title={song.name} />{/if}{:else}<span class="ph" aria-hidden="true"></span>{/if}
                    <span class="t"><span class="nm">{@render link(song.uri, song.name)}{@render explicit(song)}</span><small class="a" title={song.artists.length > 2 ? song.artists.map((a) => a.name).join(', ') : undefined}>{@render artistLinks(song.artists)}</small></span>
                  </span>
                  {#if has('album')}<span class="alb">{#if song.album.uri}{@render link(song.album.uri, song.album.name)}{:else}{song.album.name}{/if}</span>{/if}
                  {#if dated}<span class="when">{song.addedAt ? addedWhen(song.addedAt) : ''}</span>{/if}
                  {#if popular}{@const n = streamed.get(song.uri)}<span class="st">{#if has('bar')}{@render popularity(n)}{/if}{#if has('streams')}{@render figure(n)}{/if}</span>{/if}
                  {#if counted && has('plays')}<span class="pl">{plays.has(song.uri) ? full(plays.get(song.uri)!) : ''}</span>{/if}
                  <span class="d">{#if mine.known && canKeep(song.uri)}{@render keeper(song, 'Liked Songs', 16)}{/if}{@render adder(song)}{#if has('length')}{clock(song.durationMs)}{/if}</span>
                </div>
              </li>
            {/each}
          </ol>
          {#if heads}<div use:onPage><Menu title="Columns" entries={columns} anchor={heads} onclose={() => (heads = null)} /></div>{/if}
          {#if found && !found.length}<p class="calm" role="status">Nothing in here called “{find.trim()}”.</p>{/if}
          {#if album.editable && !found}<div class="besides"><Recommended {spotify} {uri} {name} songs={album.songs} {playingSong} onlink={go} /></div>{/if}
        </div>
      {:else}
        <div class="songs" class:rise={!came} use:begin class:long={album.songs.length > LONG} class:onward={!!maker && !found} class:discs={inView.length > 1} style:--songs={Math.max(1, album.songs.length)}>
          {#each inView as disc (disc.number)}
            <ol class="disc" aria-label={headed ? `Disc ${disc.number}` : undefined}>
              {#if headed}<li class="dh" aria-hidden="true">Disc {disc.number}</li>{/if}
              {#each disc.tracks as song, i (song.uri)}
                {@const guests = featured(song)}
                <li class:came>
                  <div role="button" tabindex="0" class="song" class:new={added.has(song.uri)} draggable="true" ondragstart={dragSong(song)} aria-pressed={picked.size ? picked.has(song) : undefined} aria-current={song.uri === playingSong} onclick={(e) => press(e, song)} onmousedown={(e) => e.shiftKey && e.preventDefault()} onkeydown={(e) => rowKey(e, song)} oncontextmenu={songMenu(song)} title="Play from {song.name}">
                    {@render number(song)}{@render progress(song)}
                    <span class="t" class:crew={guests.length > 2}>{@render link(song.uri, song.name)}{@render explicit(song)}{#if guests.length}<small class="a">{@render artistLinks(guests)}</small>{/if}</span>
                    {#if loudest}{#if has('bar')}{@render popularity(song.streams)}{/if}{#if has('streams')}{@render figure(song.streams)}{/if}{/if}
                    {#if counted && has('plays')}<span class="mine" title={plays.get(song.uri) ? `You’ve played it ${plays.get(song.uri) === 1 ? 'once' : `${full(plays.get(song.uri)!)} times`}` : undefined}>{plays.get(song.uri) ? `You ${full(plays.get(song.uri)!)}×` : ''}</span>{/if}
                    <span class="d">{#if mine.known && canKeep(song.uri)}{@render keeper(song, 'Liked Songs', 16)}{/if}{@render adder(song)}{#if has('length')}{clock(song.durationMs)}{/if}</span>
                  </div>
                </li>
              {/each}
            </ol>
          {/each}
          {#if found && !found.length}<p class="calm" role="status">Nothing in here called “{find.trim()}”.</p>{/if}
          {#if maker && !found}<div class="besides"><MoreBy {spotify} artist={maker} not={uri} onartist={(uri, name) => onartist?.(uri, name)} onrecord={onrecord!} /></div>{/if}
        </div>
      {/if}
      {#if several}
        <div class="picked" role="toolbar" aria-label="The songs you picked">
          <span role="status">{picked.size === 1 ? '1 song' : `${picked.size} songs`}</span>
          <button type="button" onclick={() => queuePicked(true)}>Play next</button>
          <button type="button" onclick={() => queuePicked()}>Add to queue</button>
          <button type="button" bind:this={toList} onclick={chooseList} aria-haspopup="menu" aria-expanded={!!lists}>Add to playlist…</button>
          {#if album?.editable}<button type="button" onclick={() => takeOut(pickedSongs())} title="Take {picked.size === 1 ? 'it' : 'them'} out of this playlist (Delete)">Remove</button>{/if}
          <button class="off" type="button" onclick={unpick} aria-label="Let go of them" title="Let go of them (Esc)"><Icon name="x" size={14} /></button>
        </div>
        {#if lists}
          <div use:onPage><Menu title="Add {picked.size === 1 ? 'it' : 'them'} to…" entries={lists} anchor={toList ?? null} find="Find one, or name a new one" make={inNew} empty="Name one to make it" onclose={() => (lists = null)} /></div>
        {/if}
      {/if}
    {:else if failed}
      <p class="calm">Couldn't read this {what} just now. <button class="again" type="button" onclick={again}>Try again</button></p>
    {:else}
      <!-- (where the songs will be, while Spotify is asked) -->
      <div class="wait" class:list={isList} role="status" aria-label="Taking the record out…">
        {#if isList}<span class="top"></span>{/if}
        {#each { length: isList || variant === 'sleeve' ? 12 : 8 } as _, i (i)}<span class="soon" style:--i={i}>{#if isList}<i class="pic"></i>{/if}<span class="bar" style:width="{(isList ? 46 : 62) - ((i * 23) % 31)}%"></span></span>{/each}
      </div>
    {/if}
  </div>
</section>

<style>
  .drop {
    /* its own cover, blurred (lib/room.svelte.ts gives it, already blurred, so it costs nothing to draw), under the
       panel's colour: seen round the sleeve, gone where the songs are read */
    --art: 252px;
    --wall: linear-gradient(90deg, color-mix(in srgb, var(--nib-panel) 55%, transparent) 0, color-mix(in srgb, var(--nib-panel) 78%, transparent) calc(var(--art) * 0.7), var(--nib-panel) calc(var(--art) * 1.3));
    position: relative;
    isolation: isolate;
    display: grid;
    grid-template: 'slv head' auto 'slv songs' minmax(0, 1fr) / var(--art) minmax(0, 1fr);
    column-gap: 72px;
    /* no taller than the view (src/twod/drop.ts works it out; less the margins): the songs shrink to fit and scroll
       inside, with their own scrollbar */
    max-height: calc(var(--nib-drop-max, 100000px) - 40px);
    margin: 18px 2px 22px;
    padding: 30px 32px 26px 30px;
    border-radius: 20px;
    background:
      var(--wall),
      var(--nib-page-cover, none) center / cover no-repeat,
      var(--nib-panel);
    color: var(--nib-ink);
    box-shadow:
      inset 0 0 0 1px var(--nib-line),
      0 34px 60px -30px color-mix(in srgb, var(--nib-shadow) 85%, transparent);
    font: 14px/1.45 'Manrope', system-ui, sans-serif;
    text-align: left;
    animation: unfold 380ms cubic-bezier(0.16, 1, 0.3, 1);
    transform-origin: var(--nib-notch, 50%) top;
    box-sizing: border-box;
  }
  .drop *,
  .drop *::before {
    box-sizing: border-box;
  }
  /* the notch, pointing up at the card */
  .drop::before {
    content: '';
    position: absolute;
    top: -9px;
    left: calc(var(--nib-notch, 50%) - 10px);
    width: 20px;
    height: 20px;
    background: var(--nib-panel);
    box-shadow: inset 1px 1px 0 var(--nib-line);
    transform: rotate(45deg);
    /* (only the half that stands out of the box) */
    clip-path: polygon(0 0, 100% 0, 0 100%);
    border-radius: 3px 0 0 0;
  }
  @keyframes unfold {
    from {
      opacity: 0;
      transform: translateY(-18px) scale(0.975);
    }
    /* (solid early on, so the covers sliding away under it don't show through) */
    30% {
      opacity: 1;
    }
  }
  @keyframes rise {
    from {
      opacity: 0;
    }
  }
  .x {
    position: absolute;
    top: 16px;
    right: 16px;
    z-index: 2;
    width: 36px;
    height: 36px;
    border-radius: var(--sk-btn-r, 50%);
    corner-shape: var(--sk-btn-c, round);
    border: 0;
    background: var(--nib-glass);
    color: var(--nib-ink);
    display: grid;
    place-items: center;
    cursor: pointer;
    transition: transform 0.3s cubic-bezier(0.3, 1.5, 0.5, 1);
  }
  .x:hover {
    background: var(--nib-glass2);
    transform: rotate(90deg);
  }
  /* the album or playlist before and after: one button in two halves, for they're one thing */
  .pair {
    position: absolute;
    top: 16px;
    right: 60px;
    z-index: 2;
    display: flex;
    overflow: clip;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    background: var(--nib-glass);
  }
  .flip {
    display: grid;
    place-items: center;
    width: 38px;
    height: 36px;
    border: 0;
    background: none;
    color: var(--nib-ink);
    cursor: pointer;
  }
  .flip.next {
    box-shadow: inset 1px 0 0 var(--nib-line);
  }
  .flip:hover {
    background: var(--nib-glass2);
  }
  .flip:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: -3px;
    border-radius: inherit;
  }
  .flip :global(svg) {
    transition: translate 0.25s cubic-bezier(0.3, 1.5, 0.5, 1);
  }
  .flip:hover :global(svg) {
    translate: -2px 0;
  }
  .flip.next:hover :global(svg) {
    translate: 2px 0;
  }
  .flip:disabled {
    background: none;
    cursor: default;
  }
  .flip:disabled :global(svg) {
    opacity: 0.3;
    translate: none;
  }
  /* opened from an artist's discography: laid over it, so no notch and nothing unfolding */
  .drop.nested {
    animation: none;
  }
  .drop.nested::before {
    display: none;
  }
  /* (no record beside the cover: the songs come closer) */
  .drop.bare:not(.sleeve) {
    column-gap: 44px;
  }
  .slv {
    grid-area: slv;
    align-self: start;
    --out: 0.2;
  }
  /* (of the sleeve, not of the whole: a :hover on that had every row's style worked out anew as the mouse came and
     went, 10 ms each time) */
  .slv:hover {
    --out: 0.25;
  }
  header {
    grid-area: head;
    min-width: 0;
    margin-bottom: 20px;
    padding-right: 48px;
  }
  h3 {
    font: var(--sk-weight, 500) calc(clamp(28px, 3.2vw, 46px) * var(--fit, 1)) / 1.05 var(--nib-display, 'Fraunces'), serif;
    letter-spacing: -0.02em;
    text-wrap: balance;
    overflow-wrap: anywhere;
    /* (a very long name: three lines at most) */
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    overflow: hidden;
    /* (room for a capital Å's ring above the first line, and a g's tail under the last: the box trims both) */
    padding: 0.14em 0 0.13em;
    margin: -0.14em 0 -0.01em;
  }
  .by {
    margin: 6px 0 0;
    font-size: 17px;
    font-weight: 600;
  }
  .meta {
    margin: 4px 0 0;
    color: var(--nib-muted);
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }
  /* (where it's one line whatever's in it: the buttons under it don't move as it comes) */
  .more {
    display: none;
  }
  @container nib-drop (min-width: 1100px) {
    .drop:not(.sleeve) .more {
      display: inline;
    }
  }
  .twice {
    margin: 0;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    text-decoration: underline color-mix(in srgb, currentColor 45%, transparent);
    text-underline-offset: 3px;
  }
  .twice:is(:hover, [aria-pressed='true']) {
    color: var(--nib-ink);
    text-decoration-color: currentColor;
  }
  .twice[aria-pressed='true'] {
    font-weight: 700;
  }
  .twice:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 3px;
    border-radius: 3px;
  }
  /* the name opens the record's own page */
  .title {
    color: inherit;
    text-decoration: underline transparent;
    text-decoration-thickness: 1.5px;
    text-underline-offset: 0.14em;
    transition: text-decoration-color 0.18s;
  }
  .title:hover {
    text-decoration-color: currentColor;
  }
  .title:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 3px;
    border-radius: 4px;
  }
  /* (its box cut the ring down to a stroke at the end) */
  h3:has(> .title:focus-visible) {
    overflow: clip;
    overflow-clip-margin: 6px;
  }
  .acts {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 18px;
  }
  .acts button {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 42px;
    border: 0;
    border-radius: 999px;
    padding: 0 20px;
    font: 700 14px 'Manrope', sans-serif;
    cursor: pointer;
    transition: transform 0.2s cubic-bezier(0.3, 1.5, 0.5, 1);
  }
  .acts button:hover {
    transform: scale(1.04);
  }
  .acts button:active {
    transform: scale(0.97);
  }
  button:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 2px;
  }
  .goon i {
    flex: none;
    width: 8px;
    height: 10px;
    background: var(--nib-brass);
    clip-path: polygon(0 0, 100% 50%, 0 100%);
  }
  .pri {
    background: var(--nib-brass);
    color: var(--nib-on-brass);
  }
  .find {
    display: flex;
    align-items: center;
    gap: 8px;
    /* (beside the buttons for as long as there's 150px for it) */
    box-sizing: border-box;
    flex: 1 1 150px;
    min-width: 150px;
    max-width: 282px;
    height: 42px;
    margin-left: auto;
    padding: 0 8px 0 14px;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    background: var(--nib-glass);
    color: var(--nib-muted);
    cursor: text;
  }
  .find:focus-within {
    color: var(--nib-ink);
    box-shadow: inset 0 0 0 2px var(--nib-brass);
  }
  .find input {
    flex: 1;
    min-width: 0;
    padding: 0;
    border: 0;
    outline: none;
    background: none;
    color: var(--nib-ink);
    font: 500 14px 'Manrope', sans-serif;
  }
  .find input::placeholder {
    color: var(--nib-muted);
  }
  .acts .find button {
    display: grid;
    place-items: center;
    width: 26px;
    min-height: 26px;
    padding: 0;
    background: none;
    color: inherit;
  }
  .ghost {
    background: var(--nib-glass);
    color: var(--nib-ink);
  }
  /* Shuffle, as the player has it: the bare icon, and on, the accent and a dot under it */
  .drop .acts > :is(.mix.mix, .keep.keep) {
    position: relative;
    justify-content: center;
    width: 42px;
    padding: 0;
    background: none;
    color: var(--nib-muted);
  }
  .drop .acts > :is(.mix.mix, .keep.keep):hover {
    background: var(--nib-glass);
    color: var(--nib-ink);
  }
  .drop .acts > .mix.mix.on {
    color: var(--nib-brass);
  }
  .mix.on::after {
    content: '';
    position: absolute;
    bottom: 5px;
    left: 50%;
    width: 4px;
    height: 4px;
    margin-left: -2px;
    border-radius: 50%;
    background: currentColor;
  }
  /* (Spotify doesn't allow it for what's playing: pressed, it says so) */
  .mix.cant {
    opacity: 0.45;
  }
  .ghost:hover {
    background: var(--nib-glass2);
  }
  /* (the way to Spotify's own page: there, but quiet) */
  .body {
    grid-area: songs;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    container-type: inline-size;
  }
  /* the songs flow down in columns, iTunes-style; a disc never splits across a column where it can help it */
  /* (no overscroll-behavior: with nothing to scroll inside, it would swallow the wheel and the page wouldn't move) */
  .songs {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
  }
  /* more below: the last of it fades, until you're down there (where all of it fits there's nothing to scroll, so nothing fades) */
  @property --more {
    syntax: '<length>';
    inherits: false;
    initial-value: 0px;
  }
  .songs:not(.table) {
    -webkit-mask: linear-gradient(currentColor calc(100% - var(--more)), transparent);
    mask: linear-gradient(currentColor calc(100% - var(--more)), transparent);
    animation: more linear both;
    animation-timeline: scroll(self);
    animation-range: calc(100% - 60px) 100%;
  }
  @keyframes more {
    from {
      --more: var(--fades, 56px);
    }
    to {
      --more: 0px;
    }
  }
  /* (the heading of what's under the songs can be read) */
  .drop:not(.sleeve) .songs.onward {
    --fades: 20px;
  }
  /* (the columns are the record's own, not the box's that scrolls: that one is only so tall, and what didn't fit in it went on in
     more columns past its side, where nobody could get to it) */
  .songs:not(.table) .disc {
    columns: 2 300px;
    column-gap: 32px;
  }
  /* (a wide window: two still, a little larger, with more told of each song between its name and its length) */
  @container (min-width: 1240px) {
    .songs:not(.table) {
      font-size: 15px;
    }
    .songs:not(.table, .long) .disc {
      column-gap: 64px;
    }
  }
  /* a long list reads row by row (left to right, then down), so scrolling keeps its order */
  .songs.long .disc {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(max(300px, 34%), 1fr));
    column-gap: 32px;
  }
  .songs.long .dh {
    grid-column: 1 / -1;
  }
  /* a record of several discs: a column for each, side by side (a third under the first) */
  @container (min-width: 640px) {
    .songs.discs {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      align-content: start;
      column-gap: 32px;
    }
    .songs.discs .disc {
      display: block;
      columns: auto;
    }
  }
  @container (min-width: 1240px) {
    .songs.discs {
      column-gap: 64px;
    }
  }
  /* just added to the open playlist */
  .song.new {
    animation: new 2.6s ease-out;
  }
  @keyframes new {
    0%,
    35% {
      background: color-mix(in srgb, var(--nib-brass) 26%, transparent);
    }
  }
  /* (the songs fade in where they stand, all as one: one after another, there was a gap down the list until they all had) */
  .rise {
    animation: rise 200ms ease-out both;
  }
  /* (flipped to, twod/drop.ts: the whole of it comes in already, its songs with it) */
  :global(.flipped) .rise {
    animation: none;
  }
  /* (out of the bars that stood there, all at once: from nothing, one after another, it blinked) */
  :is(li, p).came {
    animation: come 260ms ease-out;
  }
  @keyframes come {
    from {
      opacity: 0.3;
    }
  }
  .disc {
    margin: 0 0 10px;
    padding: 0;
    list-style: none;
  }
  .dh {
    break-after: avoid;
    margin: 2px 0 4px;
    padding: 0 12px;
    font: var(--sk-slant, italic) 400 15px var(--sk-aside, var(--nib-display, 'Fraunces')), serif;
    color: var(--nib-brass);
  }
  .song {
    position: relative;
    display: grid;
    /* (what it tells besides stands in columns of their own widths, as many as there are) */
    grid-template-columns: 26px minmax(0, 1fr);
    grid-auto-flow: column;
    grid-auto-columns: auto;
    align-items: center;
    gap: 12px;
    width: 100%;
    min-height: 40px;
    padding: 4px 12px;
    border: 0;
    border-radius: var(--sk-row-r, 10px);
    background: none;
    color: var(--nib-ink);
    font: inherit;
    text-align: left;
    /* (the plain arrow, as Spotify's own rows have) */
    cursor: default;
    break-inside: avoid;
    overflow: hidden;
    /* (pressed twice, its words aren't to be marked) */
    user-select: none;
  }
  /* its number is a play sign under the pointer: pressed once, it plays */
  .song:hover .n:not(.on) {
    font-size: 0;
  }
  .song:hover .n:not(.on)::before {
    content: '';
    display: inline-block;
    width: 10px;
    height: 12px;
    vertical-align: middle;
    background: var(--nib-ink);
    clip-path: polygon(0 0, 100% 50%, 0 100%);
  }
  /* names that open their pages: plain until pointed at, underlined then, as Spotify's */
  .lnk {
    color: inherit;
    text-decoration: none;
    cursor: pointer;
  }
  .lnk:hover,
  .lnk:focus-visible {
    text-decoration: underline;
    text-underline-offset: 0.18em;
  }
  .by .lnk:hover {
    color: var(--nib-brass);
  }
  .song:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: -2px;
  }
  .song:hover {
    background: var(--nib-glass);
  }
  /* picked (⌘ or Shift): to be dragged or queued together */
  .songs .song[aria-pressed='true'] {
    background: color-mix(in srgb, var(--nib-brass) 24%, transparent);
  }
  /* (the quiet text a little nearer the ink, on that tint) */
  .drop .songs .song[aria-pressed='true'] :is(.a, .alb, .d, .n, .pl, .when) {
    color: color-mix(in srgb, var(--nib-muted) 60%, var(--nib-ink));
  }
  /* (…and the playing song's own colour) */
  .songs .song[aria-pressed='true'][aria-current='true'] {
    color: color-mix(in srgb, var(--nib-brass) 30%, var(--nib-ink));
  }
  .picked {
    position: absolute;
    z-index: 3;
    /* (across its lower edge, so it lies on no song) */
    bottom: -20px;
    left: 50%;
    translate: -50% 0;
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 5px 6px 5px 18px;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    background: var(--nib-raised);
    box-shadow:
      0 0 0 1px var(--nib-line),
      0 10px 28px -8px color-mix(in srgb, var(--nib-shade) 55%, transparent);
    color: var(--nib-ink);
    font: 600 13px 'Manrope', sans-serif;
    white-space: nowrap;
    animation: picked 0.16s ease-out;
  }
  .sleeve .picked {
    bottom: 18px;
  }
  /* (there it lies over the songs: the last of them can be scrolled out from under it) */
  .drop.sleeve.picking .songs {
    padding-bottom: 64px;
    /* (and the arrows scroll the song they reach clear of it) */
    scroll-padding-bottom: 72px;
  }
  .picked span {
    margin-right: 10px;
    font-variant-numeric: tabular-nums;
  }
  .picked button {
    min-height: 32px;
    padding: 0 14px;
    border: 0;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  .picked button:hover {
    background: var(--nib-glass2);
  }
  .picked .off {
    display: grid;
    place-items: center;
    width: 32px;
    padding: 0;
    color: var(--nib-muted);
  }
  @keyframes picked {
    from {
      opacity: 0;
    }
  }
  .song[aria-current='true'] {
    background: color-mix(in srgb, var(--nib-brass) 12%, transparent);
    /* (on its own tint: a little nearer the ink, to stand out from it) */
    color: color-mix(in srgb, var(--nib-brass) 72%, var(--nib-ink));
    font-weight: 700;
  }
  /* how far the playing song is, along its row's foot, between its rounded corners */
  .far {
    position: absolute;
    inset: auto 12px 1px;
    border-radius: 1px;
    height: 2px;
    background: var(--nib-brass);
    transform-origin: 0 50%;
    pointer-events: none;
  }
  .n {
    position: relative;
    text-align: right;
    color: var(--nib-muted);
    font-variant-numeric: tabular-nums;
  }
  /* the song you stopped at: ▶ in a ring filled as far as you got in it. Pressed, it goes on from there */
  .goon {
    position: absolute;
    right: -7px;
    top: 50%;
    translate: 0 -50%;
    display: grid;
    place-items: center;
    box-sizing: border-box;
    width: 24px;
    height: 24px;
    padding: 0 0 0 2px;
    border: 0;
    border-radius: 50%;
    background: none;
    cursor: pointer;
  }
  .goon::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: conic-gradient(var(--nib-brass) var(--at), color-mix(in srgb, var(--nib-ink) 18%, transparent) 0);
    -webkit-mask: radial-gradient(closest-side, transparent calc(100% - 2.5px), var(--nib-ink) calc(100% - 2px));
    mask: radial-gradient(closest-side, transparent calc(100% - 2.5px), var(--nib-ink) calc(100% - 2px));
  }
  .goon:hover {
    background: color-mix(in srgb, var(--nib-brass) 18%, transparent);
  }
  /* the number gives way to ▶ */
  .song:is(:hover, :focus-visible) .n:not(.on) {
    color: transparent;
  }
  .song:is(:hover, :focus-visible) .n:not(.on)::after {
    content: '';
    position: absolute;
    right: 0;
    top: 50%;
    width: 11px;
    height: 13px;
    translate: 0 -50%;
    background: var(--nib-ink);
    clip-path: polygon(0 0, 100% 50%, 0 100%);
  }
  .t {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
  }
  /* an album's song: how much it's played, by everyone (a line against the album's most played, and the figure) and by you.
     As much of it as there's room for: the name comes first */
  :is(.known, .all, .mine) {
    display: none;
    color: var(--nib-muted);
    font-size: 12.5px;
    font-weight: 400;
    text-align: right;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  .known {
    /* (a thin line, with some height to point at) */
    height: 20px;
    padding: 8px 0;
    background: color-mix(in srgb, var(--nib-ink) 9%, transparent) content-box;
    border-radius: 2px / 10px;
  }
  .known i {
    display: block;
    height: 100%;
    border-radius: 2px;
    background: color-mix(in srgb, var(--nib-brass) 62%, transparent);
  }
  .e {
    display: inline-grid;
    place-items: center;
    width: 15px;
    height: 15px;
    margin-left: 8px;
    border-radius: 3px;
    background: var(--nib-glass2);
    color: var(--nib-muted);
    font: 700 9.5px/1 'Manrope', sans-serif;
    text-decoration: none;
    vertical-align: 1px;
  }
  .all {
    width: 52px;
  }
  .mine {
    width: 72px;
  }
  .known {
    width: 110px;
  }
  @container (min-width: 860px) {
    .all {
      display: block;
    }
  }
  @container (min-width: 1240px) {
    .known {
      width: clamp(60px, 7cqw, 150px);
    }
    :is(.known, .mine) {
      display: block;
    }
  }
  /* (the sleeve's one column has the room sooner) */
  @container (min-width: 700px) {
    .sleeve .songs:not(.long, .table) :is(.known, .all, .mine) {
      display: block;
    }
  }
  /* (discs side by side: the name comes first, and the rest only as each one's own column has the room) */
  .songs.discs .disc {
    container: nib-disc / inline-size;
  }
  .drop .songs.discs .disc :is(.known, .all, .mine) {
    display: none;
  }
  @container nib-disc (min-width: 380px) {
    .drop .songs.discs .disc .all {
      display: block;
    }
  }
  @container nib-disc (min-width: 480px) {
    .drop .songs.discs .disc .mine {
      display: block;
    }
  }
  @container nib-disc (min-width: 660px) {
    .drop .songs.discs .disc .known {
      display: block;
    }
  }
  /* a playlist song's artist, after its name */
  .a {
    margin-left: 8px;
    color: var(--nib-muted);
    font-size: 12px;
    font-weight: 400;
  }
  /* (many of them: on a line of their own under the name, or two, so every one is there) */
  .t.crew {
    padding: 3px 0;
    white-space: normal;
    text-wrap: pretty;
  }
  .crew .a {
    display: block;
    margin: 1px 0 0;
    line-height: 1.4;
  }
  .d {
    color: var(--nib-muted);
    font-size: 12.5px;
    font-variant-numeric: tabular-nums;
  }
  /* into the queue, and into the library (✓ once it's there), beside the length, under the hand */
  .song .d {
    display: inline-flex;
    align-items: center;
    justify-content: flex-end;
    gap: 6px;
  }
  .q,
  .d .keep {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    padding: 0;
    border: 0;
    border-radius: var(--sk-btn-r, 50%);
    corner-shape: var(--sk-btn-c, round);
    background: none;
    color: var(--nib-muted);
    opacity: 0;
    cursor: pointer;
    transition:
      opacity 120ms,
      background 120ms;
  }
  .song:is(:hover, :focus-within) :is(.q, .keep),
  .q.done,
  .keep.on {
    opacity: 1;
  }
  :is(.q, .d .keep):hover {
    background: var(--nib-glass2);
    color: var(--nib-ink);
  }
  .q.done,
  .drop .keep.on {
    color: var(--nib-brass);
  }
  /* the other records of its artist, under the songs. In the drop-down only their heading counts for its height: it says
     there's more, and the rest is scrolled to */
  .besides {
    grid-column: 1 / -1;
    padding: 18px 12px 8px;
  }
  /* (in line with what's said over it) */
  .songs.alone {
    margin-left: -12px;
  }
  .drop:not(.sleeve) .songs:not(.table) .besides {
    height: 58px;
  }
  /* a playlist, as Spotify lays one out: a row of headings that stays put, then one song to a row in columns.
     Narrow, Album and Date added step aside. */
  .songs.table {
    position: relative;
    container-type: inline-size;
  }
  /* your plays: right-aligned figures, as Spotify's album pages count them */
  .pl {
    text-align: right;
    color: var(--nib-muted);
    font-size: 13px;
    font-weight: 400;
    font-variant-numeric: tabular-nums;
  }
  .th,
  .table .song {
    display: flex;
    gap: 16px;
    align-items: center;
  }
  /* (each its own width, so whichever are left out or step aside, the others share the room) */
  :is(.th, .table .song) > span {
    flex: 4 1 0;
    min-width: 0;
  }
  :is(.th, .table .song) > .n {
    flex: 0 0 34px;
  }
  :is(.th, .table .song) > .alb {
    flex-grow: 3;
  }
  :is(.th, .table .song) > .when {
    flex-grow: 1.7;
  }
  :is(.th, .table .song) > :is(.st, .pl, .d) {
    flex: 0 0 var(--w, 84px);
  }
  .table .d {
    --w: 112px;
  }
  .st {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 14px;
    color: var(--nib-muted);
    font-size: 13px;
    font-weight: 400;
  }
  .st .all {
    display: block;
  }
  /* (the bar without its figure: it has the figure's room) */
  .st .known:only-child {
    display: block;
    flex: 1;
    width: auto;
  }
  .th {
    position: sticky;
    top: 0;
    z-index: 1;
    padding: 6px 12px 10px;
    margin-bottom: 6px;
    background: var(--nib-panel);
    border-bottom: 1px solid var(--nib-line);
    color: var(--nib-muted);
    font: 600 12.5px 'Manrope', sans-serif;
  }
  /* (its buttons reach a little past their words) */
  .th > span {
    overflow: visible;
  }
  .th .d {
    display: flex;
    justify-content: flex-end;
  }
  .col {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    margin: -6px -8px;
    padding: 6px 8px;
    border: 0;
    border-radius: var(--sk-row-r, 6px);
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    white-space: nowrap;
  }
  .col:is(:hover, .on) {
    color: var(--nib-ink);
  }
  .way {
    border: 4px solid transparent;
    border-top: 0;
    border-bottom: 5px solid var(--nib-brass);
  }
  .way.down {
    rotate: 180deg;
  }
  /* a song dragged up or down the list: it dims where it was, and a line says where it goes */
  .held {
    opacity: 0.4;
  }
  .here {
    position: absolute;
    left: 6px;
    right: 6px;
    height: 3px;
    margin-top: -1.5px;
    border-radius: 2px;
    background: var(--nib-brass);
    pointer-events: none;
  }
  .rows {
    position: relative;
    margin: 0;
    padding: 0;
    list-style: none;
    box-sizing: border-box;
  }
  /* (moved to with the arrow keys: clear of the headings) */
  .table .song {
    scroll-margin: 52px 0 12px;
  }
  .table .song {
    height: 56px;
    padding: 0 12px;
  }
  .tt {
    display: flex;
    align-items: center;
    gap: 14px;
    min-width: 0;
  }
  .tt :global(.cover),
  .tt .ph {
    flex: none;
    width: 42px;
    height: 42px;
    border-radius: 6px;
    object-fit: cover;
    background: var(--nib-glass2);
  }
  .table .t {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .nm {
    overflow: hidden;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
  }
  .table .nm {
    font-weight: 600;
  }
  .table .a {
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
    font-size: 13px;
  }
  .table .song[aria-current='true'] .a {
    color: var(--nib-muted);
  }
  .alb,
  .when {
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    unicode-bidi: plaintext;
    color: var(--nib-muted);
    font-size: 13px;
    font-weight: 400;
  }
  .table .d {
    text-align: right;
  }
  /* (too narrow for the album beside the date: the date is read whole) */
  @container (min-width: 1040px) {
    .st {
      --w: 190px;
    }
    .st .known {
      display: block;
      flex: 1;
      width: auto;
    }
  }
  /* (the names get what room there is before the rest) */
  @container (max-width: 960px) {
    .table .d {
      --w: 98px;
    }
    .pl {
      --w: 74px;
    }
    :is(.th, .table .song) > .alb {
      flex-grow: 1.8;
    }
    :is(.th, .table .song) > .when {
      flex: 0 0 92px;
    }
  }
  @container (max-width: 820px) {
    .dated.popular .alb {
      display: none;
    }
  }
  @container (max-width: 700px) {
    .dated .alb,
    .st {
      display: none;
    }
    :is(.th, .table .song) > .when {
      flex: 0 0 104px;
    }
  }
  @container (max-width: 560px) {
    :is(.alb, .when, .pl) {
      display: none;
    }
    .table .d {
      --w: 98px;
    }
  }
  /* the playing song's little equaliser (still when paused) */
  .eq {
    display: inline-flex;
    align-items: flex-end;
    gap: 2px;
    height: 12px;
  }
  .eq i {
    width: 3px;
    height: 100%;
    background: var(--nib-brass);
    transform-origin: bottom;
    /* (in steps the three take together: 16 pictures a second, not one for every frame the screen has, for 12 pixels) */
    animation: eq 0.9s steps(15) infinite alternate;
  }
  .eq i:nth-child(2) {
    animation-delay: -0.3s;
  }
  .eq i:nth-child(3) {
    animation-delay: -0.6s;
  }
  .eq.still i {
    animation-play-state: paused;
  }
  @keyframes eq {
    from {
      transform: scaleY(0.25);
    }
  }
  .calm {
    color: var(--nib-muted);
    font: var(--sk-slant, italic) 400 15px var(--sk-aside, var(--nib-display, 'Fraunces')), serif;
  }
  .again {
    margin-left: 6px;
    padding: 6px 14px;
    border: 0;
    border-radius: var(--sk-pill-r, 999px);
    corner-shape: var(--sk-btn-c, round);
    background: var(--nib-glass);
    color: var(--nib-ink);
    font: 600 13px 'Manrope', sans-serif;
    /* (its line is in another type, which the 2D view's own rule has buttons take after) */
    font-family: 'Manrope', sans-serif !important;
    cursor: pointer;
  }
  .again:hover {
    background: var(--nib-glass2);
  }
  .acts button:disabled {
    opacity: 0.45;
    transform: none;
    cursor: default;
  }
  /* (each where a song's row will be, and as tall) */
  .wait {
    --row: 40px;
    max-height: 100%;
    overflow: hidden;
    -webkit-mask: linear-gradient(var(--nib-panel) 35%, transparent);
    mask: linear-gradient(var(--nib-panel) 35%, transparent);
  }
  .drop.sleeve .wait {
    --row: 48px;
  }
  .drop .wait.list {
    --row: 56px;
  }
  .top {
    display: block;
    box-sizing: border-box;
    height: 35px;
    margin-bottom: 6px;
    border-bottom: 1px solid var(--nib-line);
  }
  .soon {
    display: flex;
    align-items: center;
    gap: 14px;
    height: var(--row);
    padding: 0 12px 0 50px;
    animation: breathe 0.9s ease-in-out infinite alternate;
    animation-delay: calc(var(--i) * 90ms);
  }
  .list .soon {
    padding-left: 62px;
  }
  .pic {
    flex: none;
    width: 42px;
    height: 42px;
    border-radius: 6px;
    background: var(--nib-glass2);
  }
  .line {
    display: inline-block;
    height: 9px;
    margin-left: -0.25em;
    border-radius: 5px;
    vertical-align: middle;
    background: var(--nib-glass2);
    animation: breathe 0.9s ease-in-out infinite alternate;
  }
  .bar {
    height: 12px;
    border-radius: 6px;
    background: var(--nib-glass2);
  }
  @keyframes breathe {
    to {
      opacity: 0.35;
    }
  }
  /* the back of a record pulled out: the whole box, the sleeve and its name down the left, the songs the height of
     it on the right */
  .drop.sleeve {
    /* (…and a little more of it under the cover, where the name and the buttons are read) */
    --wall: linear-gradient(180deg, transparent 38%, color-mix(in srgb, var(--nib-panel) 42%, transparent) 60%), linear-gradient(90deg, color-mix(in srgb, var(--nib-panel) 48%, transparent) 0, color-mix(in srgb, var(--nib-panel) 76%, transparent) 22%, var(--nib-panel) 36%);
    grid-template: 'slv songs' auto 'head songs' minmax(0, 1fr) / minmax(260px, 34%) minmax(0, 1fr);
    column-gap: clamp(48px, 6%, 96px);
    height: 100%;
    max-height: none;
    margin: 0;
    padding: 48px 40px 32px 48px;
    --back: 48px;
    border-radius: inherit;
    animation: none;
    box-shadow: inset 0 0 0 1px var(--nib-line);
  }
  .drop.sleeve::before {
    display: none;
  }
  /* (a long name ends before the buttons by the ×) */
  .drop:not(.sleeve) .pair ~ header h3 {
    padding-right: 124px;
  }
  /* (Back's own line above it all) */
  .drop.nested:not(.sleeve) {
    padding-top: 68px;
  }
  .drop.nested.sleeve.sleeve {
    padding-top: 72px;
  }
  .drop.nested:not(.sleeve) .slv ~ header h3 {
    padding-right: 0;
  }
  .drop.sleeve header {
    /* (the name's own room above it, inside what scrolls) */
    margin: 22px 0 0;
    padding: 10px 0 0;
    overflow-y: auto;
  }
  .drop.sleeve .body {
    padding-top: 12px;
  }
  /* (the search under the buttons, as wide as they'd be) */
  .drop.sleeve .find {
    flex: 1 1 100%;
    max-width: 320px;
    margin-left: 0;
  }
  .drop.sleeve .slv {
    /* (never so tall that its name has no room under it) */
    width: min(88%, 48vh);
  }
  /* an album's songs in one column here: there's the height for them */
  .drop.sleeve .songs:not(.table, .long) .disc {
    columns: auto;
  }
  .drop.sleeve .songs:not(.table) .song {
    min-height: 48px;
    font-size: 15px;
  }
  /* (its name stands in a narrow column under the cover: a long one is told whole where there's the height) */
  @media (min-height: 1000px) {
    .drop.sleeve h3 {
      -webkit-line-clamp: 5;
      line-clamp: 5;
    }
  }
  /* (a tall window: everything in it a size up, so an album's songs fill it) */
  @media (min-height: 1100px) {
    @container nib-sleeve (min-width: 1200px) {
      .drop.sleeve {
        grid-template-columns: 38% minmax(0, 1fr);
        padding: 60px 56px 40px 64px;
        --back: 64px;
      }
      .drop.sleeve:not(.single) .slv {
        width: min(100%, 50vh);
      }
      .drop.sleeve h3 {
        font-size: calc(60px * var(--fit, 1));
      }
      .drop.sleeve .by {
        margin-top: 10px;
        font-size: 21px;
      }
      .drop.sleeve .meta {
        margin-top: 8px;
        font-size: 15px;
      }
      .drop.sleeve .acts > button {
        min-height: 46px;
        padding: 0 24px;
        font-size: 16px;
      }
      .drop.sleeve .find {
        height: 46px;
      }
      .drop.sleeve .songs:not(.table, .long) .song {
        /* (an album of a dozen has the height to itself: down to about where the buttons end beside it) */
        min-height: clamp(64px, calc((100vh - 290px) / var(--songs, 99)), 78px);
        grid-template-columns: 34px minmax(0, 1fr);
        font-size: 19px;
      }
      .drop.sleeve .songs:not(.table) .dh {
        font-size: 20px;
      }
    }
  }
  /* a single: the cover large, and beside it, at its middle, the name, the buttons and its one song */
  @container nib-sleeve (min-width: 621px) {
    .drop.sleeve.single {
      --wall: linear-gradient(90deg, color-mix(in srgb, var(--nib-panel) 34%, transparent) 0, color-mix(in srgb, var(--nib-panel) 62%, transparent) 46%, color-mix(in srgb, var(--nib-panel) 84%, transparent) 62%);
      grid-template: 'slv head' minmax(0, 1fr) 'slv songs' minmax(0, 0.8fr) / minmax(0, 48%) minmax(0, 1fr);
    }
    .drop.sleeve.single .slv {
      align-self: center;
      justify-self: center;
      width: min(84%, 66vh);
    }
    .drop.sleeve.single header {
      align-self: end;
      margin: 0;
    }
    .drop.sleeve.single h3 {
      font-size: calc(clamp(34px, 6cqi, 88px) * var(--fit, 1));
    }
    .drop.sleeve.single .by {
      margin-top: 14px;
      font-size: 22px;
    }
    .drop.sleeve.single .meta {
      margin-top: 8px;
      font-size: 15px;
    }
    .drop.sleeve.single .body {
      padding-top: 28px;
      margin-left: -12px;
      max-width: 720px;
    }
  }
  /* a short window: a smaller cover and closer rows, so everything under it fits */
  @media (max-height: 780px) {
    .drop.sleeve {
      padding-top: 32px;
      padding-bottom: 20px;
    }
    .drop.sleeve .slv {
      width: min(88%, 34vh);
    }
    .drop.sleeve header {
      margin-top: 8px;
    }
    .drop.sleeve .acts {
      gap: 8px;
      margin-top: 14px;
    }
    .drop.sleeve .acts > button {
      padding: 0 15px;
    }
  }
  @media (max-width: 900px) {
    .drop {
      /* (the cover's colours end before the songs begin here too) */
      --wall: linear-gradient(90deg, color-mix(in srgb, var(--nib-panel) 55%, transparent) 0, color-mix(in srgb, var(--nib-panel) 78%, transparent) 110px, var(--nib-panel) 215px);
      grid-template-columns: 150px minmax(0, 1fr);
      column-gap: 40px;
    }
    .drop.sleeve {
      --wall: linear-gradient(90deg, color-mix(in srgb, var(--nib-panel) 48%, transparent) 0, color-mix(in srgb, var(--nib-panel) 76%, transparent) 150px, var(--nib-panel) 265px);
      grid-template-columns: 200px minmax(0, 1fr);
      padding: 28px 24px;
    }
    /* (the headings under the ×, not behind it) */
    .drop.sleeve .body {
      padding-top: 30px;
    }
  }
  /* a large screen: a larger cover, which there was only an empty column under */
  @container nib-drop (min-width: 1500px) {
    .drop:not(.sleeve) {
      --art: 340px;
      column-gap: 92px;
    }
  }
  @container nib-drop (min-width: 2000px) {
    .drop:not(.sleeve) {
      --art: 440px;
      column-gap: 104px;
    }
  }
  /* little room (a small window, or the side panel open; the room is the drop-down's own, src/theme/nibify.css): the
     cover and the name above, the songs under both, the whole width theirs */
  @container nib-drop (max-width: 720px) {
    .drop:not(.sleeve) {
      --wall: linear-gradient(180deg, transparent 0, transparent 60px, var(--nib-panel) 185px),
        linear-gradient(90deg, color-mix(in srgb, var(--nib-panel) 55%, transparent) 0, color-mix(in srgb, var(--nib-panel) 78%, transparent) 110px, var(--nib-panel) 230px);
      grid-template: 'slv head' auto 'songs songs' minmax(0, 1fr) / 140px minmax(0, 1fr);
      column-gap: 40px;
      padding: 26px 22px 20px;
    }
    .drop:not(.sleeve) header {
      padding-right: 0;
    }
    .drop:not(.sleeve) .slv ~ header h3 {
      padding-right: 48px;
    }
    /* (no room for them beside the name: the arrow keys do it) */
    .pair {
      display: none;
    }
    .drop:not(.sleeve) .find {
      flex: 1 1 210px;
      margin-left: 0;
    }
  }
  /* (the sleeve too, a little later: it has the height for its cover beside the songs) */
  @container nib-sleeve (max-width: 620px) {
    .drop.sleeve {
      --wall: linear-gradient(180deg, transparent 0, transparent 70px, var(--nib-panel) 195px),
        linear-gradient(90deg, color-mix(in srgb, var(--nib-panel) 48%, transparent) 0, color-mix(in srgb, var(--nib-panel) 76%, transparent) 120px, var(--nib-panel) 240px);
      grid-template: 'slv head' auto 'songs songs' minmax(0, 1fr) / 150px minmax(0, 1fr);
      column-gap: 40px;
    }
    .drop.sleeve .slv {
      width: 100%;
    }
    .drop.sleeve header {
      margin: 0 0 6px;
    }
    .drop.sleeve h3 {
      padding-right: 48px;
    }
    .pair {
      display: none;
    }
    .drop.sleeve .find {
      flex: 1 1 210px;
    }
    .drop.sleeve .body {
      padding-top: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .drop,
    .rise,
    :is(li, p).came,
    .line,
    .soon,
    .eq i {
      animation: none;
    }
    .x,
    .acts button,
    .song[aria-current='true']::after {
      transition: none;
    }
  }
  .slv.goes {
    position: relative;
    cursor: zoom-in;
    border-radius: 6px;
    transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1);
  }
  .slv.goes:hover {
    transform: translateY(-3px);
  }
  .slv.own {
    cursor: pointer;
  }
  .edits {
    position: absolute;
    inset: 0;
    z-index: 3;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 8px;
    /* fixed colour: over a cover, as Spotify's own is */
    background: rgba(0, 0, 0, 0.55);
    color: white;
    font-weight: 600;
    opacity: 0;
    transition: opacity 0.15s;
    pointer-events: none;
  }
  .slv:is(:hover, :focus-visible) > .edits,
  .edits.editing {
    opacity: 1;
  }
  .slv.goes:active {
    transform: scale(0.985);
  }
  .slv.goes:focus-visible {
    outline: 2px solid var(--nib-brass);
    outline-offset: 4px;
  }
  @media (prefers-reduced-motion: reduce) {
    .slv.goes {
      transition: none;
    }
  }
</style>
