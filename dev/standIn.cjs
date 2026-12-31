// A bare stand-in for Spotify, for the built files: dev/start.cjs, dev/update.cjs.
/** its window; `head`: the style sheet, and whatever else */
const page = (head) => `<!doctype html>${head}<body><div class="Root__top-container" style="display:grid;grid-template:64px 1fr 80px/300px 1fr 300px;height:100vh">
  <div class="Root__globalNav" style="grid-column:1/-1"><button data-testid="user-widget-link">Me</button></div>
  <div class="Root__nav-bar"><div id="Desktop_LeftSidebar_Id"></div></div>
  <div class="Root__main-view"><div class="main-view-container"><div class="main-view-container__scroll-node"><main>${'<div class="row"><span>Song</span><a href="#">Artist</a></div>'.repeat(600)}</main></div></div></div>
  <div class="Root__right-sidebar"><aside aria-label="Now playing view"></aside></div>
  <div class="Root__now-playing-bar" style="grid-column:1/-1"><footer class="main-nowPlayingBar-container"><div class="main-nowPlayingBar-left"></div><div class="main-nowPlayingBar-center"></div><div class="main-nowPlayingBar-extraControls"><button data-testid="lyrics-button"></button></div></footer></div></div>`;

/** in the page: as much of Spicetify as starting asks for, anything else answers to nothing */
function standIn([player, first]) {
  localStorage.clear();
  localStorage.setItem('nibify:settings', JSON.stringify({ player, liveBy: { album: true } }));
  // (half red, half blue: for the live background, below)
  const art = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const ctx = art.getContext('2d');
  for (const [i, c] of ['#c02020', '#2030c0'].entries()) (ctx.fillStyle = c), ctx.fillRect(i * 32, 0, 32, 64);
  const cover = art.toDataURL();
  // (the setup, on the first start only, paints a picture of every theme)
  if (!first) localStorage.setItem('nibify:setup', '1');
  const any = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : any()), apply: () => undefined });
  const item = { uri: 'spotify:track:1', name: 'Song', artists: [{ name: 'Band', uri: 'spotify:artist:b' }], album: { name: 'Record', uri: 'spotify:album:r' }, duration: { milliseconds: 200000 }, metadata: { image_url: cover, image_large_url: cover, image_xlarge_url: cover } };
  window.Spicetify = {
    Player: { data: { item, context: { uri: 'spotify:album:r' } }, isPlaying: () => true, getProgress: () => 1, getShuffle: () => false, getRepeat: () => 0, getVolume: () => 0.5, getMute: () => false, addEventListener() {}, removeEventListener() {}, origin: any() },
    Platform: { History: { location: { pathname: '/album/x', search: '' }, push() {}, replace() {}, listen: () => () => {}, goBack() {} } },
    React: any(), ReactDOM: any(), LocalStorage: { get: () => null, set() {} }, showNotification() {}, CosmosAsync: { get: async () => ({}) }, Topbar: any(), ContextMenu: any(), URI: any(), SVGIcons: {}, Keyboard: any(), Mousetrap: any(),
  };
}

module.exports = { page, standIn };
