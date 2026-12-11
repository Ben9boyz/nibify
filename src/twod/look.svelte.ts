// Tune the room → 2D covers, on the page: how many covers to a row (data-nib-per-row and --nib-per-row on the root;
// nothing for compact's own "as many as fit") and where their names go (data-nib-labels). The look is nibify.css's.
import { settings } from '../lib/settings.svelte';

export function startGridLook(): () => void {
  const root = document.documentElement;
  const stop = $effect.root(() => {
    $effect(() => {
      const n = settings.perRow;
      if (n) {
        root.dataset.nibPerRow = String(n);
        root.style.setProperty('--nib-per-row', String(n));
      } else {
        delete root.dataset.nibPerRow;
        root.style.removeProperty('--nib-per-row');
      }
    });
    $effect(() => {
      root.dataset.nibLabels = settings.labels;
    });
  });
  return () => {
    stop();
    delete root.dataset.nibPerRow;
    delete root.dataset.nibLabels;
    root.style.removeProperty('--nib-per-row');
  };
}
