// The Nibify extension, loaded by Spicetify on every page.
import { every } from './lib/beat';
import { startLettering } from './lib/lettering';
import fonts from './theme/fonts.css?inline';
import { homeChanged, ownHome, VIEW_PATHS as OWN_VIEWS } from './home';
import { startRoom } from './lib/room.svelte';
import { startVines } from './lib/vinesOn.svelte';
import { startAhead } from './lib/ahead';
import { startFreezes } from './lib/freezes';
import { startNamesAtOnce } from './lib/namesAtOnce';
import { startSongTimes } from './lib/songTimes';
import { dressCards } from './twod/cards';
import { startArrows } from './twod/arrows';
import { startDrags } from './twod/drag';
import { startArtistTops } from './twod/artistTop';
import { startLinks } from './lib/links';
import { startDrops } from './twod/drop';
import { startArrivals } from './lib/arrive';
import { startPageRooms } from './lib/pageRoom';
import { startLegible } from './lib/legible';
import { startMenus } from './lib/menus';
import { startPageReport } from './lib/pagereport';
import { startWholeReport } from './lib/devreport';
import { startSearchDrop } from './lib/searchDrop';
import { startLagReport } from './lib/lag';
import { startMarks } from './lib/marks';
import { startUndo } from './lib/undo';
import { startQueueDrop } from './lib/queueDrop';
import { startPlaces } from './lib/putBack';
import { startLeftOff } from './lib/leftOff';
import { onRounds, roundOf, startRounds } from './lib/round';
import { startShuffleMemory } from './lib/shuffleMemory.svelte';
import { playRecord } from './lib/playRecord';
import { startVinylSound } from './lib/vinylSound';
import { startHeard } from './lib/heard.svelte';
import { startPictures } from './lib/pictures';
import { startSets } from './lib/sets';
import { openFullScreen, startFullScreen } from './lib/fullscreen';
import { startSleep } from './lib/sleep.svelte';
import { startLocks, startSheet, whenLocked } from './lib/lock.svelte';
import { letFriendsShow, panelReport } from './spotify/panel';
import { toast } from './lib/pagereport';
import { startAutoMore } from './twod/more';
import { startGridLook } from './twod/look.svelte';
import { settings } from './lib/settings.svelte';
import { startPlayerMode } from './playerMode.svelte';
import { startDrawnSlowly } from './lib/drawnSlowly';
import { startLibrary } from './library.svelte';
import { startSetup } from './lib/setup.svelte';
import { startNiben } from './lib/niben.svelte';
import { startUpdates } from './lib/update.svelte';
import { startSettingsButton } from './settingsButton';
import { startLeavingBigView } from './lib/film';
import { startTopBar } from './topBar';
import { createSpicetifyAdapter, spicetifyReady } from './spotify/spicetify';

function whenReady(start: () => void) {
  if (spicetifyReady()) start();
  else setTimeout(() => whenReady(start), 200);
}

/** Starts one part of nibify; should it fail on this Spotify, the rest still start (the sidebar and the locks never go
 *  with it), and a note says which part failed. */
const failed: string[] = [];
function part(name: string, start: () => void): void {
  try {
    start();
  } catch (e) {
    failed.push(name);
    console.error(`nibify: ${name} failed to start`, e);
  }
}

