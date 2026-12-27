/** Screens lying over a page, the newest last. The phone's back button takes off
 *  one at a time and stays on the page, as it would in an app. */
const layers: { close: () => void; place: string }[] = [];
/** Places in the history that a closed screen left behind. */
let spare = 0;
let listening = false;
/** The next step back is our own tidying up, not the player's. */
let ours = false;

const place = () => JSON.stringify(window.history.state);

function back() {
  if (ours) {
    ours = false;
    return;
  }
  layers.pop()?.close();
}

/** Says that a screen is open. Call what comes back when it's gone. */
export function openLayer(close: () => void): () => void {
  if (!listening) window.addEventListener("popstate", back);
  listening = true;
  // The same place once more, for the back button to use up. The router sees no change.
  History.prototype.pushState.call(window.history, window.history.state, "");
  const layer = { close, place: place() };
  layers.push(layer);
  return () => {
    const at = layers.indexOf(layer);
    if (at < 0) return; // the back button closed it
    layers.splice(at, 1);
    // Several can go at once. One step takes them all.
    if (spare++) return;
    queueMicrotask(() => {
      const n = spare;
      spare = 0;
      if (place() !== layer.place) return; // it went to another page
      ours = true;
      window.history.go(-n);
    });
  };
}
