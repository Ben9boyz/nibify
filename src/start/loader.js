// Put before nibify.js and accueil-core.js as they're installed (build.mjs), so "Update nibify" needs no installer: a newer
// nibify that the window has fetched (lib/update.svelte.ts) is run in their place, from this window's own storage. Whatever is
// wrong with it, the installed one runs. Plain and small: it's the one part an update can't change.
// `run(name, installed)`: the installed file's own code is `installed`, not run where a newer one is.
self.nibifyRun ||= ((INSTALLED_AT) => {
  const KEY = 'nibify:new';
  /** begun so often and never once up for STANDS_MS: it isn't tried again */
  const MOST_TRIES = 3;
  const STANDS_MS = 20000;
  const ran = (self.nibifyRan = { by: 'installed', why: '' });
  const installedOnly = (why) => {
    ran.why = why;
    return (_, installed) => installed();
  };
  const note = (v) => (v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY));
  let kept;
  try {
    kept = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!kept) return installedOnly('');
    // (the installer was run since, with that one or a later)
    if (!(kept.at > INSTALLED_AT)) return note(null), installedOnly('');
    if (kept.tries >= MOST_TRIES) return installedOnly(`${kept.build} was given up: it never stayed up`);
    note({ ...kept, tries: (kept.tries || 0) + 1 });
  } catch (e) {
    return installedOnly(String(e));
  }
  setTimeout(() => {
    try {
      const now = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (now?.build === kept.build) note({ ...now, tries: 0 });
    } catch {}
  }, STANDS_MS);
  const read = () =>
    new Promise((done, no) => {
      const asked = indexedDB.open('nibify-new', 1);
      asked.onupgradeneeded = () => asked.result.createObjectStore('files');
      asked.onerror = () => no(asked.error);
      asked.onsuccess = () => {
        const got = asked.result.transaction('files').objectStore('files').get('now');
        got.onerror = () => no(got.error);
        got.onsuccess = () => (asked.result.close(), done(got.result));
      };
    });
  /** its code, as a script of the page's; where the page takes none, by eval. False: neither, and nothing of it has run */
  const begin = (name, code) => {
    self.nibifyBegan = '';
    const whole = `self.nibifyBegan=${JSON.stringify(name)};${code}\n//# sourceURL=${location.origin}/extensions/${name}`;
    const s = document.createElement('script');
    s.textContent = whole;
    document.head.append(s);
    s.remove();
    if (self.nibifyBegan === name) return true;
    try {
      (0, eval)(whole);
    } catch (e) {
      if (self.nibifyBegan === name) throw e;
      ran.why = String(e);
    }
    return self.nibifyBegan === name;
  };
  const ready = read()
    .then((now) => {
      if (now?.build !== kept.build || !['nibify.js', 'accueil-core.js', 'accueil.js', 'user.css'].every((f) => now.files[f])) throw new Error('not whole');
      if (!begin('accueil.js', now.files['accueil.js'])) throw new Error(ran.why || 'this Spotify runs no code but its own');
      const css = document.createElement('style');
      css.className = 'userCSS';
      css.textContent = now.files['user.css'];
      const old = document.querySelector('link.userCSS[href*="user.css"], link[href*="user.css"]');
      if (old) old.replaceWith(css);
      else document.head.append(css);
      ran.by = 'fetched';
      ran.why = '';
      return now.files;
    })
    .catch((e) => {
      ran.why = `${kept.build} couldn't be run: ${e?.message ?? e}`;
      return null;
    })
    .finally(() => (self.nibifyComing = null));
  // (the 2D view waits for it: an old view on a new nibify would be neither)
  self.nibifyComing = ready;
  return (name, installed) =>
    void ready.then((files) => {
      if (files && begin(name, files[name])) return;
      if (files) (ran.by = 'installed'), (ran.why = `${kept.build}'s ${name} couldn't be run: ${ran.why}`);
      installed();
    });
})(__NIB_AT__);
