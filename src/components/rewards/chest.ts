import crystals from "@/assets/rewards/crystals.webp";
import frontCommunity from "@/assets/rewards/front-community.webp";
import chestSilver from "@/assets/rewards/chest-silver.webp";
import frontSilver from "@/assets/rewards/front-silver.webp";
import heapSilver from "@/assets/rewards/heap-silver.webp";
import chestPrism from "@/assets/rewards/chest-prism.webp";
import frontPrism from "@/assets/rewards/front-prism.webp";
import heapPrism from "@/assets/rewards/heap-prism.webp";
import chestWood from "@/assets/rewards/chest-wood.webp";
import frontWood from "@/assets/rewards/front-wood.webp";
import heapWood from "@/assets/rewards/heap-wood.webp";
import community from "@/assets/shards/community-chest.webp";
import gold from "@/quests/frame/img/chest-hard.webp";
import { make, picture, type Timeline } from "./timeline";

/** A player's own chest, by what it holds, and the one that everybody shares. */
export type ChestKind = "wood" | "silver" | "gold" | "crystal" | "community";
interface Look {
  /** Six poses of the lid in a row, or one picture of a chest that always stands open. */
  picture: string; lid: boolean; tall: number; front?: string; heap?: string;
  /** The middle of the opening, in parts of the picture. */
  x: number; y: number;
}
const LOOKS: Record<ChestKind, Look> = {
  wood: { picture: chestWood, lid: true, tall: 249 / 300, front: frontWood, heap: heapWood, x: 0.49, y: 0.51 },
  silver: { picture: chestSilver, lid: true, tall: 261 / 300, front: frontSilver, heap: heapSilver, x: 0.49, y: 0.476 },
  crystal: { picture: chestPrism, lid: true, tall: 267 / 300, front: frontPrism, heap: heapPrism, x: 0.494, y: 0.594 },
  gold: { picture: gold, lid: false, tall: 1, x: 0.5, y: 0.47 },
  community: { picture: community, lid: false, tall: 1, front: frontCommunity, x: 0.52, y: 0.5 },
};
/** Everything drawn for this chest and the shards that fly into it, to have it before they do. */
export const chestPictures = (kind: ChestKind) => { const l = LOOKS[kind]; return [l.picture, l.front, l.heap, crystals].filter((p) => p !== undefined); };
/** Notes that go up with every shard: D, E, F sharp, A, B, and on. */
const UP = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 24];
/** A few for a small reward, a dozen at most. */
export const howMany = (shards: number) => (shards <= 25 ? 5 : shards <= 50 ? 6 : shards <= 100 ? 8 : shards <= 500 ? 10 : 12);

export class ChestBox {
  readonly el: HTMLElement;
  private look: Look;
  private lid: HTMLImageElement;
  private light = make("rw-chest-light");
  private heap?: HTMLImageElement;
  private front?: HTMLImageElement;
  private inside = make("rw-inside");
  private before = make("rw-inside");
  /** For a moment with a sound of its own. */
  quiet = false;

  constructor(kind: ChestKind, cls = "") {
    const l = (this.look = LOOKS[kind]);
    this.lid = picture(l.picture, l.lid ? "rw-lids" : "rw-still");
    this.el = make(`rw-chest ${cls}`, [make("rw-pose", [this.lid]), this.light, this.inside]);
    this.el.style.aspectRatio = `1 / ${l.tall}`;
    this.light.style.top = `${l.y * 100}%`;
    if (l.heap) { this.heap = picture(l.heap, "rw-layer rw-heap"); this.inside.before(this.heap); }
    if (l.front) { this.front = picture(l.front, "rw-layer"); this.el.append(this.front); }
    this.el.append(this.before);
    if (l.lid) for (const p of [this.heap, this.front]) if (p) p.style.opacity = "0";
  }

  /** Lifts the lid. It swings a little too far, and settles. */
  open(t: Timeline, at: number) {
    if (this.look.lid) {
      const step = (i: number) => ({ transform: `translateX(${(-100 / 6) * i}%)`, easing: "step-end" });
      t.move(this.lid, t.calm ? [step(4), step(4)] : [step(0), step(1), step(2), step(3), step(5), step(5), step(4), step(4)], { at, ms: 300 });
      if (!t.calm) t.move(this.el, [{ transform: "none" }, { transform: "translateY(4%) scale(1.03,.95)", offset: 0.25 }, { transform: "translateY(-5%) scale(.98,1.04)", offset: 0.6 }, { transform: "none" }], { at, ms: 320, ease: "ease-out" });
      if (this.front) t.move(this.front, [{ opacity: 0 }, { opacity: 1 }], { at: at + 130, ms: 1 });
    }
    t.move(this.light, [{ opacity: 0, transform: "translate(-50%,-62%) scale(.5)" }, { opacity: 1, transform: "translate(-50%,-62%) scale(1)" }], { at: at + 80, ms: 380, ease: "ease-out" });
    if (!this.quiet) t.sound("open", at);
  }

