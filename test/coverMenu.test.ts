import { afterEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

// A cover on nibify's Home and Spotify's menu for it: the menu's component is looked for in Spotify's code as it starts, and the
// one found right after an update's restart drew nothing. The covers were inside it, and every playlist was gone.
const code = readFileSync('vendor/spicetify-compact/spicetify/CustomApps/accueil/index.js', 'utf8');
const part = code.slice(code.indexOf('const withMenu ='), code.indexOf('function inMenu('));
interface El {
  type: unknown;
  props: Record<string, (e: unknown) => void>;
}
const cloneElement = (el: El, props: El['props']): El => ({ ...el, props: { ...el.props, ...props } });
const withMenu = new Function('React', `${part}\nreturn withMenu;`)({ cloneElement }) as (uri: string, el: El) => El;
const el: El = { type: 'div', props: {} };

afterEach(() => void (document.body.innerHTML = ''));

it('is itself, in nothing of Spotify’s, and asks for its menu where it was pressed', () => {
  const cover = withMenu('spotify:playlist:a', el);
  expect(cover.type).toBe('div');
  const asked = vi.fn();
  addEventListener('nibify:menu', asked, { once: true });
  const e = { clientX: 30, clientY: 40, preventDefault: vi.fn(), stopPropagation: vi.fn() };
  // (nothing there to show one: the press is left alone)
  cover.props.onContextMenu!(e);
  expect(asked).not.toHaveBeenCalled();
  expect(e.preventDefault).not.toHaveBeenCalled();
  document.body.innerHTML = '<span data-nib-menu-host></span>';
  cover.props.onContextMenu!(e);
  expect((asked.mock.calls[0]![0] as CustomEvent).detail).toEqual({ uri: 'spotify:playlist:a', x: 30, y: 40 });
});

it('and nothing on the page is put in the menu but its own spot', () => {
  expect(code.match(/RC\.RightClickMenu, \{/g)).toHaveLength(1);
  expect(code.match(/\binMenu\(/g)).toHaveLength(2);
});
