// The 2D view as it's installed (build.mjs): its page is the newer one's, where one was fetched (src/start/loader.js).
let nibifyView;
const nibifyRender = () => (nibifyView ??= (self.nibifyAccueil ?? nibifyInstalled)())();
function NibifyWaits() {
  const { useEffect, useState } = Spicetify.React;
  const [, again] = useState(0);
  useEffect(() => void self.nibifyComing?.then(() => again(1)), []);
  return self.nibifyComing ? null : nibifyRender();
}
function render() {
  return self.nibifyComing ? Spicetify.React.createElement(NibifyWaits) : nibifyRender();
}
