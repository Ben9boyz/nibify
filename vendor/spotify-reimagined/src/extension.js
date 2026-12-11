// CD Shelf's companion extension, loaded on every page: the shelf becomes Spotify's home, and the
// now-playing cover in the player bar becomes a disc that spins while music plays. Clicking the
// disc opens its jewel case on the shelf (shift-click keeps Spotify's own behaviour).
// nibify: the disc and its click are gone (#5); Nibify hides the player bar and its sidebar has the record.
import './diagnostics';
import css from './extension.css';
import { getSettings, onSettings } from './settings';

function whenReady(cb) {
  const ok = () => window.Spicetify?.Player?.addEventListener && Spicetify.Platform?.History;
  if (ok()) cb();
  else setTimeout(() => whenReady(cb), 200);
}

whenReady(() => {
  const History = Spicetify.Platform.History;

  const style = document.createElement('style');
  style.id = 'cd-shelf-ext-style';
  style.textContent = css;
  document.head.appendChild(style);

  // Each change can be switched off in the shelf's settings.
  let settings = getSettings();
  const applyClasses = () => {
    document.body.classList.toggle('cds-hide-sidebar', settings.hideSidebar);
  };
  applyClasses();
  onSettings((next) => {
    settings = next;
    applyClasses();
  });

  // nibify: Home is routed by the Nibify extension (src/home.ts), not here, so the two views don't race.

  // nibify: the click on the player bar's disc (open its jewel case on the shelf) and the cds-playing class that
  // turned the disc are removed (#5).
});