  /** Shards fly in from somewhere on the screen, one after the other. Returns when the last one lands. */
  fill(t: Timeline, at: number, many: number, from: { left: number; top: number; width: number; height: number }, landed: (part: number) => void, gap = 95) {
    if (t.calm) {
      if (this.heap) t.move(this.heap, [{ opacity: 0 }, { opacity: 1 }], { at, ms: 300 });
      t.at(at, () => landed(1)); if (!this.quiet) t.sound("shard", at); if (!this.quiet) t.sound("shard", at + 140, 1.5);
      return at + 300;
    }
    const box = this.el.getBoundingClientRect(), size = box.width || 72, tall = size * this.look.tall;
    const w = Math.min(21, Math.max(11, size * 0.15)), to = { x: this.look.x * size, y: this.look.y * tall };
    const flight = 560;
    let last = at;
    for (let i = 0; i < many; i++) {
      const r = rnd(i), go = at + i * gap * (1 - 0.25 * (i / many)), ends = go + flight;
      const a = { x: from.left + from.width * r(1) - box.left, y: from.top + from.height * r(2) - box.top };
      const b = { x: to.x + (r(3) - 0.5) * size * 0.34, y: to.y };
      // From right below, it goes up on one side or the other, like a fountain.
      const below = a.y > b.y, side = below && Math.abs(a.x - b.x) < size * 0.4 ? (i % 2 ? 1 : -1) * size * (0.7 + 0.5 * r(5)) : 0;
      const top = { x: a.x + (b.x - a.x) * 0.72 + side, y: Math.min(a.y, b.y) - Math.max(tall * 0.75, Math.abs(b.y - a.y) * 0.18) };
      const turn = (r(4) - 0.5) * 500;
      const path = (from: number, to: number): Keyframe[] => Array.from({ length: 13 }, (_, k) => {
        const q = k / 12, e = q * q * (3 - 2 * q) * 0.35 + q * 0.65, m = 1 - e;
        const x = m * m * a.x + 2 * m * e * top.x + e * e * b.x, y = m * m * a.y + 2 * m * e * top.y + e * e * (b.y + tall * 0.16);
        return { transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${(turn * (1 - e)).toFixed(0)}deg) scale(${(0.5 + 0.75 * Math.sin(Math.PI * Math.min(1, e * 0.72 + 0.12))).toFixed(2)})`, opacity: k && k >= from && k < to ? 1 : 0 };
      });
      const fly = (layer: HTMLElement, frames: Keyframe[]) => {
        const s = t.bit(make("rw-shard"), ends);
        s.style.width = `${w}px`; s.style.margin = `${-w * 0.88}px 0 0 ${-w / 2}px`;
        s.style.backgroundImage = `url(${crystals})`; s.style.backgroundPosition = `${((i * 2) % 5) * 25}% 0`;
        layer.append(s);
        t.move(s, frames, { at: go, ms: flight });
      };
      // On the way up it's in front of the chest, and on the way down behind its front wall.
      if (below) fly(this.before, path(0, 8));
      fly(this.inside, path(below ? 7 : 0, 99));
      if (!this.quiet) t.sound("shard", ends - 40, 2 ** (UP[Math.min(i + (many < 7 ? 1 : 0), UP.length - 1)] / 12));
      t.at(ends - 40, () => landed((i + 1) / many));
      t.move(this.light, [{ transform: "translate(-50%,-62%) scale(1)" }, { transform: "translate(-50%,-62%) scale(1.28)" }, { transform: "translate(-50%,-62%) scale(1)" }], { at: ends - 40, ms: gap * 1.6 });
      last = ends;
    }
    // The pile comes up as they land.
    if (this.heap) t.move(this.heap, [{ opacity: 0, transform: "scaleY(.1)" }, { opacity: 1, transform: "scaleY(.3)", offset: 0.1 }, { opacity: 1, transform: "none" }], { at: at + flight - 60, ms: Math.max(200, last - at - flight + 60), ease: "ease-out" });
    return last;
  }

  /** Shuts it with everything inside. A chest that always stands open only gives a nod. */
  shut(t: Timeline, at: number) {
    if (this.look.lid) {
      const step = (i: number) => ({ transform: `translateX(${(-100 / 6) * i}%)`, easing: "step-end" });
      if (this.heap) t.move(this.heap, t.calm ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: "none" }, { opacity: 1, transform: "scaleY(.2)", offset: 0.9 }, { opacity: 0, transform: "scaleY(.1)" }], { at, ms: 170 });
      t.move(this.lid, t.calm ? [step(0), step(0)] : [step(4), step(3), step(2), step(1), step(0), step(0)], { at: at + 40, ms: 200 });
      if (this.front) t.move(this.front, [{ opacity: 1 }, { opacity: 0 }], { at: at + 150, ms: 1 });
      t.move(this.light, [{ opacity: 1 }, { opacity: 0 }], { at: at + 60, ms: 140 });
    }
    if (!t.calm) t.move(this.el, [{ transform: "none" }, { transform: "scale(1.05,.92) translateY(4%)", offset: 0.35 }, { transform: "scale(.98,1.03)", offset: 0.7 }, { transform: "none" }], { at: at + 190, ms: 280, ease: "ease-out" });
    if (!this.quiet) t.sound("shut", at + 180);
    return at + 470;
  }
}

/** The same "chance" every time, so that nothing looks odd now and then. */
function rnd(i: number) { return (k: number) => { const v = Math.sin((i + 1) * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }; }
export { rnd };
