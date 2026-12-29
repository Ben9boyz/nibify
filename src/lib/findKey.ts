// Ctrl+F (⌘F), heard in one place for all that can be searched in. In the owner's Spotify the press never reached nibify (Report
// 19: "not heard"): when only the key's release does, that counts as the press.
type Find = () => boolean;
const finds: Find[] = [];
/** how a release came to count, for the Report */
let late = '';

/** a second key let go of first: F's release says nothing of Ctrl then */
const JUST_MS = 500;
let ctrlUp = -Infinity;
let pressed = false;
/** F was pressed on its own: its release is no Ctrl+F, even with Ctrl down by then */
let plain = false;

const isF = (e: KeyboardEvent) => e.code === 'KeyF' || e.key?.toLowerCase() === 'f';
const isCtrl = (e: KeyboardEvent) => e.key === 'Control' || e.key === 'Meta';
/** those that came last first, until one has a field to give it */
const go = (): boolean => [...finds].reverse().some((f) => f());

function down(e: KeyboardEvent): void {
  if (!isF(e)) return;
  const asked = (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey;
  plain = !asked;
  if (!asked) return;
  pressed = true;
  late = '';
  if (!go()) return;
  e.preventDefault();
  e.stopImmediatePropagation();
}
function up(e: KeyboardEvent): void {
  if (isCtrl(e)) ctrlUp = performance.now();
  if (!isF(e)) return;
  const heard = pressed || plain;
  pressed = plain = false;
  if (heard || e.shiftKey || e.altKey || !(e.ctrlKey || e.metaKey || performance.now() - ctrlUp < JUST_MS)) return;
  late = ' (only its release came)';
  go();
}

/** `find` is asked on Ctrl+F: true when it took it. Gives back how to stop */
export function onFind(find: Find): () => void {
  if (!finds.length) {
    window.addEventListener('keydown', down, true);
    window.addEventListener('keyup', up, true);
  }
  finds.push(find);
  return () => {
    finds.splice(finds.indexOf(find), 1);
    if (finds.length) return;
    window.removeEventListener('keydown', down, true);
    window.removeEventListener('keyup', up, true);
  };
}
export const findLate = (): string => late;
