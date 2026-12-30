// nibify's lettering (theme/fonts.css, bundled as data URLs): its own two from the start, and a theme's once that theme is on.
// All of them together are half of nibify, and Spotify had to read through every one as it started.
const OWN = ['Fraunces', 'Manrope'];

interface Face {
  family: string;
  css: string;
}
export const facesOf = (css: string): Face[] =>
  [...css.matchAll(/@font-face\s*\{[^}]*\}/g)].map(([face]) => ({ css: face, family: face.match(/font-family:\s*['"]?([^'";]+)/)?.[1]?.trim() ?? '' }));

/** Has the fonts named in this on the page too: for the themes' lettering, shown side by side in Settings. */
export let askLetters: (fonts: string) => void = () => {};

/** Puts them on the page, and a theme's as skins.css asks for them (its `--nib-display` and `--sk-name`). */
export function startLettering(css: string, root = document.documentElement): () => void {
  let left = facesOf(css);
  const added: HTMLStyleElement[] = [];
  const add = (want: (family: string) => boolean) => {
    const now = left.filter((f) => want(f.family));
    if (!now.length) return;
    left = left.filter((f) => !now.includes(f));
    const style = document.createElement('style');
    style.className = 'nibify-fonts';
    style.textContent = now.map((f) => f.css).join('\n');
    document.head.appendChild(style);
    added.push(style);
  };
  add((f) => OWN.includes(f));
  const look = () => {
    if (!root.dataset.nibScene && root.dataset.nibMade === undefined) return;
    const says = getComputedStyle(root);
    const asked = says.getPropertyValue('--nib-display') + says.getPropertyValue('--sk-name');
    add((f) => asked.includes(f));
  };
  look();
  const watch = new MutationObserver(look);
  watch.observe(root, { attributes: true, attributeFilter: ['data-nib-scene', 'data-nib-made'] });
  askLetters = (fonts) => add((f) => fonts.includes(f));
  return () => {
    askLetters = () => {};
    watch.disconnect();
    added.forEach((s) => s.remove());
  };
}
