/** The small rewards: a bar at the top of the screen. */
import { ChestBox, howMany, type ChestKind } from "./chest";
import { counter, make, Timeline, type How } from "./timeline";

export interface Bar {
  /** "+10 points", "+100 bonus shards". The number climbs. */
  got: string;
  why: string;
  /** Points bring their picture. Shards bring a chest. */
  picture?: Node;
  chest?: ChestKind;
  /** How far along the next level is, before and after, from 0 to 1. */
  progress?: [number, number];
}

/** Fills `el` and plays it. Under a second for points, two for shards. */
export function playBar(el: HTMLElement, b: Bar, how: How): Timeline {
  const t = new Timeline(how);
  const got = make("rw-got", [], "b"), n = counter(got, b.got);
  const words = make("rw-words", [got, make("rw-why", [b.why], "span")], "span");
  el.classList.add("rw-bar");
  if (b.chest) {
    const chest = new ChestBox(b.chest, "rw-bar-chest");
    el.replaceChildren(chest.el, words);
    const many = howMany(n.to), at = 260;
    n.put(0);
    chest.open(t, at);
    // They come up from the middle of the screen, over the rim and in.
    const w = window.innerWidth, h = window.innerHeight;
    const last = chest.fill(t, at + 200, many, { left: w * 0.12, top: h * 0.42, width: w * 0.76, height: h * 0.2 }, (part) => {
      n.put(n.to * part);
      if (!t.calm && !t.over) t.move(n.el, [{ transform: "scale(1.16)" }, { transform: "none" }], { ms: 110, ease: "ease-out" });
    });
    t.end(chest.shut(t, last + 60));
    return t;
  }
  const tile = make("rw-tile", b.picture ? [b.picture] : []), shine = make("rw-ping"), track = make("rw-track", [make("rw-track-fill")]);
  tile.append(shine);
  el.replaceChildren(tile, words, ...(b.progress ? [track] : []));
  const land = 420;
  if (t.calm) { t.sound("points", 0); t.end(300); return t; }
  n.put(0);
  for (let i = 1; i <= 8; i++) t.at((land * i ** 0.85) / 8 ** 0.85, () => n.put(Math.max(1, (n.to * i) / 8)), i === 8);
  t.move(tile.firstElementChild ?? tile, [{ transform: "rotate(0) scale(1)" }, { transform: "rotate(40deg) scale(.86)", offset: 0.5 }, { transform: "rotate(144deg) scale(1.28)", offset: 0.75 }, { transform: "rotate(144deg) scale(1)" }], { ms: 640, ease: "ease-in-out" });
  t.move(shine, [{ opacity: 0, transform: "scale(.6)" }, { opacity: 0.9, transform: "scale(1)", offset: 0.15 }, { opacity: 0, transform: "scale(1.9)" }], { at: land - 20, ms: 460, ease: "ease-out" });
  t.move(got, [{ transform: "none" }, { transform: "scale(1.09)" }, { transform: "none" }], { at: land, ms: 240, ease: "ease-out" });
  if (b.progress) t.move(track.firstElementChild!, b.progress.map((p) => ({ transform: `scaleX(${p})` })), { at: 80, ms: 520, ease: "cubic-bezier(.3,.7,.2,1)" });
  t.sound("points", 0);
  t.end(760);
  return t;
}
