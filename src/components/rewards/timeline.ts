/** Plays one reward: pictures that move, things that happen at a moment, and sound. A tap jumps
 *  to its end, and then everything stands where it would have come to rest. Only `transform` and
 *  `opacity` ever move, so a slow phone keeps up. */
export type RewardSound = "points" | "shard" | "open" | "shut" | "badge" | "badge-next" | "level" | "give";
export interface Sounds {
  /** `after` milliseconds from now. `higher` is how many times the speed, for a higher note. */
  play: (name: RewardSound, after?: number, higher?: number) => void;
  /** Fades out whatever still sounds, and calls off the rest. */
  hush: () => void;
}
export interface How {
  sounds: Sounds;
  /** For people who ask their device for less motion: things fade in where they belong. */
  calm?: boolean;
}
interface Move { at?: number; ms: number; ease?: string }

export class Timeline {
  private anims: Animation[] = [];
  private loops: Animation[] = [];
  private jobs: { at: number; run: () => void; keep: boolean; timer?: ReturnType<typeof setTimeout> }[] = [];
  private bits: Element[] = [];
  private moved = new WeakSet<Element>();
  private told!: () => void;
  over = false;
  /** When it's done, or skipped. */
  readonly done = new Promise<void>((r) => { this.told = r; });
  constructor(readonly how: How) {}
  get calm() { return !!this.how.calm; }

  move(el: Element, frames: Keyframe[] | PropertyIndexedKeyframes, { at = 0, ms, ease = "linear" }: Move) {
    if (typeof el.animate !== "function") return;
    // The first move of a thing also says where it waits. A later one that did would hide the first.
    const first = !this.moved.has(el);
    this.moved.add(el);
    this.anims.push(el.animate(frames, { delay: at, duration: ms, easing: ease, fill: first ? "both" : "forwards" }));
  }
  /** Fades in, and rises a little unless it's the calm one. */
  show(el: Element, at: number, ms = 320, rise = 10) {
    this.move(el, this.calm ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: `translateY(${rise}px)` }, { opacity: 1, transform: "none" }], { at, ms, ease: "cubic-bezier(.2,.7,.2,1)" });
  }
  hide(el: Element, at: number, ms = 220) { this.move(el, [{ opacity: 1 }, { opacity: 0 }], { at, ms }); }
  /** Goes on for as long as the screen is there. */
  loop(el: Element, frames: Keyframe[], ms: number) {
    if (this.calm || typeof el.animate !== "function") return;
    this.loops.push(el.animate(frames, { duration: ms, iterations: Infinity }));
  }
  /** Something that happens at a moment. `keep`: it also happens when the player skips. */
  at(ms: number, run: () => void, keep = true) {
    const job = { at: ms, run, keep, timer: setTimeout(() => { this.jobs = this.jobs.filter((j) => j !== job); run(); }, ms) };
    this.jobs.push(job);
  }
  sound(name: RewardSound, at: number, higher?: number) {
    this.how.sounds.play(name, at, higher);
  }
  /** Lives only while it moves. */
  bit<T extends Element>(el: T, until: number): T {
    this.bits.push(el);
    this.at(until, () => el.remove());
    return el;
  }
  end(ms: number) { this.at(ms, () => this.finish()); }
  private finish() { if (!this.over) { this.over = true; this.told(); } }
  skip() {
    if (this.over) return;
    this.how.sounds.hush();
    for (const a of this.anims) a.finish();
    this.bits.forEach((b) => b.remove());
    const left = this.jobs.sort((a, b) => a.at - b.at);
    this.jobs = [];
    for (const j of left) { clearTimeout(j.timer); if (j.keep) j.run(); }
    this.finish();
  }
  /** The screen is gone. */
  drop() {
    this.jobs.forEach((j) => clearTimeout(j.timer));
    this.jobs = [];
    [...this.anims, ...this.loops].forEach((a) => a.cancel());
    this.finish();
  }
}

export function make(cls: string, inside: (Node | string)[] = [], tag = "div"): HTMLElement {
  const el = document.createElement(tag);
  el.className = cls;
  el.append(...inside);
  return el;
}
export function picture(src: string, cls = ""): HTMLImageElement {
  const img = document.createElement("img");
  img.src = src; img.alt = ""; img.className = cls; img.draggable = false;
  return img;
}

/** The first number in "+100 bonus shards", so that it can climb. */
export function counter(el: HTMLElement, text: string) {
  const m = /[\d,]+/.exec(text), to = m ? +m[0].replace(/,/g, "") : 0;
  const n = make("rw-count", [], "span");
  const put = (v: number) => { n.textContent = Math.round(v).toLocaleString("en-US"); };
  el.setAttribute("aria-label", text);
  el.replaceChildren(...(m ? [text.slice(0, m.index), n, text.slice(m.index + m[0].length)] : [text]));
  put(to);
  return { to, put, el: n };
}