whenReady(() => {
  const spotify = createSpicetifyAdapter();
  // Home opens the 2D view
  ownHome(spotify);
  homeChanged(spotify);

  // The sidebar, in Spotify's right panel, the same in 2D and 3D. The theme hides the bottom bar and the library.
  // nibify's type (Fraunces, Manrope), bundled in as data URLs.
  startLettering(fonts);

  document.body.classList.add('nibify');
  // the room takes the playing cover's colour, or the clock's (#6)
  part('room', () => startRoom(spotify));
  // Forest's branches round the player
  part('branches', () => startVines());
  // and the next song's cover is read while this one plays
  part('next cover', () => startAhead(spotify));
  part('names at once', () => startNamesAtOnce(spotify));
  part('song times', () => startSongTimes(spotify));
  part('freezes', () => startFreezes(spotify));
  // what nibify.css once asked with :has(…), marked on the elements instead (marks.ts)
  part('Spotify’s own names', () => startSets());
  part('marks', () => startMarks());
  part('pictures', () => startPictures());
  part('undo', () => startUndo(spotify));
  part('Shuffle as each record had it', () => startShuffleMemory(spotify));
  part('dropped on the player', () => startQueueDrop(spotify));
  part('playlists put back', () => startPlaces((uris) => spotify.rememberPlaces(uris)));
  // a record's own sound over the music, when Settings says so
  part('vinyl sound', () => startVinylSound(spotify));
  // the records in fewer steps where no graphics card draws them
  part('Records drawn slowly', () => startDrawnSlowly());
  // Spotify's library on the left, iTunes-style, when Settings says so (#15)
  part('library', () => startLibrary(spotify));
  // the 2D view's album cards: tilted, the playing one marked (#8); looked at again as the song changes
  const playingUris = () => {
    const now = spotify.nowPlaying();
    return [now.track?.album.uri, now.contextUri];
  };
  let rounds = 0;
  const cards = dressCards({
    playing: playingUris,
    on: () => !spotify.nowPlaying().paused,
    pause: () => spotify.togglePlay(),
    play: (uri) => playRecord(spotify, uri),
    round: (uri) => (settings.coverLine ? roundOf(uri) : null),
    rev: () => rounds,
  });
  const lined = () => (rounds++, cards.refresh());
  onRounds(lined);
  spotify.onSongChange(() => cards.refresh());
  spotify.onPlayPause(() => cards.refresh());
  every(() => cards.refresh(), 1000);
  // a click on an album card opens its songs under its row (#9)
  part('2D drop-down', () => startDrops(spotify));
  part('dragged covers', () => startDrags(spotify));
  // links to albums, playlists and artists, wherever they are, into nibify (Settings → Home)
  part('links', () => startLinks(spotify));
  // the top of an artist's discography, on the 2D view's page for it
  part('artist’s top', () => startArtistTops(spotify));
  part('arrow keys', () => startArrows());
  // Spotify's album, playlist and artist pages wear their own picture's room
  part('page rooms', () => startPageRooms(spotify));
  // and any page of Spotify's comes up softly, as an artist's discography does
  part('pages coming in', () => startArrivals(spotify));
  // every Spotify page readable on the room (its white text inked on a light one), and Spotify's coloured header
  // washes cleared: found by what they are, as the owner's Spotify lacks the class names themes know
  part('readable pages', () => {
    startLegible({ ownView: () => Object.values(OWN_VIEWS).some((p) => spotify.location().startsWith(p)) });
  });
  part('page report', () => startPageReport(spotify));
  // while nibify is being made: a Report button at the top copies the whole window as it is now (devreport.ts)
  part('whole report', () => startWholeReport(spotify));
  // and a Lag button beside it: 30 seconds of how smoothly the window draws, and what nibify's parts cost (lag.ts)
  part('lag report', () => startLagReport(spotify));
  // Spotify's drop-downs in the room's colours, or the open page's own
  part('drop-downs', () => startMenus());
  // and what drops down under the search, on a solid sheet
  part('search drop-down', () => startSearchDrop());
  // how many covers to a row, and where their names go (Settings → 2D covers)
  part('2D covers', () => startGridLook(lined));
  // the long grids load on as you scroll, no Show more to press
  part('2D more', () => startAutoMore());
  // the player: Spotify's bottom bar and Now Playing panel, made nibify's
  startPlayerMode(spotify);
  // nibify's full-screen turntable, with the words (#10): from the sidebar's record, ⤢ and lyrics, and Spotify's own
  // full-screen buttons
  part('full screen', () => startFullScreen(spotify));
  part('locks', () => startLocks(spotify));
  part('sleep timer', () => startSleep(spotify));
  part('where you left off', () => startLeftOff(spotify));
  part('the line round covers', () => startRounds(spotify));
  part('songs heard', () => startHeard(spotify));
  // locking an album opens the full-screen turntable, unless Settings says it stays
  whenLocked(() => settings.lockFullScreen && openFullScreen());
  part('start question', () => startSheet());
  // Spotify's Friend Activity shows in the right panel when its button is pressed: the sidebar steps aside
  // (Option-click on its button copies a report of the right panel, for when it still does nothing)
  part('Friend Activity', () => {
    letFriendsShow({
      report: () => {
        const text = JSON.stringify({ friendsReport: 1, spotify: spotify.version(), dom: panelReport(), spotifySays: spotify.panelReport() }, null, 1);
        spotify.copy(text).then(
          () => toast('nibify: Friend Activity report copied — paste it to Claude (⌘V).'),
          () => {
            console.log(text);
            toast("nibify: the report couldn't be copied. It's in the console (DevTools).");
          },
        );
      },
    });
  });
  // the one ⚙ (the room, 2D and 3D), in Spotify's top bar by the profile
  part('settings button', () => startSettingsButton(spotify));
  part('updates', () => startUpdates());
  // what's kept on niben.no too, for who has logged in (Settings → Cloud sync)
  part('niben.no', () => startNiben(spotify));
  // what can be changed, step by step, the first time it starts
  part('setup', () => startSetup(spotify));
  part('top bar', () => startTopBar({ spotify }));
  part('back from a music video', () => startLeavingBigView(spotify));
  if (failed.length) toast(`nibify: couldn't start ${failed.join(', ')}. The rest works. Tell Claude.`);
});
